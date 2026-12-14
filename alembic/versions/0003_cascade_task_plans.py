"""Delete plans when their task is deleted.

Revision ID: 0003
Revises: 0002
"""
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("plan_taskid_fkey", "plan", type_="foreignkey")
    op.create_foreign_key("plan_taskid_fkey", "plan", "task", ["taskid"], ["taskid"], ondelete="CASCADE")


def downgrade() -> None:
    op.drop_constraint("plan_taskid_fkey", "plan", type_="foreignkey")
    op.create_foreign_key("plan_taskid_fkey", "plan", "task", ["taskid"], ["taskid"])
