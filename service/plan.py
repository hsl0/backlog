from datetime import datetime

from conn import get_cursor
from service.errors import NotFoundError
from dto.plan import Plan, RawPlan
from util import parse_tz


def _tuple_to_plan(
    taskid: int,
    startdate: datetime,
    estimated: int,
    taskname: str | None,
    done: int | None,
) -> Plan:
    return Plan(
        taskid=taskid,
        startdate=startdate.isoformat(),
        estimated=estimated,
        taskname=taskname,
        done=done,
    )


def get_all_plans(connection) -> list[dict]:
    sql = """
        SELECT plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done
        FROM plan
        JOIN task ON plan.taskid = task.taskid
    """

    with get_cursor(connection) as cur:
        cur.execute(sql)
        return [_tuple_to_plan(*row).model_dump() for row in cur.fetchall()]


def get_plans_between(connection, start_date: str, end_date: str) -> list[dict]:
    sql = """
        SELECT plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done
        FROM plan
        JOIN task ON plan.taskid = task.taskid
        WHERE TRUNC(startdate) BETWEEN :1 AND :2
    """

    with get_cursor(connection) as cur:
        cur.execute(sql, (parse_tz(start_date), parse_tz(end_date)))
        return [_tuple_to_plan(*row).model_dump() for row in cur.fetchall()]


def get_plans_by_date(connection, target_date: str) -> list[dict]:
    sql = """
        SELECT plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done
        FROM plan
        JOIN task ON plan.taskid = task.taskid
        WHERE TRUNC(startdate) = :1
    """

    with get_cursor(connection) as cur:
        cur.execute(sql, (parse_tz(target_date),))
        return [_tuple_to_plan(*row).model_dump() for row in cur.fetchall()]


def get_plans_by_task_id(connection, task_id: int) -> list[dict]:
    sql = """
        SELECT plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done
        FROM plan
        JOIN task ON plan.taskid = task.taskid
        WHERE plan.taskid = :1
        ORDER BY plan.startdate
    """

    with get_cursor(connection) as cur:
        cur.execute(sql, (task_id,))
        return [_tuple_to_plan(*row).model_dump() for row in cur.fetchall()]


def insert_plan(connection, data: dict) -> dict:
    plan = RawPlan.model_validate(data)

    sql = """
        INSERT INTO plan (taskid, startdate, estimated, done)
        VALUES (:1, :2, :3, :4)
    """

    with get_cursor(connection) as cur:
        cur.execute(
            sql,
            (
                plan.taskid,
                datetime.fromisoformat(plan.startdate),
                plan.estimated,
                plan.done,
            ),
        )
        return plan.model_dump()


def update_plan(connection, taskid: int, startdate: str, newPlan: dict) -> dict:
    new = RawPlan.model_validate(newPlan)

    if taskid != new.taskid:
        raise TypeError("taskid must not be changed")

    sql = """
        UPDATE plan
        SET startdate = :new_startdate,
            estimated = :estimated,
            done = :done
        WHERE (taskid = :taskid) AND (startdate = :orig_startdate)
    """
    vals = {
        "taskid": taskid,
        "orig_startdate": datetime.fromisoformat(startdate),
        "new_startdate": datetime.fromisoformat(new.startdate),
        "estimated": new.estimated,
        "done": new.done,
    }

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)
        if cur.rowcount == 0:
            raise NotFoundError("Plan not found")
        return new.model_dump()


def delete_plan(connection, taskid: int, startdate: str) -> bool:
    sql = """
        DELETE FROM plan
        WHERE (taskid = :1) AND (startdate = :2)
    """
    vals = (taskid, datetime.fromisoformat(startdate))

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)
        if cur.rowcount == 0:
            raise NotFoundError("Plan not found")

        return True
