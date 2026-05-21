from dataclasses import dataclass
from dto.day import Day


@dataclass
class Routine:
    day: Day
    starttime: str
    estimated: int
    id: int | None = None
    name: str | None = None
    startdate: str | None = None
    enddate: str | None = None
