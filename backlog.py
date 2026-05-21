import eel
from conn import connect_db, disconnect_db

import services

running = True


def close(*_):
    global running
    running = False


if __name__ == "__main__":
    try:
        eel.init("web/dist")
        eel.start("index.html", block=False, close_callback=close)

        eel.sleep(4.0)

        eel.spawn(connect_db)

        while running:
            eel.sleep(2.0)
    except SystemExit:
        pass
    finally:
        disconnect_db()
