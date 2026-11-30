from pydantic import BaseModel

from dto.day import Day
from dto.fields import DateString, Hours, TimeString


class Routine(BaseModel):
    day: Day
    starttime: TimeString
    estimated: Hours
    id: int | None = None
    name: str | None = None
    startdate: DateString | None = None
    enddate: DateString | None = None
