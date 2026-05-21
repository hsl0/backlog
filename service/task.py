import eel
from datetime import datetime
from dataclasses import asdict

from conn import get_cursor, commit
from dto.task import Task, RawTask
from util import from_dict


def _tuple_to_task(
    estimated: int,
    taskid: int,
    taskname: str | None,
    supertaskid: int | None,
    supertaskname: str | None,
    deadline: datetime | None,
    planned: int | None,
    done: int | None,
) -> Task:
    return Task(
        estimated=estimated,
        id=taskid,
        name=taskname,
        supertaskid=supertaskid,
        supertaskname=supertaskname,
        deadline=deadline.isoformat() if deadline else None,
        planned=planned or 0,
        done=done or 0,
    )


@eel.expose
def get_all_tasks() -> list[dict]:
    sql = """
        SELECT child.estimated, child.taskid, child.taskname, child.supertask, super.taskname, child.deadline, p.planned, p.done
        FROM task child
        LEFT OUTER JOIN task super ON child.supertask = super.taskid
        LEFT OUTER JOIN task_plan p ON child.taskid = p.taskid
        ORDER BY child.supertask DESC
    """

    with get_cursor() as cur:
        cur.execute(sql)

        return [asdict(_tuple_to_task(*row)) for row in cur.fetchall()]


@eel.expose
def get_task_by_id(id: int) -> dict:
    sql = """
        SELECT child.estimated, child.taskid, child.taskname, child.supertask, super.taskname, child.deadline, p.planned, p.done
        FROM task child
        LEFT OUTER JOIN task super ON child.supertask = super.taskid
        LEFT OUTER JOIN task_plan p ON child.taskid = p.taskid
        WHERE child.taskid=:1
    """
    vals = (id,)

    with get_cursor() as cur:
        cur.execute(sql, vals)

        return asdict(_tuple_to_task(*cur.fetchone()))


@eel.expose
def get_subtasks_by_id(id: int) -> list[dict]:
    sql = """
        SELECT sub.estimated, sub.taskid, sub.taskname, sub.supertask, super.taskname, sub.deadline, planned, done
        FROM task sub
        JOIN task super ON sub.supertask = super.taskid
        LEFT OUTER JOIN task_plan ON sub.taskid = task_plan.taskid
        WHERE sub.supertask=:1
    """
    vals = (id,)

    with get_cursor() as cur:
        cur.execute(sql, vals)

        return [asdict(_tuple_to_task(*row)) for row in cur.fetchall()]


@eel.expose
def get_undone_tasks() -> list[dict]:
    sql = """
        SELECT child.estimated, child.taskid, child.taskname, child.supertask, super.taskname, child.deadline, planned, done
        FROM task child
        LEFT OUTER JOIN task super ON child.supertask = super.taskid
        LEFT OUTER JOIN task_plan p ON child.taskid = p.taskid
        WHERE (child.estimated > done) OR (done IS NULL)
    """

    with get_cursor() as cur:
        cur.execute(sql)

        return [asdict(_tuple_to_task(*row)) for row in cur.fetchall()]


@eel.expose
def insert_task(data: dict) -> dict:
    task = from_dict(RawTask, data)

    sql = """
        INSERT INTO task (taskid, taskname, supertask, deadline, estimated)
        VALUES (:1, :2, :3, :4, :5)
        RETURNING taskid INTO :6
    """
    with get_cursor() as cur:
        newid = cur.var(int)
        vals = (
            task.id,
            task.name,
            task.supertaskid,
            task.deadline,
            task.estimated,
            newid,
        )

        cur.execute(sql, vals)
        commit()

        (task.id,) = newid.getvalue()

        return asdict(task)


@eel.expose
def update_task(data: dict) -> dict:
    task = from_dict(RawTask, data)

    sql = """
        UPDATE task
        SET taskname = :2,
            supertask = :3,
            deadline = :4,
            estimated = :5
        WHERE taskid = :1
    """
    vals = (task.id, task.name, task.supertaskid, task.deadline, task.estimated)

    with get_cursor() as cur:
        cur.execute(sql, vals)
        commit()

        return asdict(task)


@eel.expose
def delete_task(id: int) -> bool:
    sql = """
        DELETE FROM task
        WHERE taskid = :1
    """
    vals = (id,)

    with get_cursor() as cur:
        cur.execute(sql, vals)
        commit()

        return True
