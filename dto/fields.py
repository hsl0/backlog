from datetime import date, datetime, timedelta
from typing import Annotated

from pydantic import AfterValidator, Field


def to_utc_iso(value: datetime) -> str:
    """The one wire format for instants: UTC, whole seconds, `Z` suffix."""
    return value.isoformat().replace("+00:00", "Z")


def validate_datetime(value: str) -> str:
    # Sub-seconds are assumed to be zero; external input is the only place that can break that.
    parsed = datetime.fromisoformat(value).replace(microsecond=0)
    if parsed.utcoffset() != timedelta(0):
        raise ValueError("UTC 시각이어야 합니다 (예: 2026-11-21T00:00:00Z).")
    return to_utc_iso(parsed)


def validate_date(value: str) -> str:
    date.fromisoformat(value)
    return value


DateTimeString = Annotated[str, AfterValidator(validate_datetime)]
DateString = Annotated[str, AfterValidator(validate_date)]
Hours = Annotated[float, Field(ge=0, allow_inf_nan=False)]
# Routine start: seconds from 00:00 UTC of the anchor date. Any local time minus any UTC offset falls in [-14h, 36h).
StartOffset = Annotated[int, Field(ge=-14 * 3600, lt=36 * 3600)]
