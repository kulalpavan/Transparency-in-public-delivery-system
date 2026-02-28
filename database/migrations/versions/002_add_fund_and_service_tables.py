"""add fund transparency and service failure tables

Revision ID: 002
Revises: 001
Create Date: 2025-01-15 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '002'
down_revision = '001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Fund Allocations
    op.create_table(
        'fund_allocations',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('scheme_id', sa.String(36), sa.ForeignKey('schemes.id'), nullable=False),
        sa.Column('fiscal_year', sa.String(10), nullable=False),
        sa.Column('state', sa.String(100), nullable=False),
        sa.Column('district', sa.String(100)),
        sa.Column('block', sa.String(100)),
        sa.Column('panchayat', sa.String(100)),
        sa.Column('ward', sa.String(100)),
        sa.Column('allocated_amount', sa.Numeric(precision=15, scale=2), nullable=False),
        sa.Column('utilized_amount', sa.Numeric(precision=15, scale=2), server_default='0', nullable=False),
        sa.Column('pending_amount', sa.Numeric(precision=15, scale=2), server_default='0', nullable=False),
        sa.Column('utilization_percentage', sa.Float(), server_default='0', nullable=False),
        sa.Column('beneficiaries_planned', sa.Integer(), server_default='0'),
        sa.Column('beneficiaries_served', sa.Integer(), server_default='0'),
        sa.Column('allocation_date', sa.DateTime(timezone=True)),
        sa.Column('is_public', sa.Boolean(), server_default='true', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), onupdate=sa.func.now()),
    )

    # Fund Utilizations
    op.create_table(
        'fund_utilizations',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('allocation_id', sa.String(36), sa.ForeignKey('fund_allocations.id'), nullable=False),
        sa.Column('application_id', sa.String(36), sa.ForeignKey('applications.id')),
        sa.Column('amount', sa.Numeric(precision=15, scale=2), nullable=False),
        sa.Column('purpose', sa.Text(), nullable=False),
        sa.Column('beneficiary_name', sa.String(255)),
        sa.Column('beneficiary_id', sa.String(36)),
        sa.Column('transaction_id', sa.String(100)),
        sa.Column('transaction_date', sa.DateTime(timezone=True)),
        sa.Column('payment_mode', sa.String(50)),
        sa.Column('verified_by', sa.String(36), sa.ForeignKey('users.id')),
        sa.Column('verification_status', sa.String(50), server_default='pending'),
        sa.Column('remarks', sa.Text()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Service Failures
    op.create_table(
        'service_failures',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('citizen_id', sa.String(36), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('application_id', sa.String(36), sa.ForeignKey('applications.id')),
        sa.Column('scheme_id', sa.String(36), sa.ForeignKey('schemes.id')),
        sa.Column('failure_type', sa.String(100), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('location', sa.String(255)),
        sa.Column('state', sa.String(100)),
        sa.Column('district', sa.String(100)),
        sa.Column('evidence_url', sa.Text()),
        sa.Column('cryptographic_hash', sa.String(64), nullable=False),
        sa.Column('upvote_count', sa.Integer(), server_default='0', nullable=False),
        sa.Column('status', sa.String(50), server_default='reported', nullable=False),
        sa.Column('is_public', sa.Boolean(), server_default='true', nullable=False),
        sa.Column('assigned_to', sa.String(36), sa.ForeignKey('users.id')),
        sa.Column('resolved_at', sa.DateTime(timezone=True)),
        sa.Column('resolution_notes', sa.Text()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), onupdate=sa.func.now()),
    )

    # Service Failure Upvotes
    op.create_table(
        'service_failure_upvotes',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('failure_id', sa.String(36), sa.ForeignKey('service_failures.id'), nullable=False),
        sa.Column('citizen_id', sa.String(36), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint('failure_id', 'citizen_id', name='unique_failure_upvote'),
    )

    # Indexes for better query performance
    op.create_index('ix_fund_allocations_state_district', 'fund_allocations', ['state', 'district'])
    op.create_index('ix_fund_allocations_fiscal_year', 'fund_allocations', ['fiscal_year'])
    op.create_index('ix_fund_allocations_scheme_id', 'fund_allocations', ['scheme_id'])
    op.create_index('ix_fund_utilizations_allocation_id', 'fund_utilizations', ['allocation_id'])
    op.create_index('ix_service_failures_citizen_id', 'service_failures', ['citizen_id'])
    op.create_index('ix_service_failures_status', 'service_failures', ['status'])
    op.create_index('ix_service_failures_state_district', 'service_failures', ['state', 'district'])
    op.create_index('ix_service_failures_created_at', 'service_failures', ['created_at'])
    op.create_index('ix_service_failure_upvotes_failure_id', 'service_failure_upvotes', ['failure_id'])


def downgrade() -> None:
    op.drop_table('service_failure_upvotes')
    op.drop_table('service_failures')
    op.drop_table('fund_utilizations')
    op.drop_table('fund_allocations')
