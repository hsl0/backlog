from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Numeric
from sqlalchemy.orm import Mapped, mapped_column

from model.base import Base


class PlanTable(Base):
    __tablename__ = "plan"

    taskid: Mapped[int] = mapped_column(ForeignKey("task.taskid", name="plan_taskid_fkey", ondelete="CASCADE"), primary_key=True)
    startdate: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True)
    estimated: Mapped[Decimal] = mapped_column(Numeric)
    done: Mapped[Decimal | None] = mapped_column(Numeric)
