"""Add scheme_metadata field

Revision ID: 003
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers
revision = '003'
down_revision = '002'
branch_labels = None
depends_on = None


def upgrade():
    """Add scheme_metadata JSON column to schemes table"""
    op.add_column('schemes', sa.Column('scheme_metadata', sa.JSON(), nullable=True))
    print("✅ Added scheme_metadata column to schemes table")


def downgrade():
    """Remove scheme_metadata column"""
    op.drop_column('schemes', 'scheme_metadata')
    print("✅ Removed scheme_metadata column from schemes table")
