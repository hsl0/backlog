from fastapi import APIRouter, HTTPException, Response

from conn import DB
from dto.fields import DateTimeString
from dto.plan import Plan, RawPlan
from service import plan

router = APIRouter(prefix="/plans", tags=["plans"])


@router.get("")
def get_plans(
    connection: DB,
    start: DateTimeString | None = None,
    end: DateTimeString | None = None,
    date: DateTimeString | None = None,
) -> list[Plan]:
    if (start is None) != (end is None) or (
        date is not None and start is not None
    ):
        raise HTTPException(422, "start와 end 또는 date 중 하나만 지정하세요.")
    if date is not None:
        return plan.get_plans_by_date(connection, date)
    if start is not None:
        return plan.get_plans_between(connection, start, end)
    return plan.get_all_plans(connection)


@router.post("", status_code=201)
def create_plan(data: RawPlan, connection: DB) -> RawPlan:
    return plan.insert_plan(connection, data.model_dump(mode="json"))


@router.put("/{taskid}/{startdate}")
def update_plan(taskid: int, startdate: DateTimeString, data: RawPlan, connection: DB) -> RawPlan:
    if taskid != data.taskid:
        raise HTTPException(400, "taskid는 변경할 수 없습니다.")
    return plan.update_plan(connection, taskid, startdate, data.model_dump(mode="json"))


@router.delete("/{taskid}/{startdate}", status_code=204)
def delete_plan(taskid: int, startdate: DateTimeString, connection: DB):
    plan.delete_plan(connection, taskid, startdate)
    return Response(status_code=204)
