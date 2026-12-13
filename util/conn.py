import logging
import os
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy import URL, Connection, create_engine
from sqlalchemy.exc import SQLAlchemyError

logger = logging.getLogger(__name__)


def database_url() -> URL:
    return URL.create(
        "postgresql+psycopg",
        username=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        host=os.getenv("DB_HOST"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME"),
    )


def create_pool(url: str | URL | None = None):
    return create_engine(
        url or database_url(),
        pool_size=4,
        max_overflow=0,
        pool_timeout=5,
        # The server only handles UTC; pin the session so timestamptz values come back in UTC.
        connect_args={"options": "-c timezone=UTC"},
    )


def get_connection(request: Request):
    try:
        connection = request.app.state.pool.connect()
    except SQLAlchemyError as exc:
        logger.exception("Database connection failed")
        raise HTTPException(503, "데이터베이스에 연결할 수 없습니다.") from exc

    with connection:
        try:
            yield connection
            connection.commit()
        except BaseException:
            connection.rollback()
            raise


DB = Annotated[Connection, Depends(get_connection, scope="function")]
