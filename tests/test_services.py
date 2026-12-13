from datetime import date, datetime, timedelta, timezone

import pytest

from service import plan, routine, task
from service.errors import NotFoundError

UTC = timezone.utc


@pytest.mark.parametrize("function,args", [
    (task.get_task_by_id, (7,)),
    (routine.get_routine_by_id, (7,)),
])
def test_missing_reads(connection, function, args):
    with pytest.raises(NotFoundError):
        function(connection, 1, *args)


@pytest.mark.parametrize("function,args", [
    (task.update_task, ({"id": 7, "estimated": 0.5},)),
    (task.delete_task, (7,)),
    (plan.update_plan, (7, "2026-11-21T09:00:00Z", {"taskid": 7, "startdate": "2026-11-22T10:00:00Z", "estimated": 0.5})),
    (plan.delete_plan, (7, "2026-11-21T09:00:00Z")),
    (routine.update_routine, ({"id": 7, "day": "MON", "starttime": 32400, "estimated": 0.5},)),
    (routine.delete_routine, (7,)),
])
def test_missing_writes(connection, function, args):
    connection.result.rowcount = 0
    with pytest.raises(NotFoundError):
        function(connection, 1, *args)
    connection.commit.assert_not_called()


def test_plan_range_is_half_open_utc_instants(connection):
    plan.get_plans_between(connection, 1, "2026-11-22T15:00:00Z", "2026-11-29T15:00:00Z")
    sql = connection.statement()
    assert "plan.startdate >= %(startdate_1)s" in str(sql) and "plan.startdate < %(startdate_2)s" in str(sql)
    assert sql.params == {"user_id_1": 1, "startdate_1": datetime(2026, 11, 22, 15, tzinfo=UTC), "startdate_2": datetime(2026, 11, 29, 15, tzinfo=UTC)}


def test_routine_range_uses_offset_occurrences_and_open_bounds(connection):
    routine.get_routines_between(connection, 1, "2026-11-22T15:00:00Z", "2026-11-29T15:00:00Z")
    sql = connection.statement()
    assert "(routine.startdate IS NULL OR (routine.startdate + routine.starttime) AT TIME ZONE" in str(sql)
    assert "(routine.enddate IS NULL OR (routine.enddate + routine.starttime) AT TIME ZONE" in str(sql)
    assert "::TIMESTAMP WITH TIME ZONE" in str(sql)
    assert sql.params["param_2"] == datetime(2026, 11, 29, 15, tzinfo=UTC)
    assert sql.params["param_4"] == datetime(2026, 11, 22, 15, tzinfo=UTC)


def test_reads_return_utc_and_offset_seconds(connection):
    connection.rows = [(7, datetime(2026, 11, 21, 0, tzinfo=UTC), 0.5, "x", None)]
    assert plan.get_all_plans(connection, 1)[0]["startdate"] == "2026-11-21T00:00:00Z"
    connection.result.first.return_value = (7, None, "MON", timedelta(hours=-8), 1, date(2026, 3, 3), None)
    result = routine.get_routine_by_id(connection, 1, 7)
    assert result["starttime"] == -28800
    assert result["startdate"] == "2026-03-03" and result["enddate"] is None


def test_insert_returns_generated_id_and_binds_by_name(connection):
    connection.result.scalar_one.return_value = 42
    result = task.insert_task(connection, 1, {"estimated": 0.5, "name": "x", "deadline": "2026-11-30T15:00:00.250Z"})
    assert result["id"] == 42 and result["deadline"] == "2026-11-30T15:00:00Z"
    sql = connection.statement()
    assert "RETURNING task.taskid" in str(sql)
    assert sql.params == {"user_id": 1, "taskname": "x", "supertask": None, "deadline": datetime(2026, 11, 30, 15, tzinfo=UTC), "estimated": 0.5}
    connection.commit.assert_not_called()


def test_update_task_binds_each_column_to_its_value(connection):
    connection.result.first.return_value = (2, 7, None, None, None, None, None, None)
    # The Oracle version bound `:2..:1` positionally, shifting every value by one column.
    task.update_task(connection, 1, {"id": 7, "name": "x", "supertaskid": 3, "estimated": 2})
    sql = connection.statement()
    assert sql.params == {"taskname": "x", "supertask": 3, "deadline": None, "estimated": 2.0, "taskid_1": 7, "user_id_1": 1}


def test_plan_move_uses_original_key(connection):
    connection.result.first.return_value = (2, 7, None, None, None, None, None, None)
    result = plan.update_plan(connection, 1, 7, "2026-11-21T09:00:00Z", {"taskid": 7, "startdate": "2026-11-22T10:00:00Z", "estimated": 0.5})
    params = connection.statement().params
    assert params["startdate_1"] == datetime(2026, 11, 21, 9, tzinfo=UTC)
    assert params["startdate"] == datetime(2026, 11, 22, 10, tzinfo=UTC)
    assert result["startdate"] == "2026-11-22T10:00:00Z"


def test_routine_insert_keeps_null_dates_and_negative_offset(connection):
    connection.result.scalar_one.return_value = 42
    result = routine.insert_routine(connection, 1, {"day": "MON", "starttime": -28800, "estimated": 0.5})
    assert result["id"] == 42 and result["startdate"] is None and result["enddate"] is None
    params = connection.statement().params
    assert params["starttime"] == timedelta(hours=-8)
    assert params["startdate"] is None and params["enddate"] is None
