from conn import get_cursor


def wait_db_connection(connection):
    with get_cursor(connection) as cur:
        cur.execute("SELECT 1 FROM dual")
        return True
