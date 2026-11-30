from pydantic import BaseModel

from dto.fields import DateTimeString, Hours


class RawTask(BaseModel):
    estimated: Hours
    id: int | None = None
    name: str | None = None
    supertaskid: int | None = None
    deadline: DateTimeString | None = None
    done: Hours = 0


class Task(RawTask):
    supertaskname: str | None = None
    planned: Hours = 0
