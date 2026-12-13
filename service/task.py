from datetime import datetime

from sqlalchemy import delete, func, insert, or_, select, update
from sqlalchemy.orm import aliased

from dto.fields import to_utc_iso
from dto.task import RawTask, Task
from model.plan import PlanTable as plan
from model.task import TaskTable as task
from service.errors import NotFoundError

# SQL table aliases (FROM task child / task super / task sub).
child = aliased(task, name="child")
sub = aliased(task, name="sub")
super_ = aliased(task, name="super")

# Replaces the Oracle task_plan view.
task_plan = (
    select(plan.taskid, func.sum(plan.estimated).label("planned"), func.sum(plan.done).label("done"))
    .select_from(plan)
    .group_by(plan.taskid)
    .subquery("task_plan")
)


def _tuple_to_task(
    estimated: float,
    taskid: int,
    taskname: str | None,
    supertaskid: int | None,
    supertaskname: str | None,
    deadline: datetime | None,
    planned: float | None,
    done: float | None,
) -> Task:
    return Task(
        estimated=estimated,
        id=taskid,
        name=taskname,
        supertaskid=supertaskid,
        supertaskname=supertaskname,
        deadline=to_utc_iso(deadline) if deadline else None,
        planned=planned or 0,
        done=done or 0,
    )


def get_all_tasks(connection, user_id: int) -> list[dict]:
    stmt = (
        select(child.estimated, child.taskid, child.taskname, child.supertask, super_.taskname, child.deadline, task_plan.c.planned, task_plan.c.done)
        .select_from(child)
        .where(child.user_id == user_id)
        .outerjoin(super_, child.supertask == super_.taskid)
        .outerjoin(task_plan, child.taskid == task_plan.c.taskid)
        .order_by(child.supertask.desc())
    )
    return [_tuple_to_task(*row).model_dump() for row in connection.execute(stmt)]


def get_task_by_id(connection, user_id: int, id: int) -> dict:
    stmt = (
        select(child.estimated, child.taskid, child.taskname, child.supertask, super_.taskname, child.deadline, task_plan.c.planned, task_plan.c.done)
        .select_from(child)
        .where(child.user_id == user_id)
        .outerjoin(super_, child.supertask == super_.taskid)
        .outerjoin(task_plan, child.taskid == task_plan.c.taskid)
        .where(child.taskid == id)
    )
    row = connection.execute(stmt).first()
    if row is None:
        raise NotFoundError(f"Task {id} not found")
    return _tuple_to_task(*row).model_dump()


def get_subtasks_by_id(connection, user_id: int, id: int) -> list[dict]:
    stmt = (
        select(sub.estimated, sub.taskid, sub.taskname, sub.supertask, super_.taskname, sub.deadline, task_plan.c.planned, task_plan.c.done)
        .select_from(sub)
        .where(sub.user_id == user_id)
        .join(super_, sub.supertask == super_.taskid)
        .outerjoin(task_plan, sub.taskid == task_plan.c.taskid)
        .where(sub.supertask == id)
    )
    return [_tuple_to_task(*row).model_dump() for row in connection.execute(stmt)]


def get_undone_tasks(connection, user_id: int) -> list[dict]:
    stmt = (
        select(child.estimated, child.taskid, child.taskname, child.supertask, super_.taskname, child.deadline, task_plan.c.planned, task_plan.c.done)
        .select_from(child)
        .where(child.user_id == user_id)
        .outerjoin(super_, child.supertask == super_.taskid)
        .outerjoin(task_plan, child.taskid == task_plan.c.taskid)
        .where(or_(child.estimated > task_plan.c.done, task_plan.c.done.is_(None)))
    )
    return [_tuple_to_task(*row).model_dump() for row in connection.execute(stmt)]


def insert_task(connection, user_id: int, data: dict) -> dict:
    new = RawTask.model_validate(data)
    if new.supertaskid is not None:
        get_task_by_id(connection, user_id, new.supertaskid)
    new.id = connection.execute(
        insert(task)
        .values(user_id=user_id, taskname=new.name, supertask=new.supertaskid, deadline=_deadline(new), estimated=new.estimated)
        .returning(task.taskid)
    ).scalar_one()
    return new.model_dump()


def update_task(connection, user_id: int, data: dict) -> dict:
    new = RawTask.model_validate(data)
    if new.supertaskid is not None:
        get_task_by_id(connection, user_id, new.supertaskid)
    result = connection.execute(
        update(task)
        .values(taskname=new.name, supertask=new.supertaskid, deadline=_deadline(new), estimated=new.estimated)
        .where(task.taskid == new.id, task.user_id == user_id)
    )
    if result.rowcount == 0:
        raise NotFoundError("Task not found")
    return new.model_dump()


def delete_task(connection, user_id: int, id: int) -> bool:
    result = connection.execute(
        delete(task)
        .where(task.taskid == id, task.user_id == user_id)
    )
    if result.rowcount == 0:
        raise NotFoundError("Task not found")
    return True


def _deadline(new: RawTask) -> datetime | None:
    return datetime.fromisoformat(new.deadline) if new.deadline else None
