from enum import StrEnum, auto, unique
from typing import cast


@unique
class UppercaseStrEnum(StrEnum):
    @staticmethod
    def _generate_next_value_(name, start, count, last_values):
        return name


class Day(UppercaseStrEnum):
    MON = cast(str, auto())
    TUE = cast(str, auto())
    WED = cast(str, auto())
    THU = cast(str, auto())
    FRI = cast(str, auto())
    SAT = cast(str, auto())
    SUN = cast(str, auto())
