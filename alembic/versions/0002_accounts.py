"""Accounts, sessions and private task/routine ownership.

Revision ID: 0002
Revises: 0001
"""
from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Lock before checking, so an old API cannot insert unowned data during migration.
    op.execute("LOCK TABLE task, plan, routine IN ACCESS EXCLUSIVE MODE")
    op.execute("""
        DO $$ BEGIN
            IF EXISTS (SELECT 1 FROM task) OR EXISTS (SELECT 1 FROM plan) OR EXISTS (SELECT 1 FROM routine) THEN
                RAISE EXCEPTION 'Account migration requires empty task, plan and routine tables; existing data was preserved';
            END IF;
        END $$;
    """)
    op.create_table("account",
        sa.Column("id", sa.Integer(), sa.Identity(), primary_key=True),
        sa.Column("email", sa.String(254), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(), nullable=False),
    )
    op.create_table("account_session",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("account.id"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_account_session_user_id", "account_session", ["user_id"])
    op.create_index("ix_account_session_expires_at", "account_session", ["expires_at"])
    op.create_table("auth_attempt",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("count", sa.Integer(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_auth_attempt_expires_at", "auth_attempt", ["expires_at"])
    for table in ("task", "routine"):
        op.add_column(table, sa.Column("user_id", sa.Integer(), nullable=False))
        op.create_foreign_key(f"fk_{table}_user_id", table, "account", ["user_id"], ["id"])
        op.create_index(f"ix_{table}_user_id", table, ["user_id"])


def downgrade() -> None:
    for table in ("routine", "task"):
        op.drop_index(f"ix_{table}_user_id", table)
        op.drop_constraint(f"fk_{table}_user_id", table, type_="foreignkey")
        op.drop_column(table, "user_id")
    op.drop_table("auth_attempt")
    op.drop_table("account_session")
    op.drop_table("account")
