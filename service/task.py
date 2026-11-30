from datetime import datetime

from conn import get_cursor
from service.errors import NotFoundError
from dto.task import Task, RawTask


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


def get_all_tasks(connection) -> list[dict]:
    sql = """
        SELECT child.estimated, child.taskid, child.taskname, child.supertask, super.taskname, child.deadline, p.planned, p.done
        FROM task child
        LEFT OUTER JOIN task super ON child.supertask = super.taskid
        LEFT OUTER JOIN task_plan p ON child.taskid = p.taskid
        ORDER BY child.supertask DESC
    """

    with get_cursor(connection) as cur:
        cur.execute(sql)

        return [_tuple_to_task(*row).model_dump() for row in cur.fetchall()]


def get_task_by_id(connection, id: int) -> dict:
    sql = """
        SELECT child.estimated, child.taskid, child.taskname, child.supertask, super.taskname, child.deadline, p.planned, p.done
        FROM task child
        LEFT OUTER JOIN task super ON child.supertask = super.taskid
        LEFT OUTER JOIN task_plan p ON child.taskid = p.taskid
        WHERE child.taskid=:1
    """
    vals = (id,)

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)

        row = cur.fetchone()
        if row is None:
            raise NotFoundError(f"Task {id} not found")
        return _tuple_to_task(*row).model_dump()


def get_subtasks_by_id(connection, id: int) -> list[dict]:
    sql = """
        SELECT sub.estimated, sub.taskid, sub.taskname, sub.supertask, super.taskname, sub.deadline, planned, done
        FROM task sub
        JOIN task super ON sub.supertask = super.taskid
        LEFT OUTER JOIN task_plan ON sub.taskid = task_plan.taskid
        WHERE sub.supertask=:1
    """
    vals = (id,)

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)

        return [_tuple_to_task(*row).model_dump() for row in cur.fetchall()]


def get_undone_tasks(connection) -> list[dict]:
    sql = """
        SELECT child.estimated, child.taskid, child.taskname, child.supertask, super.taskname, child.deadline, planned, done
        FROM task child
        LEFT OUTER JOIN task super ON child.supertask = super.taskid
        LEFT OUTER JOIN task_plan p ON child.taskid = p.taskid
        WHERE (child.estimated > done) OR (done IS NULL)
    """

    with get_cursor(connection) as cur:
        cur.execute(sql)

        return [_tuple_to_task(*row).model_dump() for row in cur.fetchall()]


def insert_task(connection, data: dict) -> dict:
    task = RawTask.model_validate(data)

    sql = """
        INSERT INTO task (taskid, taskname, supertask, deadline, estimated)
        VALUES (:1, :2, :3, :4, :5)
        RETURNING taskid INTO :6
    """
    with get_cursor(connection) as cur:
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

        (task.id,) = newid.getvalue()

        return task.model_dump()


def update_task(connection, data: dict) -> dict:
    task = RawTask.model_validate(data)

    sql = """
        UPDATE task
        SET taskname = :2,
            supertask = :3,
            deadline = :4,
            estimated = :5
        WHERE taskid = :1
    """
    vals = (task.id, task.name, task.supertaskid, task.deadline, task.estimated)

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)
        if cur.rowcount == 0:
            raise NotFoundError("Task not found")

        return task.model_dump()


def delete_task(connection, id: int) -> bool:
    sql = """
        DELETE FROM task
        WHERE taskid = :1
    """
    vals = (id,)

    with get_cursor(connection) as cur:
        cur.execute(sql, vals)
        if cur.rowcount == 0:
            raise NotFoundError("Task not found")

        return True
