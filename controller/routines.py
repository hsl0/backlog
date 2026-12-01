from fastapi import APIRouter, Response

from conn import DB
from dto.fields import DateTimeString
from dto.routine import Routine
from service import routine

router = APIRouter(prefix="/routines", tags=["routines"])


@router.get("")
def get_routines(connection: DB, start: DateTimeString, end: DateTimeString) -> list[Routine]:
    return routine.get_routines_between(connection, start, end)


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
