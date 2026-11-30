from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

import backlog


class Connection:
    def __init__(self, commit_error=None):
        self.commit = MagicMock(side_effect=commit_error)
        self.rollback = MagicMock()
        self.close = MagicMock()
        self.cur = MagicMock()
        self.cur.__enter__.return_value = self.cur
        self.cur.rowcount = 1
        self.cur.fetchall.return_value = []
        self.cur.fetchone.return_value = None

    def cursor(self):
        return self.cur

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()


class Pool:
    def __init__(self):
        self.connections = []
        self.error = None
        self.commit_error = None
        self.close = MagicMock()

    def acquire(self):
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
    pool.close.assert_called_once()


@pytest.fixture
def connection():
    return Connection()
