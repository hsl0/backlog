from unittest.mock import MagicMock

import pytest
from sqlalchemy.dialects import postgresql
from fastapi.testclient import TestClient

import backlog
from util.auth import get_current_user
from dto.account import User


class Connection:
    def __init__(self, commit_error=None):
        self.commit = MagicMock(side_effect=commit_error)
        self.rollback = MagicMock()
        self.close = MagicMock()
        self.rows = []
        self.result = MagicMock()
        self.result.__iter__.side_effect = lambda: iter(self.rows)
        self.result.first.return_value = None
        self.result.rowcount = 1
        self.execute = MagicMock(return_value=self.result)

    def statement(self):
        """SQL of the last executed statement, compiled for Postgres."""
        return self.execute.call_args.args[0].compile(dialect=postgresql.dialect())

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()


class Pool:
    def __init__(self):
        self.connections = []
        self.error = None
        self.commit_error = None
        self.dispose = MagicMock()

    def connect(self):
        if self.error:
            raise self.error
        connection = Connection(self.commit_error)
        self.connections.append(connection)
        return connection


@pytest.fixture
def client(monkeypatch):
    pool = Pool()
    monkeypatch.setattr(backlog, "create_pool", lambda: pool)
    with TestClient(backlog.app, raise_server_exceptions=False) as client:
        yield client, pool
    pool.dispose.assert_called_once()


@pytest.fixture
def connection():
    return Connection()


@pytest.fixture
def authenticated_client(client):
    http, pool = client
    backlog.app.app.dependency_overrides[get_current_user] = lambda: User(id=1, email="test@example.com")
    http.headers["X-CSRF-Protection"] = "1"
    try:
        yield http, pool
    finally:
        backlog.app.app.dependency_overrides.clear()
