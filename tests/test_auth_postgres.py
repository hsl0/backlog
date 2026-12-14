"""Real HTTP, transactions and account isolation in a disposable PostgreSQL schema."""
import importlib.util
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import Event
from uuid import uuid4

import pytest
from fastapi import HTTPException
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from alembic.operations import Operations
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select, text, update
from sqlalchemy.exc import DBAPIError

import backlog
from util.conn import create_pool
from model.account import AuthAttemptTable, SessionTable, UserTable
from model.base import Base
from service import auth

URL = os.getenv("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL not set")
PASSWORD = "a long password with spaces"
NEW_PASSWORD = "a different long password"
START = "2026-11-21T00:00:00Z"
END = "2026-11-28T00:00:00Z"


def migration(revision):
    path = next((Path(__file__).parents[1] / "alembic/versions").glob(f"{revision}_*.py"))
    spec = importlib.util.spec_from_file_location(f"migration_{revision}", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def all_migrations():
    paths = sorted((Path(__file__).parents[1] / "alembic/versions").glob("[0-9]*_*.py"))
    return [migration(path.name.split("_", 1)[0]) for path in paths]


@pytest.fixture
def postgres(monkeypatch):
    admin = create_pool(URL)
    schema = f"auth_test_{uuid4().hex}"
    with admin.begin() as connection:
        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
    pool = create_engine(URL, pool_size=4, max_overflow=0, pool_timeout=2,
                         connect_args={"options": f"-c timezone=UTC -c search_path={schema}"})
    try:
        with pool.begin() as connection:
            with Operations.context(MigrationContext.configure(connection)):
                for step in all_migrations():
                    step.upgrade()
        monkeypatch.setenv("COOKIE_SECURE", "false")
        monkeypatch.setattr(backlog, "create_pool", lambda: pool)
        with TestClient(backlog.app, raise_server_exceptions=False) as http:
            http.headers["X-CSRF-Protection"] = "1"
            yield http, pool
    finally:
        pool.dispose()
        with admin.begin() as connection:
            connection.execute(text(f'DROP SCHEMA "{schema}" CASCADE'))
        admin.dispose()


def signup(http, email="a@example.com"):
    response = http.post("/auth/register", json={"email": email, "password": PASSWORD})
    assert response.status_code == 201, response.text
    return response.json(), http.cookies.get(auth.COOKIE_NAME)


def token_headers(token):
    return {"Cookie": f"{auth.COOKIE_NAME}={token}"}


def test_session_lifecycle_and_password_change(postgres):
    http, pool = postgres
    user, first_token = signup(http, "  A@EXAMPLE.COM ")
    assert user["email"] == "a@example.com"
    assert http.get("/auth/me").json() == user
    with pool.connect() as connection:
        stored = connection.execute(select(UserTable.password_hash)).scalar_one()
        assert stored.startswith("$argon2id$") and auth.password_hash.verify(PASSWORD, stored)
        assert connection.execute(select(SessionTable.token_hash)).scalar_one() == auth.token_hash(first_token)
        expires_at = connection.execute(select(SessionTable.expires_at)).scalar_one()
        assert 604790 < (expires_at - datetime.now(timezone.utc)).total_seconds() <= 604800
    assert http.post("/auth/register", json={"email": "a@example.com", "password": PASSWORD}).status_code == 409
    assert http.post("/auth/login", json={"email": user["email"], "password": NEW_PASSWORD}).status_code == 401
    assert http.post("/auth/login", json={"email": user["email"], "password": PASSWORD}).status_code == 200
    assert http.get("/auth/me", headers=token_headers(first_token)).status_code == 401
    second_token = http.cookies.get(auth.COOKIE_NAME)
    http.cookies.clear()
    assert http.post("/auth/login", json={"email": user["email"], "password": PASSWORD}).status_code == 200
    third_token = http.cookies.get(auth.COOKIE_NAME)
    response = http.put("/auth/password", json={"current_password": NEW_PASSWORD, "new_password": NEW_PASSWORD})
    assert response.status_code == 400
    assert http.get("/auth/me").status_code == 200
    response = http.put("/auth/password", json={"current_password": PASSWORD, "new_password": NEW_PASSWORD})
    assert response.status_code == 204
    for token in (second_token, third_token):
        assert http.get("/auth/me", headers=token_headers(token)).status_code == 401
    assert http.post("/auth/login", json={"email": user["email"], "password": PASSWORD}).status_code == 401
    assert http.post("/auth/login", json={"email": user["email"], "password": NEW_PASSWORD}).status_code == 200
    token = http.cookies.get(auth.COOKIE_NAME)
    assert http.post("/auth/logout").status_code == 204
    assert http.get("/auth/me", headers=token_headers(token)).status_code == 401
    assert http.post("/auth/logout").status_code == 204


def test_expired_sessions_and_token_tampering(postgres):
    http, pool = postgres
    _, token = signup(http)
    assert http.get("/auth/me", headers=token_headers(token + "x")).status_code == 401
    with pool.begin() as connection:
        connection.execute(update(SessionTable).values(expires_at=datetime.now(timezone.utc) - timedelta(seconds=1)))
    assert http.get("/auth/me").status_code == 401
    assert http.get("/tasks").status_code == 401


def test_all_business_apis_are_private(postgres):
    http, _ = postgres
    _, owner_token = signup(http)
    parent = http.post("/tasks", json={"name": "owner parent", "estimated": 10}).json()
    child = http.post("/tasks", json={"name": "owner child", "estimated": 3, "supertaskid": parent["id"]}).json()
    plan = {"taskid": child["id"], "startdate": START, "estimated": 2, "done": 1}
    assert http.post("/plans", json=plan).status_code == 201
    routine = http.post("/routines", json={"name": "owner routine", "day": "MON", "starttime": 0, "estimated": 1}).json()
    assert routine["id"]
    owner_task = http.get(f'/tasks/{child["id"]}').json()
    assert (owner_task["planned"], owner_task["done"], owner_task["supertaskname"]) == (2, 1, parent["name"])
    http.cookies.clear()
    signup(http, "b@example.com")
    own = http.post("/tasks", json={"name": "other account", "estimated": 5}).json()
    own_plan = {**plan, "taskid": own["id"], "estimated": 4, "done": 3}
    assert http.post("/plans", json=own_plan).status_code == 201
    assert [item["id"] for item in http.get("/tasks").json()] == [own["id"]]
    assert [item["id"] for item in http.get("/tasks?undone=true").json()] == [own["id"]]
    assert http.get("/plans").json() == [{**own_plan, "taskname": own["name"]}]
    assert http.get(f"/plans?start={START}&end={END}").json() == [{**own_plan, "taskname": own["name"]}]
    assert http.get(f"/routines?start={START}&end={END}").json() == []
    assert http.get(f'/tasks/{own["id"]}').json()["done"] == 3
    inaccessible = [
        ("GET", f'/tasks/{child["id"]}', None),
        ("GET", f'/tasks/{parent["id"]}/subtasks', None),
        ("GET", f'/tasks/{child["id"]}/plans', None),
        ("PUT", f'/tasks/{child["id"]}', {"estimated": 99}),
        ("DELETE", f'/tasks/{child["id"]}', None),
        ("POST", "/tasks", {"estimated": 1, "supertaskid": parent["id"]}),
        ("PUT", f'/tasks/{own["id"]}', {"estimated": 1, "supertaskid": parent["id"]}),
        ("POST", "/plans", {**plan, "startdate": END}),
        ("PUT", f'/plans/{child["id"]}/{START}', {**plan, "estimated": 99}),
        ("DELETE", f'/plans/{child["id"]}/{START}', None),
        ("GET", f'/routines/{routine["id"]}', None),
        ("PUT", f'/routines/{routine["id"]}', {**routine, "estimated": 99}),
        ("DELETE", f'/routines/{routine["id"]}', None),
    ]
    for method, path, body in inaccessible:
        response = http.request(method, path, json=body)
        assert response.status_code == 404, (method, path, response.text)
    assert http.get(f'/tasks/{child["id"]}', headers=token_headers(owner_token)).json() == owner_task
    assert http.get(f'/tasks/{parent["id"]}/subtasks', headers=token_headers(owner_token)).json() == [owner_task]
    assert http.get(f'/tasks/{child["id"]}/plans', headers=token_headers(owner_token)).json()[0]["done"] == 1
    # The authenticated user, never a body field, sets ownership.
    forged = http.post("/tasks", json={"estimated": 1, "user_id": 999}).json()
    assert http.get(f'/tasks/{forged["id"]}').status_code == 200
    assert http.get(f'/tasks/{forged["id"]}', headers=token_headers(owner_token)).status_code == 404


def test_throttling_is_persistent_and_recovers(postgres):
    http, pool = postgres
    data = {"email": "missing@example.com", "password": PASSWORD}
    for _ in range(10):
        assert http.post("/auth/login", json=data).status_code == 401
    blocked = http.post("/auth/login", json=data)
    assert blocked.status_code == 429 and 0 < int(blocked.headers["Retry-After"]) <= 900
    with pool.begin() as connection:
        assert connection.execute(select(AuthAttemptTable.count)).scalar_one() == 11
        connection.execute(update(AuthAttemptTable).values(expires_at=datetime.now(timezone.utc) - timedelta(seconds=1)))
    assert http.post("/auth/login", json=data).status_code == 401
    for index in range(5):
        signup(http, f"signup{index}@example.com")
    assert http.post("/auth/register", json={**data, "email": "sixth@example.com"}).status_code == 429


def test_password_confirmation_shares_email_limit(postgres):
    http, _ = postgres
    signup(http)
    for _ in range(10):
        assert http.put("/auth/password", json={"current_password": NEW_PASSWORD, "new_password": NEW_PASSWORD}).status_code == 400
    assert http.put("/auth/password", json={"current_password": PASSWORD, "new_password": NEW_PASSWORD}).status_code == 429
    assert http.post("/auth/login", json={"email": "a@example.com", "password": PASSWORD}).status_code == 429


def test_concurrent_attempt_counter_is_atomic(postgres):
    _, pool = postgres

    def attempt(_):
        try:
            auth.limit_attempts(pool, "password:concurrent@example.com", 10, 900)
            return 200
        except HTTPException as error:
            return error.status_code

    with ThreadPoolExecutor(max_workers=6) as executor:
        results = list(executor.map(attempt, range(16)))
    assert results.count(200) == 10 and results.count(429) == 6


def test_concurrent_duplicate_signup(postgres):
    http, pool = postgres
    with ThreadPoolExecutor(max_workers=2) as executor:
        responses = list(executor.map(lambda _: http.post("/auth/register", json={"email": "race@example.com", "password": PASSWORD}), range(2)))
    assert sorted(response.status_code for response in responses) == [201, 409]
    with pool.connect() as connection:
        assert connection.execute(select(func.count()).select_from(UserTable)).scalar_one() == 1
        assert connection.execute(select(func.count()).select_from(SessionTable)).scalar_one() == 1


@pytest.mark.parametrize("first", ["login", "password"])
def test_login_and_password_change_serialize(postgres, monkeypatch, first):
    http, pool = postgres
    user, token = signup(http)
    locked, resume = Event(), Event()
    if first == "login":
        original = auth.create_session

        def pause(connection, user_id):
            locked.set()
            assert resume.wait(5)
            return original(connection, user_id)

        monkeypatch.setattr(auth, "create_session", pause)
    else:
        original = auth.password_hash.hash

        def pause(password):
            locked.set()
            assert resume.wait(5)
            return original(password)

        monkeypatch.setattr(auth.password_hash, "hash", pause)

    def login():
        with pool.begin() as connection:
            try:
                _, new_token = auth.login(connection, user["email"], PASSWORD)
                return new_token
            except Exception as error:
                return error

    def change():
        with pool.begin() as connection:
            auth.change_password(connection, user["id"], token, PASSWORD, NEW_PASSWORD)

    with ThreadPoolExecutor(max_workers=2) as executor:
        first_result = executor.submit(login if first == "login" else change)
        assert locked.wait(5)
        second_result = executor.submit(change if first == "login" else login)
        resume.set()
        first_value, second_value = first_result.result(10), second_result.result(10)
    if first == "login":
        assert http.get("/auth/me", headers=token_headers(first_value)).status_code == 401
    else:
        assert second_value.status_code == 401
    assert http.get("/auth/me", headers=token_headers(token)).status_code == 401


def test_migration_matches_models_and_preserves_unowned_data(postgres):
    _, pool = postgres
    with pool.begin() as connection:
        assert compare_metadata(MigrationContext.configure(connection), Base.metadata) == []
        with Operations.context(MigrationContext.configure(connection)):
            for step in reversed(all_migrations()):
                step.downgrade()
                if step.revision == "0002":
                    break
        connection.execute(text("INSERT INTO task (taskname, estimated) VALUES ('preserve me', 1)"))
    with pytest.raises(DBAPIError, match="requires empty"):
        with pool.begin() as connection:
            with Operations.context(MigrationContext.configure(connection)):
                migration("0002").upgrade()
    with pool.connect() as connection:
        assert connection.execute(text("SELECT taskname FROM task")).scalar_one() == "preserve me"
        assert connection.execute(text("SELECT to_regclass('account')")).scalar_one() is None
