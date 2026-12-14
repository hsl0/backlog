from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy.exc import OperationalError

from dto.account import Credentials, PasswordChange
from util.auth import allowed_origins
from service import auth

PASSWORD = "a long password with spaces"


@pytest.mark.parametrize("origin", ["*", "null", "https://app.example.com,*"])
def test_cors_requires_explicit_origins(monkeypatch, origin):
    monkeypatch.setenv("CORS_ORIGINS", origin)
    with pytest.raises(ValueError):
        allowed_origins()


def test_credentials_normalize_email_and_preserve_password():
    data = Credentials(email="  Example@EXAMPLE.COM  ", password=f" {PASSWORD} ")
    assert data.email == "example@example.com"
    assert data.password.get_secret_value() == f" {PASSWORD} "
    assert PASSWORD not in repr(data)
    assert PasswordChange(current_password=PASSWORD, new_password="x" * 128)
    for email, password in [
        ("invalid", PASSWORD),
        ("a@example.com", "x" * 9),
        ("a@example.com", "x" * 129),
    ]:
        with pytest.raises(ValidationError):
            Credentials(email=email, password=password)


def test_unauthenticated_business_routes(client):
    http, _ = client
    routes = [
        ("GET", "/tasks"), ("GET", "/tasks/7"), ("GET", "/tasks/7/subtasks"),
        ("GET", "/tasks/7/plans"), ("POST", "/tasks"), ("PUT", "/tasks/7"), ("DELETE", "/tasks/7"),
        ("GET", "/plans"), ("POST", "/plans"), ("PUT", "/plans/7/2026-11-21T00:00:00Z"), ("DELETE", "/plans/7/2026-11-21T00:00:00Z"),
        ("GET", "/routines?start=2026-11-21T00:00:00Z&end=2026-11-28T00:00:00Z"),
        ("GET", "/routines/7"), ("POST", "/routines"), ("PUT", "/routines/7"), ("DELETE", "/routines/7"),
    ]
    for method, path in routes:
        response = http.request(method, path, headers={"X-CSRF-Protection": "1"}, json={})
        assert response.status_code == 401, (method, path, response.text)
    assert http.get("/health").status_code == 200
    assert http.get("/openapi.json").status_code == 200


@pytest.mark.parametrize("headers", [{}, {"X-CSRF-Protection": "0"},
    {"X-CSRF-Protection": "1", "Origin": "https://untrusted.example"},
    {"X-CSRF-Protection": "1", "Origin": "http://localhost:5173.attacker.example"},
    {"X-CSRF-Protection": "1", "Origin": "null"}])
def test_csrf_rejects_before_authentication(client, headers):
    http, pool = client
    for method, path in [("POST", "/auth/login"), ("POST", "/auth/register"), ("POST", "/auth/logout"),
                         ("PUT", "/auth/password"), ("POST", "/tasks"), ("PUT", "/routines/7"), ("DELETE", "/tasks/7")]:
        assert http.request(method, path, headers=headers, json={}).status_code == 403
    assert not pool.connections


def test_cookie_flags_and_cors(client, monkeypatch):
    http, _ = client
    monkeypatch.delenv("COOKIE_SECURE", raising=False)
    monkeypatch.setattr(auth, "limit_attempts", lambda *_: None)
    monkeypatch.setattr(auth, "register", lambda *_: ({"id": 1, "email": "a@example.com"}, "random-token"))
    response = http.post("/auth/register", json={"email": "a@example.com", "password": PASSWORD},
                         headers={"X-CSRF-Protection": "1", "Origin": "http://localhost:5173"})
    assert response.status_code == 201
    cookie = response.headers["set-cookie"]
    for flag in ("HttpOnly", "Secure", "SameSite=lax", "Path=/", "Max-Age=604800"):
        assert flag in cookie
    assert "Domain=" not in cookie
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["access-control-allow-credentials"] == "true"
    preflight = http.options("/auth/login", headers={"Origin": "http://localhost:5173",
        "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type,x-csrf-protection"})
    assert preflight.status_code == 200


def test_unknown_and_wrong_password_use_verification_and_same_error(connection, monkeypatch):
    verify = MagicMock(return_value=False)
    monkeypatch.setattr(auth.password_hash, "verify", verify)
    for row in (None, {"id": 1, "email": "a@example.com", "password_hash": "stored-hash"}):
        connection.result.mappings.return_value.first.return_value = row
        with pytest.raises(HTTPException) as error:
            auth.login(connection, "a@example.com", PASSWORD)
        assert error.value.status_code == 401
        assert error.value.detail == "이메일 또는 비밀번호가 올바르지 않습니다."
    assert verify.call_args_list[0].args == (PASSWORD, auth.DUMMY_HASH)
    assert verify.call_args_list[1].args == (PASSWORD, "stored-hash")


def test_rate_limit_commits_even_when_rejected():
    pool = MagicMock()
    connection = pool.begin.return_value.__enter__.return_value
    connection.execute.return_value.one.return_value = (11, datetime.now(timezone.utc) + timedelta(minutes=15))
    with pytest.raises(HTTPException) as error:
        auth.limit_attempts(pool, "password:a@example.com", 10, 900)
    assert error.value.status_code == 429
    assert int(error.value.headers["Retry-After"]) > 0
    pool.begin.return_value.__exit__.assert_called_once_with(None, None, None)


def test_password_input_is_not_echoed_in_validation_error(client, monkeypatch):
    http, _ = client
    monkeypatch.setattr(auth, "limit_attempts", lambda *_: None)
    response = http.post("/auth/register", headers={"X-CSRF-Protection": "1"},
                         json={"email": "a@example.com", "password": "secret"})
    assert response.status_code == 422
    assert "secret" not in response.text


def test_failed_commit_does_not_issue_session_cookie(client, monkeypatch):
    http, pool = client
    pool.commit_error = OperationalError("COMMIT", {}, Exception("connection lost"))
    monkeypatch.setattr(auth, "limit_attempts", lambda *_: None)
    monkeypatch.setattr(auth, "register", lambda *_: ({"id": 1, "email": "a@example.com"}, "token"))
    response = http.post("/auth/register", headers={"X-CSRF-Protection": "1"},
                         json={"email": "a@example.com", "password": PASSWORD})
    assert response.status_code == 503
    assert "set-cookie" not in response.headers
    pool.connections[-1].rollback.assert_called_once()


def test_throttling_finishes_before_request_connection_checkout(client, monkeypatch):
    http, pool = client
    user = {"id": 1, "email": "a@example.com"}
    monkeypatch.setattr(auth, "register", lambda *_: (user, "token"))
    monkeypatch.setattr(auth, "login", lambda *_: (user, "token"))
    monkeypatch.setattr(auth, "current_user", lambda *_: user)
    monkeypatch.setattr(auth, "change_password", lambda *_: None)

    def limit(*_):
        assert all(connection.close.called for connection in pool.connections)

    monkeypatch.setattr(auth, "limit_attempts", limit)
    http.headers["X-CSRF-Protection"] = "1"
    for path in ("/auth/register", "/auth/login"):
        assert http.post(path, json={"email": user["email"], "password": PASSWORD}).status_code in (200, 201)
    http.cookies.set(auth.COOKIE_NAME, "token")
    assert http.put("/auth/password", json={"current_password": PASSWORD, "new_password": PASSWORD}).status_code == 204
