from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Identity, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from model.base import Base


class TaskTable(Base):
    __tablename__ = "task"

    taskid: Mapped[int] = mapped_column(Identity(), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("account.id", name="fk_task_user_id"), index=True)
    taskname: Mapped[str | None] = mapped_column(String)
    supertask: Mapped[int | None] = mapped_column(ForeignKey("task.taskid"))
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    estimated: Mapped[Decimal] = mapped_column(Numeric)
