from dataclasses import dataclass


@dataclass
class RawPlan:
    taskid: int
    startdate: str
    estimated: int
    done: int | None = None


@dataclass
class Plan(RawPlan):
    taskid: int
    startdate: str
    estimated: int
    taskname: str | None = None
    done: int | None = None
