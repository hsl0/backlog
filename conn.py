import logging
import os
from typing import Annotated

import oracledb
from fastapi import Depends, HTTPException, Request

logger = logging.getLogger(__name__)


def create_pool():
    return oracledb.create_pool(
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        dsn=f"{os.getenv('DB_HOST')}:{os.getenv('DB_PORT')}/{os.getenv('DB_NAME')}",
        min=0,
        max=4,
        increment=1,
        getmode=oracledb.POOL_GETMODE_TIMEDWAIT,
        wait_timeout=5000,
    )


def get_connection(request: Request):
    try:
        connection = request.app.state.pool.acquire()
    except oracledb.Error as exc:
        logger.exception("Database connection failed")
        raise HTTPException(503, "데이터베이스에 연결할 수 없습니다.") from exc

    with connection:
        try:
            yield connection
            connection.commit()
        except BaseException:
            connection.rollback()
            raise


DB = Annotated[oracledb.Connection, Depends(get_connection, scope="function")]


def get_cursor(connection):
    return connection.cursor()
