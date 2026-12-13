from datetime import datetime

from sqlalchemy import and_, delete, insert, select, update

from dto.fields import to_utc_iso
from dto.plan import Plan, RawPlan
from model.plan import PlanTable as plan
from model.task import TaskTable as task
from service.errors import NotFoundError
from service.task import get_task_by_id


def _tuple_to_plan(
    taskid: int,
    startdate: datetime,
    estimated: float,
    taskname: str | None,
    done: float | None,
) -> Plan:
    return Plan(
        taskid=taskid,
        startdate=to_utc_iso(startdate),
        estimated=estimated,
        taskname=taskname,
        done=done,
    )


def get_all_plans(connection, user_id: int) -> list[dict]:
    stmt = (
        select(plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done)
        .select_from(plan)
        .join(task, plan.taskid == task.taskid)
        .where(task.user_id == user_id)
    )
    return [_tuple_to_plan(*row).model_dump() for row in connection.execute(stmt)]


def get_plans_between(connection, user_id: int, start: str, end: str) -> list[dict]:
    stmt = (
        select(plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done)
        .select_from(plan)
        .join(task, plan.taskid == task.taskid)
        .where(task.user_id == user_id)
        .where(and_(plan.startdate >= datetime.fromisoformat(start), plan.startdate < datetime.fromisoformat(end)))
    )
    return [_tuple_to_plan(*row).model_dump() for row in connection.execute(stmt)]


def get_plans_by_task_id(connection, user_id: int, task_id: int) -> list[dict]:
    stmt = (
        select(plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done)
        .select_from(plan)
        .join(task, plan.taskid == task.taskid)
        .where(task.user_id == user_id)
        .where(plan.taskid == task_id)
        .order_by(plan.startdate)
    )
    return [_tuple_to_plan(*row).model_dump() for row in connection.execute(stmt)]


def insert_plan(connection, user_id: int, data: dict) -> dict:
    new = RawPlan.model_validate(data)
    get_task_by_id(connection, user_id, new.taskid)
    connection.execute(
        insert(plan)
        .values(taskid=new.taskid, startdate=datetime.fromisoformat(new.startdate), estimated=new.estimated, done=new.done)
    )
    return new.model_dump()


def update_plan(connection, user_id: int, taskid: int, startdate: str, newPlan: dict) -> dict:
    new = RawPlan.model_validate(newPlan)
    get_task_by_id(connection, user_id, taskid)

    if taskid != new.taskid:
        raise TypeError("taskid must not be changed")

    result = connection.execute(
        update(plan)
        .values(startdate=datetime.fromisoformat(new.startdate), estimated=new.estimated, done=new.done)
        .where(and_(plan.taskid == taskid, plan.startdate == datetime.fromisoformat(startdate)))
    )
    if result.rowcount == 0:
        raise NotFoundError("Plan not found")
    return new.model_dump()


def delete_plan(connection, user_id: int, taskid: int, startdate: str) -> bool:
    get_task_by_id(connection, user_id, taskid)
    result = connection.execute(
        delete(plan)
        .where(and_(plan.taskid == taskid, plan.startdate == datetime.fromisoformat(startdate)))
    )
    if result.rowcount == 0:
        raise NotFoundError("Plan not found")
    return True
