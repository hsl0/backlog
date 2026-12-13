from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import Date, ForeignKey, Identity, Interval, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from model.base import Base


class WeekdaysTable(Base):
    __tablename__ = "weekdays"

    weekday: Mapped[str] = mapped_column(String(3), primary_key=True)


class RoutineTable(Base):
    __tablename__ = "routine"

    routineid: Mapped[int] = mapped_column(Identity(), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("account.id", name="fk_routine_user_id"), index=True)
    routinename: Mapped[str | None] = mapped_column(String)
    day: Mapped[str] = mapped_column(ForeignKey("weekdays.weekday"))
    # Offset from 00:00 UTC of the anchor date (may be negative or >= 24h), not a wall-clock time.
    starttime: Mapped[timedelta] = mapped_column(Interval)
    estimated: Mapped[Decimal] = mapped_column(Numeric)
    startdate: Mapped[date | None] = mapped_column(Date)
    enddate: Mapped[date | None] = mapped_column(Date)
