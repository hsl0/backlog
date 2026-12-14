"""Runs the services against a real, migrated PostgreSQL.

Skipped unless TEST_DATABASE_URL is set, e.g.
postgresql+psycopg://backlog:test@127.0.0.1:55432/backlog (after `alembic upgrade head`).
Each test runs in a transaction that is rolled back.
"""
import os

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy import insert, select
from model.account import UserTable
from model.plan import PlanTable

from util.conn import create_pool
from service import plan, routine, task

URL = os.getenv("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL not set")


@pytest.fixture
def db():
    engine = create_pool(URL)
    with engine.connect() as connection:
        connection.info["user_id"] = connection.execute(insert(UserTable).values(email="service@example.com", password_hash="not-used").returning(UserTable.id)).scalar_one()
        yield connection
        connection.rollback()
    engine.dispose()


def test_task_and_plan_round_trip(db):
    parent = task.insert_task(db, db.info["user_id"], {"estimated": 10, "name": "parent", "deadline": "2026-11-30T15:00:00.400Z"})
    child = task.insert_task(db, db.info["user_id"], {"estimated": 3, "name": "child", "supertaskid": parent["id"]})
    assert parent["deadline"] == "2026-11-30T15:00:00Z"

    plan.insert_plan(db, db.info["user_id"], {"taskid": child["id"], "startdate": "2026-11-23T00:00:00Z", "estimated": 2, "done": 1})
    plan.insert_plan(db, db.info["user_id"], {"taskid": child["id"], "startdate": "2026-11-24T00:00:00Z", "estimated": 1})

    read = task.get_task_by_id(db, db.info["user_id"], child["id"])
    assert read == {**read, "supertaskname": "parent", "planned": 3, "done": 1}
    assert task.get_task_by_id(db, db.info["user_id"], parent["id"])["deadline"] == "2026-11-30T15:00:00Z"
    assert [t["id"] for t in task.get_subtasks_by_id(db, db.info["user_id"], parent["id"])] == [child["id"]]
    assert child["id"] in [t["id"] for t in task.get_undone_tasks(db, db.info["user_id"])]

    # [start, end) on the start instant
    week = plan.get_plans_between(db, db.info["user_id"], "2026-11-22T15:00:00Z", "2026-11-24T00:00:00Z")
    assert [p["startdate"] for p in week] == ["2026-11-23T00:00:00Z"]

    # The plan key read back from the API is the exact key for update/delete.
    key = plan.get_plans_by_task_id(db, db.info["user_id"], child["id"])[0]["startdate"]
    plan.update_plan(db, db.info["user_id"], child["id"], key, {"taskid": child["id"], "startdate": "2026-11-25T00:00:00Z", "estimated": 2})
    assert [p["startdate"] for p in plan.get_plans_by_task_id(db, db.info["user_id"], child["id"])] == ["2026-11-24T00:00:00Z", "2026-11-25T00:00:00Z"]
    assert plan.delete_plan(db, db.info["user_id"], child["id"], "2026-11-25T00:00:00Z")
    assert task.delete_task(db, db.info["user_id"], child["id"])
    assert db.execute(select(PlanTable.taskid).where(PlanTable.taskid == child["id"])).first() is None


def test_update_task_writes_each_column(db):
    new = task.insert_task(db, db.info["user_id"], {"estimated": 1, "name": "before"})
    task.update_task(db, db.info["user_id"], {"id": new["id"], "estimated": 4, "name": "after", "deadline": "2026-12-01T00:00:00Z"})
    read = task.get_task_by_id(db, db.info["user_id"], new["id"])
    assert (read["name"], read["estimated"], read["deadline"]) == ("after", 4, "2026-12-01T00:00:00Z")


def test_deleting_task_with_subtask_violates_constraint(db):
    parent = task.insert_task(db, db.info["user_id"], {"estimated": 1})
    task.insert_task(db, db.info["user_id"], {"estimated": 1, "supertaskid": parent["id"]})
    with pytest.raises(IntegrityError):
        task.delete_task(db, db.info["user_id"], parent["id"])


def test_routine_range_uses_offset_instants_and_open_bounds(db):
    # Seoul Monday 01:00 = 00:00 UTC Monday − 8h; first occurrence 2026-11-22T16:00Z.
    seoul = routine.insert_routine(db, db.info["user_id"], {"day": "MON", "starttime": -8 * 3600, "estimated": 1, "startdate": "2026-11-23", "enddate": "2026-11-30"})
    open_ended = routine.insert_routine(db, db.info["user_id"], {"day": "TUE", "starttime": 3600, "estimated": 1})
    assert routine.get_routine_by_id(db, db.info["user_id"], seoul["id"])["starttime"] == -8 * 3600

    def ids(start, end):
        return {r["id"] for r in routine.get_routines_between(db, db.info["user_id"], start, end)} & {seoul["id"], open_ended["id"]}

    assert ids("2026-11-22T15:00:00Z", "2026-11-29T15:00:00Z") == {seoul["id"], open_ended["id"]}
    # end == first occurrence instant → excluded; start == last occurrence instant → included
    assert ids("2026-11-15T15:00:00Z", "2026-11-22T16:00:00Z") == {open_ended["id"]}
    assert ids("2026-11-29T16:00:00Z", "2026-12-06T15:00:00Z") == {seoul["id"], open_ended["id"]}
    assert ids("2026-11-29T16:00:01Z", "2026-12-06T15:00:00Z") == {open_ended["id"]}

    assert routine.update_routine(db, db.info["user_id"], {**seoul, "starttime": 0, "name": "renamed"})
    assert routine.get_routine_by_id(db, db.info["user_id"], seoul["id"])["name"] == "renamed"
    assert routine.delete_routine(db, db.info["user_id"], seoul["id"])
