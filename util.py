import dataclasses
from dataclasses import asdict
from typing import ParamSpec, Callable, Type, TypeVar
from datetime import datetime, date, timezone

T = TypeVar("T")


def from_dict(cls: Type[T], data: dict) -> T:
    fields = {f.name for f in dataclasses.fields(cls)}
    return cls(**{k: v for k, v in data.items() if k in fields})
import functools

P = ParamSpec("P")


def parse_tz(tz_str: str | date | datetime) -> date:
    if isinstance(tz_str, datetime):
        return tz_str.astimezone(timezone.utc).date()
    if isinstance(tz_str, date):
        return tz_str
    dt = datetime.fromisoformat(tz_str.replace("Z", "+00:00"))
    return dt.astimezone(timezone.utc).date()
