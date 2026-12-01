from sqlalchemy import text


def wait_db_connection(connection):
    connection.execute(text("SELECT 1"))
    return True
