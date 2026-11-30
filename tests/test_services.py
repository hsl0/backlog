from datetime import date, datetime

import pytest

from service import plan, routine, task
from service.errors import NotFoundError


@pytest.mark.parametrize("function,args", [
    (task.get_task_by_id, (7,)),
    (routine.get_routine_by_id, (7,)),
])
def test_missing_reads(connection, function, args):
    with pytest.raises(NotFoundError):
        function(connection, *args)


@pytest.mark.parametrize("function,args", [
    (task.update_task, ({"id": 7, "estimated": 0.5},)),
    (task.delete_task, (7,)),
    (plan.update_plan, (7, "2026-11-21T09:00:00", {"taskid": 7, "startdate": "2026-11-22T10:00:00", "estimated": 0.5})),
    (plan.delete_plan, (7, "2026-11-21T09:00:00")),
    (routine.update_routine, ({"id": 7, "day": "MON", "starttime": "09:00:00", "estimated": 0.5},)),
    (routine.delete_routine, (7,)),
])
def test_missing_writes(connection, function, args):
    connection.cur.rowcount = 0
    with pytest.raises(NotFoundError):
        function(connection, *args)
    connection.commit.assert_not_called()


def test_plan_range_preserves_inclusive_sql_and_utc_date_conversion(connection):
    plan.get_plans_between(connection, "2026-11-21T00:00:00+09:00", "2026-11-28T00:00:00+09:00")
    sql, values = connection.cur.execute.call_args.args
    assert "TRUNC(startdate) BETWEEN :1 AND :2" in sql
    assert values == (date(2026, 11, 20), date(2026, 11, 27))


def test_routine_range_preserves_strict_and_null_excluding_condition(connection):
    routine.get_routines_between(connection, "2026-11-21T00:00:00Z", "2026-11-28T00:00:00Z")
    sql, values = connection.cur.execute.call_args.args
    assert "WHERE (startdate < :1) AND (:2 < enddate)" in sql
    assert "IS NULL" not in sql
    assert values == (date(2026, 11, 21), date(2026, 11, 28))


def test_routine_day_preserves_between(connection):
    routine.get_routines_by_day(connection, "MON", "2026-11-23T00:00:00Z")
    sql, values = connection.cur.execute.call_args.args
    assert "(:2 BETWEEN startdate AND enddate)" in sql
    assert values == ("MON", date(2026, 11, 23))


def test_insert_preserves_fraction_and_generated_id(connection):
    connection.cur.var.return_value.getvalue.return_value = [42]
    result = task.insert_task(connection, {"estimated": 0.5})
    assert result["id"] == 42
    assert result["estimated"] == 0.5
    assert connection.cur.execute.call_args.args[1][4] == 0.5
    connection.commit.assert_not_called()


def test_plan_move_uses_original_key(connection):
    result = plan.update_plan(connection, 7, "2026-11-21T09:00:00", {"taskid": 7, "startdate": "2026-11-22T10:00:00", "estimated": 0.5})
    values = connection.cur.execute.call_args.args[1]
    assert values["orig_startdate"] == datetime(2026, 11, 21, 9)
    assert values["new_startdate"] == datetime(2026, 11, 22, 10)
    assert result["startdate"] == "2026-11-22T10:00:00"


def test_routine_insert_keeps_null_dates(connection):
    connection.cur.var.return_value.getvalue.return_value = [42]
    result = routine.insert_routine(connection, {"day": "MON", "starttime": "09:00:00", "estimated": 0.5})
    assert result["startdate"] is None and result["enddate"] is None
    assert connection.cur.execute.call_args.args[1][5:7] == (None, None)
