import hashlib
import math
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from pwdlib import PasswordHash
from sqlalchemy import case, delete, insert, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert

from model.account import AuthAttemptTable as attempt
from model.account import SessionTable as session
from model.account import UserTable as user

COOKIE_NAME = "backlog_session"
SESSION_SECONDS = 7 * 24 * 60 * 60
password_hash = PasswordHash.recommended()
# Unknown emails still perform the same expensive password verification.
DUMMY_HASH = password_hash.hash(secrets.token_urlsafe(32))


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def limit_attempts(pool, key: str, limit: int, seconds: int) -> None:
    now = datetime.now(timezone.utc)
    key = token_hash(key)
    stmt = pg_insert(attempt).values(key=key, count=1, expires_at=now + timedelta(seconds=seconds))
    stmt = stmt.on_conflict_do_update(
        index_elements=[attempt.key],
        set_={
            "count": case((attempt.expires_at <= now, 1), else_=attempt.count + 1),
            "expires_at": case((attempt.expires_at <= now, stmt.excluded.expires_at), else_=attempt.expires_at),
        },
    ).returning(attempt.count, attempt.expires_at)
    # Failed authentication rolls back the request transaction, but must keep its attempt.
    with pool.begin() as connection:
        connection.execute(delete(attempt).where(attempt.expires_at <= now))
        count, expires_at = connection.execute(stmt).one()
    if count > limit:
        raise HTTPException(429, "시도 횟수를 초과했습니다. 잠시 후 다시 시도하세요.", headers={
            "Retry-After": str(max(1, math.ceil((expires_at - now).total_seconds()))),
        })


def create_session(connection, user_id: int) -> str:
    now = datetime.now(timezone.utc)
    token = secrets.token_urlsafe(32)
    connection.execute(delete(session).where(session.expires_at <= now))
    connection.execute(insert(session).values(
        token_hash=token_hash(token), user_id=user_id,
        expires_at=now + timedelta(seconds=SESSION_SECONDS),
    ))
    return token


def register(connection, email: str, password: str):
    row = connection.execute(
        pg_insert(user).values(email=email, password_hash=password_hash.hash(password))
        .on_conflict_do_nothing(index_elements=[user.email])
        .returning(user.id, user.email)
    ).mappings().first()
    if row is None:
        raise HTTPException(409, "이미 사용 중인 이메일입니다.")
    return dict(row), create_session(connection, row["id"])


def login(connection, email: str, password: str):
    row = connection.execute(select(user).where(user.email == email).with_for_update()).mappings().first()
    valid = password_hash.verify(password, row["password_hash"] if row else DUMMY_HASH)
    if row is None or not valid:
        raise HTTPException(401, "이메일 또는 비밀번호가 올바르지 않습니다.")
    return {"id": row["id"], "email": row["email"]}, create_session(connection, row["id"])


def current_user(connection, token: str | None) -> dict:
    if not token or len(token) > 128:
        raise HTTPException(401, "로그인이 필요합니다.")
    row = connection.execute(
        select(user.id, user.email).join(session, session.user_id == user.id)
        .where(session.token_hash == token_hash(token), session.expires_at > datetime.now(timezone.utc))
    ).mappings().first()
    if row is None:
        raise HTTPException(401, "로그인이 필요합니다.")
    return dict(row)


def logout(connection, token: str | None) -> None:
    if token:
        connection.execute(delete(session).where(session.token_hash == token_hash(token)))


def change_password(connection, user_id: int, token: str, current: str, new: str) -> None:
    row = connection.execute(select(user).where(user.id == user_id).with_for_update()).mappings().one()
    # Recheck after the user lock: a concurrent password change may have revoked this session.
    current_user(connection, token)
    if not password_hash.verify(current, row["password_hash"]):
        raise HTTPException(400, "현재 비밀번호가 올바르지 않습니다.")
    connection.execute(update(user).where(user.id == user_id).values(password_hash=password_hash.hash(new)))
    connection.execute(delete(session).where(session.user_id == user_id))
