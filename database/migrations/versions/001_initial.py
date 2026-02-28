"""initial schema

Revision ID: 001
Revises:
Create Date: 2024-01-01 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Users
    op.create_table(
        'users',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('email', sa.String(255), unique=True, nullable=False),
        sa.Column('hashed_password', sa.Text(), nullable=False),
        sa.Column('full_name', sa.String(255), nullable=False),
        sa.Column('phone', sa.String(20)),
        sa.Column('role', sa.String(50), nullable=False, server_default='citizen'),
        sa.Column('state', sa.String(100)),
        sa.Column('district', sa.String(100)),
        sa.Column('address', sa.Text()),
        sa.Column('date_of_birth', sa.Date()),
        sa.Column('aadhaar_number', sa.String(12)),
        sa.Column('aadhaar_verified', sa.Boolean(), server_default='false'),
        sa.Column('pan_number', sa.String(10)),
        sa.Column('income_category', sa.String(50)),
        sa.Column('annual_income', sa.Numeric(precision=12, scale=2)),
        sa.Column('caste_category', sa.String(50)),
        sa.Column('is_active', sa.Boolean(), server_default='true'),
        sa.Column('is_verified', sa.Boolean(), server_default='false'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), onupdate=sa.func.now()),
    )

    # Schemes
    op.create_table(
        'schemes',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('scheme_code', sa.String(50), unique=True, nullable=False),
        sa.Column('name', sa.String(500), nullable=False),
        sa.Column('description', sa.Text()),
        sa.Column('ministry', sa.String(255)),
        sa.Column('category', sa.String(100)),
        sa.Column('target_beneficiaries', sa.Text()),
        sa.Column('benefits', sa.Text()),
        sa.Column('eligibility_criteria', postgresql.JSONB()),
        sa.Column('required_documents', postgresql.JSONB()),
        sa.Column('application_process', sa.Text()),
        sa.Column('disbursement_mode', sa.String(100)),
        sa.Column('disbursement_amount', sa.Numeric(precision=12, scale=2)),
        sa.Column('is_active', sa.Boolean(), server_default='true'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Applications
    op.create_table(
        'applications',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('application_number', sa.String(50), unique=True, nullable=False),
        sa.Column('citizen_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('scheme_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('schemes.id'), nullable=False),
        sa.Column('status', sa.String(50), server_default='submitted'),
        sa.Column('assigned_officer_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id')),
        sa.Column('sla_deadline', sa.DateTime(timezone=True)),
        sa.Column('sla_level', sa.String(10)),
        sa.Column('escalation_count', sa.Integer(), server_default='0'),
        sa.Column('approved_amount', sa.Numeric(precision=12, scale=2)),
        sa.Column('rejection_reason', sa.Text()),
        sa.Column('rejection_reason_code', sa.String(100)),
        sa.Column('submitted_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('decided_at', sa.DateTime(timezone=True)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), onupdate=sa.func.now()),
    )

    # Documents
    op.create_table(
        'documents',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('application_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('applications.id'), nullable=False),
        sa.Column('document_type', sa.String(100), nullable=False),
        sa.Column('filename', sa.String(500)),
        sa.Column('s3_key', sa.String(500)),
        sa.Column('ocr_status', sa.String(50), server_default='pending'),
        sa.Column('ocr_result', postgresql.JSONB()),
        sa.Column('is_verified', sa.Boolean(), server_default='false'),
        sa.Column('uploaded_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Application Stages
    op.create_table(
        'application_stages',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('application_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('applications.id'), nullable=False),
        sa.Column('stage_name', sa.String(100), nullable=False),
        sa.Column('status', sa.String(50), nullable=False),
        sa.Column('officer_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id')),
        sa.Column('notes', sa.Text()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Audit Logs (immutable)
    op.create_table(
        'audit_logs',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('application_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('applications.id'), nullable=False),
        sa.Column('actor_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id')),
        sa.Column('actor_role', sa.String(50)),
        sa.Column('action', sa.String(100), nullable=False),
        sa.Column('old_status', sa.String(50)),
        sa.Column('new_status', sa.String(50)),
        sa.Column('reason_code', sa.String(100)),
        sa.Column('metadata', postgresql.JSONB()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Notifications
    op.create_table(
        'notifications',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('application_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('applications.id')),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('channel', sa.String(50), server_default='sms'),
        sa.Column('is_sent', sa.Boolean(), server_default='false'),
        sa.Column('sent_at', sa.DateTime(timezone=True)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # SLA Escalations
    op.create_table(
        'sla_escalations',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('application_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('applications.id'), nullable=False),
        sa.Column('from_level', sa.String(20)),
        sa.Column('to_level', sa.String(20), nullable=False),
        sa.Column('escalated_to_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id')),
        sa.Column('reason', sa.Text()),
        sa.Column('escalated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Indexes
    op.create_index('ix_applications_citizen_id', 'applications', ['citizen_id'])
    op.create_index('ix_applications_status', 'applications', ['status'])
    op.create_index('ix_applications_sla_deadline', 'applications', ['sla_deadline'])
    op.create_index('ix_audit_logs_application_id', 'audit_logs', ['application_id'])
    op.create_index('ix_notifications_user_id', 'notifications', ['user_id'])


def downgrade() -> None:
    op.drop_table('sla_escalations')
    op.drop_table('notifications')
    op.drop_table('audit_logs')
    op.drop_table('application_stages')
    op.drop_table('documents')
    op.drop_table('applications')
    op.drop_table('schemes')
    op.drop_table('users')
