from fastapi import APIRouter, Response

from util.conn import DB
from util.auth import CurrentUser
from dto.plan import Plan
from dto.task import RawTask, Task
from service import plan, task

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("")
def get_tasks(connection: DB, user: CurrentUser, undone: bool = False) -> list[Task]:
    return task.get_undone_tasks(connection, user.id) if undone else task.get_all_tasks(connection, user.id)


@router.get("/{id}")
def get_task(id: int, connection: DB, user: CurrentUser) -> Task:
    return task.get_task_by_id(connection, user.id, id)


@router.get("/{id}/subtasks")
def get_subtasks(id: int, connection: DB, user: CurrentUser) -> list[Task]:
    task.get_task_by_id(connection, user.id, id)
    return task.get_subtasks_by_id(connection, user.id, id)


@router.get("/{id}/plans")
def get_task_plans(id: int, connection: DB, user: CurrentUser) -> list[Plan]:
    task.get_task_by_id(connection, user.id, id)
    return plan.get_plans_by_task_id(connection, user.id, id)


@router.post("", status_code=201)
def create_task(data: RawTask, connection: DB, user: CurrentUser) -> RawTask:
    return task.insert_task(connection, user.id, data.model_dump(mode="json"))


@router.put("/{id}")
def update_task(id: int, data: RawTask, connection: DB, user: CurrentUser) -> RawTask:
    return task.update_task(connection, user.id, {**data.model_dump(mode="json"), "id": id})


@router.delete("/{id}", status_code=204)
def delete_task(id: int, connection: DB, user: CurrentUser):
    task.delete_task(connection, user.id, id)
    return Response(status_code=204)
