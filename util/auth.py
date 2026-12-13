import os
from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response
from fastapi.security import APIKeyCookie

from util.conn import DB
from dto.account import Credentials, User
from service import auth


def allowed_origins() -> list[str]:
    origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if origin.strip()]
    if any(origin in {"*", "null"} for origin in origins):
        raise ValueError("CORS_ORIGINS에는 명시적인 웹 출처만 지정하세요.")
    return origins


def csrf_protection(request: Request) -> None:
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    origin = request.headers.get("origin")
    if request.headers.get("x-csrf-protection") != "1" or (origin is not None and origin not in allowed_origins()):
        raise HTTPException(403, "허용되지 않은 요청입니다.")


def get_current_user(response: Response, connection: DB, token: Annotated[str | None, Depends(APIKeyCookie(name=auth.COOKIE_NAME, auto_error=False))]) -> User:
    response.headers["Cache-Control"] = "no-store"
    return User(**auth.current_user(connection, token))


CurrentUser = Annotated[User, Depends(get_current_user)]


def signup_limit(request: Request) -> None:
    auth.limit_attempts(request.app.state.pool, f"signup:{request.client.host if request.client else 'unknown'}", 5, 3600)


def login_limit(data: Credentials, request: Request) -> None:
    auth.limit_attempts(request.app.state.pool, f"password:{data.email}", 10, 900)


def password_limit(request: Request) -> None:
    # Finish this lookup before checking out the request's connection (the pool is bounded).
    with request.app.state.pool.connect() as connection:
        user = auth.current_user(connection, request.cookies.get(auth.COOKIE_NAME))
    auth.limit_attempts(request.app.state.pool, f"password:{user['email']}", 10, 900)


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        auth.COOKIE_NAME, token, max_age=auth.SESSION_SECONDS,
        httponly=True, secure=os.getenv("COOKIE_SECURE", "true").lower() != "false",
        samesite="lax", path="/",
    )
    response.headers["Cache-Control"] = "no-store"
