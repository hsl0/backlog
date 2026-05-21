import eel
from conn import get_cursor


@eel.expose
def wait_db_connection():
    with get_cursor():
        return True
