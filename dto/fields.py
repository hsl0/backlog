from datetime import date, datetime, time
from typing import Annotated

from pydantic import AfterValidator, Field


def validate_datetime(value: str) -> str:
    datetime.fromisoformat(value.replace("Z", "+00:00"))
    return value


def validate_date(value: str) -> str:
    date.fromisoformat(value)
    return value


def validate_time(value: str) -> str:
    time.fromisoformat(value)
    return value


DateTimeString = Annotated[str, AfterValidator(validate_datetime)]
DateString = Annotated[str, AfterValidator(validate_date)]
TimeString = Annotated[str, AfterValidator(validate_time)]
Hours = Annotated[float, Field(ge=0, allow_inf_nan=False)]
