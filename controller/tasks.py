from fastapi import APIRouter, Response

from conn import DB
from dto.plan import Plan
from dto.task import RawTask, Task
from service import plan, task

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("")
def get_tasks(connection: DB, undone: bool = False) -> list[Task]:
    return task.get_undone_tasks(connection) if undone else task.get_all_tasks(connection)


@router.get("/{id}")
def get_task(id: int, connection: DB) -> Task:
    return task.get_task_by_id(connection, id)


@router.get("/{id}/subtasks")
def get_subtasks(id: int, connection: DB) -> list[Task]:
    task.get_task_by_id(connection, id)
    return task.get_subtasks_by_id(connection, id)


@router.get("/{id}/plans")
def get_task_plans(id: int, connection: DB) -> list[Plan]:
    task.get_task_by_id(connection, id)
    return plan.get_plans_by_task_id(connection, id)


@router.post("", status_code=201)
def create_task(data: RawTask, connection: DB) -> RawTask:
    return task.insert_task(connection, data.model_dump(mode="json"))


@router.put("/{id}")
def update_task(id: int, data: RawTask, connection: DB) -> RawTask:
    return task.update_task(connection, {**data.model_dump(mode="json"), "id": id})


@router.delete("/{id}", status_code=204)
def delete_task(id: int, connection: DB):
    task.delete_task(connection, id)
    return Response(status_code=204)
