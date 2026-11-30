from datetime import datetime, date, time

from conn import get_cursor
from service.errors import NotFoundError
from dto.routine import Routine
from dto.day import Day
from util import parse_tz


def _to_time_str(val) -> str:
    """Oracle DATE(time) → 'HH:MM:SS' 문자열"""
    if isinstance(val, datetime):
        return val.strftime("%H:%M:%S")
    if isinstance(val, time):
        return val.strftime("%H:%M:%S")
    return str(val)[:8]


def _to_date_str(val) -> str | None:
    """Oracle DATE → 'YYYY-MM-DD' 문자열, None 허용"""
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d")
    if isinstance(val, date):
        return val.strftime("%Y-%m-%d")
    s = str(val)
    return s[:10] if len(s) >= 10 else None


def _tuple_to_routine(
    id: int,
    name: str | None,
    day: Day,
    starttime,
    estimated: int,
    startdate,
    enddate,
) -> Routine:
    return Routine(
        day=day,
        starttime=_to_time_str(starttime),
        estimated=estimated,
        id=id,
        name=name,
        startdate=_to_date_str(startdate),
        enddate=_to_date_str(enddate),
    )


def get_routine_by_id(connection, id: int) -> dict:
    sql = """
        SELECT routineid, routinename, day, starttime, estimated, startdate, enddate
        FROM routine
        WHERE routineid = :1
    """
    vals = (id,)

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)
        row = cur.fetchone()
        if row is None:
            raise NotFoundError(f"Routine {id} not found")
        return _tuple_to_routine(*row).model_dump()


def get_routines_between(connection, start_date: str, end_date: str) -> list[dict]:
    sql = """
        SELECT routineid, routinename, day, starttime, estimated, startdate, enddate
        FROM routine
        WHERE (startdate < :1) AND (:2 < enddate)
    """
    vals = (parse_tz(start_date), parse_tz(end_date))

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)
        return [_tuple_to_routine(*row).model_dump() for row in cur.fetchall()]


def get_routines_by_day(connection, day: Day, target_date: str) -> list[dict]:
    sql = """
        SELECT routineid, routinename, day, starttime, estimated, startdate, enddate
        FROM routine
        WHERE (day = :1) AND (:2 BETWEEN startdate AND enddate)
    """
    vals = (day, parse_tz(target_date))

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)
        return [_tuple_to_routine(*row).model_dump() for row in cur.fetchall()]


def insert_routine(connection, data: dict) -> dict:
    routine = Routine.model_validate(data)
    sql = """
        INSERT INTO routine (routineid, routinename, day, starttime, estimated, startdate, enddate)
        VALUES (:1, :2, :3, :4, :5, :6, :7)
        RETURNING routineid INTO :8
    """

    with get_cursor(connection) as cur:
        newid = cur.var(int)
        vals = (
            routine.id,
            routine.name,
            routine.day,
            routine.starttime,
            routine.estimated,
            routine.startdate,
            routine.enddate,
            newid,
        )

        cur.execute(sql, vals)

        (routine.id,) = newid.getvalue()

        return routine.model_dump()


def update_routine(connection, data: dict) -> bool:
    routine = Routine.model_validate(data)
    sql = """
        UPDATE routine
        SET routinename = :2,
            day = :3,
            starttime = :4,
            estimated = :5,
            startdate = :6,
            enddate = :7
        WHERE routineid = :1
    """
    vals = (
        routine.id,
        routine.name,
        routine.day,
        routine.starttime,
        routine.estimated,
        routine.startdate,
        routine.enddate,
    )

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)
        if cur.rowcount == 0:
            raise NotFoundError("Routine not found")

        return True


def delete_routine(connection, id: int) -> bool:
    sql = """
        DELETE FROM routine
        WHERE routineid = :1
    """
    vals = (id,)

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)
        if cur.rowcount == 0:
            raise NotFoundError("Routine not found")

        return True
