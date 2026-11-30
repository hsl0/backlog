from fastapi import APIRouter, HTTPException, Response

from conn import DB
from dto.fields import DateTimeString
from dto.routine import Routine
from dto.day import Day
from service import routine

router = APIRouter(prefix="/routines", tags=["routines"])


@router.get("")
def get_routines(
    connection: DB,
    start: DateTimeString | None = None,
    end: DateTimeString | None = None,
    day: Day | None = None,
    date: DateTimeString | None = None,
) -> list[Routine]:
    if start is not None and end is not None and day is None and date is None:
        return routine.get_routines_between(connection, start, end)
    if day is not None and date is not None and start is None and end is None:
        return routine.get_routines_by_day(connection, day, date)
    raise HTTPException(422, "start와 end 또는 day와 date를 지정하세요.")


@router.get("/{id}")
def get_routine(id: int, connection: DB) -> Routine:
    return routine.get_routine_by_id(connection, id)


@router.post("", status_code=201)
def create_routine(data: Routine, connection: DB) -> Routine:
    return routine.insert_routine(connection, data.model_dump(mode="json"))


@router.put("/{id}")
def update_routine(id: int, data: Routine, connection: DB) -> bool:
    return routine.update_routine(connection, {**data.model_dump(mode="json"), "id": id})


@router.delete("/{id}", status_code=204)
def delete_routine(id: int, connection: DB):
    routine.delete_routine(connection, id)
    return Response(status_code=204)
