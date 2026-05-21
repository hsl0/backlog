import eel
from datetime import datetime
from dataclasses import asdict

from conn import get_cursor, commit
from dto.plan import Plan, RawPlan
from util import parse_tz, from_dict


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


@eel.expose
def get_all_plans() -> list[dict]:
    sql = """
        SELECT plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done
        FROM plan
        JOIN task ON plan.taskid = task.taskid
    """

    with get_cursor() as cur:
        cur.execute(sql)
        return [asdict(_tuple_to_plan(*row)) for row in cur.fetchall()]


@eel.expose
def get_plans_between(start_date: str, end_date: str) -> list[dict]:
    sql = """
        SELECT plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done
        FROM plan
        JOIN task ON plan.taskid = task.taskid
        WHERE TRUNC(startdate) BETWEEN :1 AND :2
    """

    with get_cursor() as cur:
        cur.execute(sql, (parse_tz(start_date), parse_tz(end_date)))
        return [asdict(_tuple_to_plan(*row)) for row in cur.fetchall()]


@eel.expose
def get_plans_by_date(target_date: str) -> list[dict]:
    sql = """
        SELECT plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done
        FROM plan
        JOIN task ON plan.taskid = task.taskid
        WHERE TRUNC(startdate) = :1
    """

    with get_cursor() as cur:
        cur.execute(sql, (parse_tz(target_date),))
        return [asdict(_tuple_to_plan(*row)) for row in cur.fetchall()]


@eel.expose
def get_plans_by_task_id(task_id: int) -> list[dict]:
    sql = """
        SELECT plan.taskid, plan.startdate, plan.estimated, task.taskname, plan.done
        FROM plan
        JOIN task ON plan.taskid = task.taskid
        WHERE plan.taskid = :1
        ORDER BY plan.startdate
    """

    with get_cursor() as cur:
        cur.execute(sql, (task_id,))
        return [asdict(_tuple_to_plan(*row)) for row in cur.fetchall()]


@eel.expose
def insert_plan(data: dict) -> dict:
    plan = from_dict(RawPlan, data)

    sql = """
        INSERT INTO plan (taskid, startdate, estimated, done)
        VALUES (:1, :2, :3, :4)
    """

    with get_cursor() as cur:
        cur.execute(
            sql,
            (
                plan.taskid,
                datetime.fromisoformat(plan.startdate),
                plan.estimated,
                plan.done,
            ),
        )
        commit()
        return asdict(plan)


@eel.expose
def update_plan(originalPlan: dict, newPlan: dict) -> dict:
    original = from_dict(RawPlan, originalPlan)
    new = from_dict(RawPlan, newPlan)

    if original.taskid != new.taskid:
        raise TypeError("taskid must not be changed")

    sql = """
        UPDATE plan
        SET startdate = :new_startdate,
            estimated = :estimated,
            done = :done
        WHERE (taskid = :taskid) AND (startdate = :orig_startdate)
    """
    vals = {
        "taskid": original.taskid,
        "orig_startdate": datetime.fromisoformat(original.startdate),
        "new_startdate": datetime.fromisoformat(new.startdate),
        "estimated": new.estimated,
        "done": new.done,
    }

    with get_cursor() as cur:
        cur.execute(sql, vals)
        commit()
        return asdict(new)


@eel.expose
def delete_plan(data: dict) -> bool:
    plan = from_dict(RawPlan, data)

    sql = """
        DELETE FROM plan
        WHERE (taskid = :1) AND (startdate = :2)
    """
    vals = (plan.taskid, datetime.fromisoformat(plan.startdate))

    with get_cursor() as cur:
        cur.execute(sql, vals)
        commit()

        return True
