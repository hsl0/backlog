from datetime import date, datetime, timedelta

from sqlalchemy import DateTime, and_, delete, insert, or_, select, update

from dto.routine import Routine
from model.routine import RoutineTable as routine
from service.errors import NotFoundError


def _tuple_to_routine(
    id: int,
    name: str | None,
    day: str,
    starttime: timedelta,
    estimated: float,
    startdate: date | None,
    enddate: date | None,
) -> Routine:
    return Routine(
        day=day,
        starttime=int(starttime.total_seconds()),
        estimated=estimated,
        id=id,
        name=name,
        startdate=startdate.isoformat() if startdate else None,
        enddate=enddate.isoformat() if enddate else None,
    )


def _date(value: str | None) -> date | None:
    return date.fromisoformat(value) if value else None


def get_routine_by_id(connection, user_id: int, id: int) -> dict:
    stmt = (
        select(routine.routineid, routine.routinename, routine.day, routine.starttime, routine.estimated, routine.startdate, routine.enddate)
        .select_from(routine)
        .where(routine.user_id == user_id)
        .where(routine.routineid == id, routine.user_id == user_id)
    )
    row = connection.execute(stmt).first()
    if row is None:
        raise NotFoundError(f"Routine {id} not found")
    return _tuple_to_routine(*row).model_dump()


def get_routines_between(connection, user_id: int, start: str, end: str) -> list[dict]:
    # Occurrence instant = anchor date 00:00 UTC + starttime; NULL bounds are open.
    # precedence=8 keeps `(date + interval) AT TIME ZONE` grouped; Postgres binds AT TIME ZONE tighter than `+`.
    stmt = (
        select(routine.routineid, routine.routinename, routine.day, routine.starttime, routine.estimated, routine.startdate, routine.enddate)
        .select_from(routine)
        .where(routine.user_id == user_id)
        .where(and_(
            or_(routine.startdate.is_(None), (routine.startdate + routine.starttime).op("AT TIME ZONE", precedence=8, return_type=DateTime(timezone=True))("UTC") < datetime.fromisoformat(end)),
            or_(routine.enddate.is_(None), (routine.enddate + routine.starttime).op("AT TIME ZONE", precedence=8, return_type=DateTime(timezone=True))("UTC") >= datetime.fromisoformat(start)),
        ))
    )
    return [_tuple_to_routine(*row).model_dump() for row in connection.execute(stmt)]


def insert_routine(connection, user_id: int, data: dict) -> dict:
    new = Routine.model_validate(data)
    new.id = connection.execute(
        insert(routine)
        .values(user_id=user_id, routinename=new.name, day=new.day, starttime=timedelta(seconds=new.starttime), estimated=new.estimated, startdate=_date(new.startdate), enddate=_date(new.enddate))
        .returning(routine.routineid)
    ).scalar_one()
    return new.model_dump()


def update_routine(connection, user_id: int, data: dict) -> bool:
    new = Routine.model_validate(data)
    result = connection.execute(
        update(routine)
        .values(routinename=new.name, day=new.day, starttime=timedelta(seconds=new.starttime), estimated=new.estimated, startdate=_date(new.startdate), enddate=_date(new.enddate))
        .where(routine.routineid == new.id, routine.user_id == user_id)
    )
    if result.rowcount == 0:
        raise NotFoundError("Routine not found")
    return True


def delete_routine(connection, user_id: int, id: int) -> bool:
    result = connection.execute(
        delete(routine)
        .where(routine.routineid == id, routine.user_id == user_id)
    )
    if result.rowcount == 0:
        raise NotFoundError("Routine not found")
    return True
