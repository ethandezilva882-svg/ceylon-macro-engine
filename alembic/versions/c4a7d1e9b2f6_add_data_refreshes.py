"""add data_refreshes

Revision ID: c4a7d1e9b2f6
Revises: 2eb2f826e0aa
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'c4a7d1e9b2f6'
down_revision: Union[str, Sequence[str], None] = '2eb2f826e0aa'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "data_refreshes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("files_downloaded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("data_refreshes")
