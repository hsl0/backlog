from pydantic import BaseModel

from dto.fields import DateTimeString, Hours


class RawPlan(BaseModel):
    taskid: int
    startdate: DateTimeString
    estimated: Hours
    done: Hours | None = None


class Plan(RawPlan):
    taskname: str | None = None
