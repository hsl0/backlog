import os
import oracledb
from typing import ParamSpec

DSN = f"{os.getenv('DB_HOST')}:{os.getenv('DB_PORT')}/{os.getenv('DB_NAME')}"
USER = os.getenv("DB_USER")
PW = os.getenv("DB_PASSWORD")

__conn: oracledb.Connection | None = None


def connect_db():
    global __conn

    if not __conn:
        __conn = oracledb.connect(user=USER, password=PW, dsn=DSN)
        print("Database open")
    return __conn


def disconnect_db():
    global __conn

    if __conn:
        __conn.close()
        __conn = None
        print("Database close")


P = ParamSpec("P")


def get_cursor():
    return connect_db().cursor()


def commit():
    if not __conn:
        raise Exception

    return __conn.commit()
