"""initial schema

Revision ID: 0001
Revises: 
Create Date: 2026-11-30 20:50:03.394629

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0001'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "task",
        sa.Column("taskid", sa.Integer(), sa.Identity(), primary_key=True),
        sa.Column("taskname", sa.String()),
        sa.Column("supertask", sa.Integer(), sa.ForeignKey("task.taskid")),
        sa.Column("deadline", sa.DateTime(timezone=True)),
        sa.Column("estimated", sa.Numeric(), nullable=False),
    )
    op.create_table(
        "plan",
        sa.Column("taskid", sa.Integer(), sa.ForeignKey("task.taskid"), primary_key=True),
        sa.Column("startdate", sa.DateTime(timezone=True), primary_key=True),
        sa.Column("estimated", sa.Numeric(), nullable=False),
        sa.Column("done", sa.Numeric()),
    )
    weekdays = op.create_table(
        "weekdays",
        sa.Column("weekday", sa.String(3), primary_key=True),
    )
    op.bulk_insert(weekdays, [{"weekday": d} for d in ("MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN")])
    op.create_table(
        "routine",
        sa.Column("routineid", sa.Integer(), sa.Identity(), primary_key=True),
        sa.Column("routinename", sa.String()),
        sa.Column("day", sa.String(3), sa.ForeignKey("weekdays.weekday"), nullable=False),
        # Offset from 00:00 UTC of the anchor date, not a wall-clock time.
        sa.Column("starttime", sa.Interval(), nullable=False),
        sa.Column("estimated", sa.Numeric(), nullable=False),
        sa.Column("startdate", sa.Date()),
        sa.Column("enddate", sa.Date()),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table("routine")
    op.drop_table("weekdays")
    op.drop_table("plan")
    op.drop_table("task")
