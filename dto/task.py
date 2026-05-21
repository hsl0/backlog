from dataclasses import dataclass
from datetime import datetime
from typing import Protocol


@dataclass
class RawTask:
    estimated: int
    id: int | None = None
    name: str | None = None
    supertaskid: int | None = None
    deadline: str | None = None
    done: int = 0


@dataclass
class Task(RawTask):
    estimated: int
    id: int | None = None
    name: str | None = None
    supertaskid: int | None = None
    supertaskname: str | None = None
    deadline: str | None = None
    planned: int = 0
    done: int = 0
