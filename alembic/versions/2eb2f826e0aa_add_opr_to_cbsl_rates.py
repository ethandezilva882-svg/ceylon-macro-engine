"""add opr to cbsl_rates

Revision ID: 2eb2f826e0aa
Revises: 67d136e49ef1
Create Date: 2026-11-29 22:03:56.185206

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '2eb2f826e0aa'
down_revision: Union[str, Sequence[str], None] = '67d136e49ef1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("cbsl_rates", sa.Column("opr", sa.Numeric(5, 2), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("cbsl_rates", "opr")
