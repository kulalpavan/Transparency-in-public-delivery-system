from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, Text, JSON, Enum, ForeignKey, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from .database import Base
import enum
import uuid


def gen_uuid():
    return str(uuid.uuid4())


class UserRole(str, enum.Enum):
    CITIZEN = "citizen"
    OFFICER = "officer"
    SUPERVISOR = "supervisor"
    DISTRICT_OFFICER = "district_officer"
    SECRETARY = "secretary"
    ADMIN = "admin"


class ApplicationStatus(str, enum.Enum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    PENDING_DOCS = "pending_docs"
    APPROVED = "approved"
    REJECTED = "rejected"
    ESCALATED = "escalated"
    DISBURSED = "disbursed"


class SLALevel(str, enum.Enum):
    L1_OFFICER = "L1_officer"
    L2_SUPERVISOR = "L2_supervisor"
    L3_DISTRICT = "L3_district"
    L4_SECRETARY = "L4_secretary"


# ─── Users ───────────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=gen_uuid)
    email = Column(String, unique=True, nullable=False, index=True)
    phone = Column(String, unique=True, nullable=True, index=True)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    role = Column(Enum(UserRole), default=UserRole.CITIZEN, nullable=False)
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)

    # Citizen-specific
    aadhaar_number = Column(String, nullable=True)
    aadhaar_verified = Column(Boolean, default=False)
    digilocker_linked = Column(Boolean, default=False)
    pan_number = Column(String, nullable=True)
    date_of_birth = Column(String, nullable=True)
    gender = Column(String, nullable=True)
    state = Column(String, nullable=True)
    district = Column(String, nullable=True)
    annual_income = Column(Float, nullable=True)
    caste_category = Column(String, nullable=True)  # GEN/OBC/SC/ST

    # Officer-specific
    department = Column(String, nullable=True)
    designation = Column(String, nullable=True)
    jurisdiction_state = Column(String, nullable=True)
    jurisdiction_district = Column(String, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    applications = relationship("Application", back_populates="citizen", foreign_keys="Application.citizen_id")
    assigned_applications = relationship("Application", back_populates="assigned_officer", foreign_keys="Application.assigned_officer_id")
    audit_logs = relationship("AuditLog", back_populates="actor")
    notifications = relationship("Notification", back_populates="user")


# ─── Schemes ─────────────────────────────────────────────────────────────────

class Scheme(Base):
    __tablename__ = "schemes"

    id = Column(String, primary_key=True, default=gen_uuid)
    scheme_code = Column(String, unique=True, nullable=False, index=True)
    name = Column(String, nullable=False)
    name_hindi = Column(String, nullable=True)
    ministry = Column(String, nullable=False)
    department = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    benefits = Column(Text, nullable=True)
    benefit_amount = Column(Float, nullable=True)
    disbursement_method = Column(String, nullable=True)  # DBT/In-kind/Service

    # Eligibility criteria
    min_age = Column(Integer, nullable=True)
    max_age = Column(Integer, nullable=True)
    gender_eligibility = Column(String, nullable=True)  # All/Male/Female
    states_applicable = Column(JSON, nullable=True)  # List of states or ["ALL"]
    income_limit = Column(Float, nullable=True)
    caste_eligibility = Column(JSON, nullable=True)  # ["SC","ST","OBC","GEN"]
    other_criteria = Column(JSON, nullable=True)

    # Documents required
    required_documents = Column(JSON, nullable=True)
    
    # Dynamic scheme-specific metadata (for custom form fields)
    scheme_metadata = Column(JSON, nullable=True)

    # Metadata
    is_central = Column(Boolean, default=True)
    is_active = Column(Boolean, default=True)
    source_url = Column(String, nullable=True)
    last_synced_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        Index("idx_scheme_ministry", "ministry"),
        Index("idx_scheme_active", "is_active"),
    )

    applications = relationship("Application", back_populates="scheme")


# ─── Applications ─────────────────────────────────────────────────────────────

class Application(Base):
    __tablename__ = "applications"

    id = Column(String, primary_key=True, default=gen_uuid)
    application_number = Column(String, unique=True, nullable=False, index=True)

    citizen_id = Column(String, ForeignKey("users.id"), nullable=False)
    scheme_id = Column(String, ForeignKey("schemes.id"), nullable=False)
    assigned_officer_id = Column(String, ForeignKey("users.id"), nullable=True)

    status = Column(Enum(ApplicationStatus), default=ApplicationStatus.DRAFT)
    current_desk = Column(String, nullable=True)
    current_stage = Column(String, nullable=True)

    # Form data
    form_data = Column(JSON, nullable=True)
    citizen_declaration = Column(Boolean, default=False)
    e_signed = Column(Boolean, default=False)

    # Decision
    decision_code = Column(String, nullable=True)
    rejection_reason = Column(Text, nullable=True)
    approved_amount = Column(Float, nullable=True)

    # DBT
    bank_account = Column(String, nullable=True)
    ifsc_code = Column(String, nullable=True)
    disbursed_at = Column(DateTime(timezone=True), nullable=True)
    transaction_id = Column(String, nullable=True)

    # SLA
    sla_deadline = Column(DateTime(timezone=True), nullable=True)
    sla_breached = Column(Boolean, default=False)
    sla_level = Column(Enum(SLALevel), nullable=True)
    escalation_count = Column(Integer, default=0)

    submitted_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    __table_args__ = (
        Index("idx_app_citizen", "citizen_id"),
        Index("idx_app_status", "status"),
        Index("idx_app_officer", "assigned_officer_id"),
    )

    citizen = relationship("User", back_populates="applications", foreign_keys=[citizen_id])
    assigned_officer = relationship("User", back_populates="assigned_applications", foreign_keys=[assigned_officer_id])
    scheme = relationship("Scheme", back_populates="applications")
    documents = relationship("Document", back_populates="application")
    stage_history = relationship("ApplicationStage", back_populates="application")
    audit_logs = relationship("AuditLog", back_populates="application")
    notifications_sent = relationship("Notification", back_populates="application")


# ─── Documents ───────────────────────────────────────────────────────────────

class Document(Base):
    __tablename__ = "documents"

    id = Column(String, primary_key=True, default=gen_uuid)
    application_id = Column(String, ForeignKey("applications.id"), nullable=False)
    citizen_id = Column(String, ForeignKey("users.id"), nullable=False)

    document_type = Column(String, nullable=False)  # aadhaar/income_cert/caste_cert/etc
    file_name = Column(String, nullable=False)
    s3_key = Column(String, nullable=True)
    file_size = Column(Integer, nullable=True)
    mime_type = Column(String, nullable=True)

    # OCR Verification
    ocr_status = Column(String, default="pending")  # pending/processing/verified/failed
    ocr_extracted_data = Column(JSON, nullable=True)
    ocr_confidence_score = Column(Float, nullable=True)
    ocr_verified_at = Column(DateTime(timezone=True), nullable=True)
    ocr_failure_reason = Column(Text, nullable=True)

    # Cross-validation with Aadhaar/PAN/DB
    cross_validated = Column(Boolean, default=False)
    cross_validation_result = Column(JSON, nullable=True)

    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())

    application = relationship("Application", back_populates="documents")


# ─── Application Stage History ───────────────────────────────────────────────

class ApplicationStage(Base):
    __tablename__ = "application_stages"

    id = Column(String, primary_key=True, default=gen_uuid)
    application_id = Column(String, ForeignKey("applications.id"), nullable=False)
    stage_number = Column(Integer, nullable=False)
    stage_name = Column(String, nullable=False)
    status = Column(String, nullable=False)  # pending/active/completed
    desk = Column(String, nullable=True)
    officer_id = Column(String, nullable=True)
    notes = Column(Text, nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    application = relationship("Application", back_populates="stage_history")


# ─── Immutable Audit Log ─────────────────────────────────────────────────────

class AuditLog(Base):
    """Immutable — never update or delete rows from this table."""
    __tablename__ = "audit_logs"

    id = Column(String, primary_key=True, default=gen_uuid)
    application_id = Column(String, ForeignKey("applications.id"), nullable=True)
    actor_id = Column(String, ForeignKey("users.id"), nullable=True)
    actor_role = Column(String, nullable=True)

    action = Column(String, nullable=False)   # submitted/reviewed/approved/rejected/escalated/etc
    old_status = Column(String, nullable=True)
    new_status = Column(String, nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String, nullable=True)
    user_agent = Column(String, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        Index("idx_audit_app", "application_id"),
        Index("idx_audit_actor", "actor_id"),
        Index("idx_audit_action", "action"),
    )

    application = relationship("Application", back_populates="audit_logs")
    actor = relationship("User", back_populates="audit_logs")


# ─── Notifications ───────────────────────────────────────────────────────────

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    application_id = Column(String, ForeignKey("applications.id"), nullable=True)

    channel = Column(String, nullable=False)  # sms/whatsapp/email/in_app
    message = Column(Text, nullable=False)
    status = Column(String, default="pending")  # pending/sent/failed
    sent_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="notifications")
    application = relationship("Application", back_populates="notifications_sent")


# ─── SLA Escalation Log ──────────────────────────────────────────────────────

class SLAEscalation(Base):
    __tablename__ = "sla_escalations"

    id = Column(String, primary_key=True, default=gen_uuid)
    application_id = Column(String, ForeignKey("applications.id"), nullable=False)
    from_level = Column(String, nullable=False)
    to_level = Column(String, nullable=False)
    reason = Column(Text, nullable=True)
    escalated_at = Column(DateTime(timezone=True), server_default=func.now())
    resolved_at = Column(DateTime(timezone=True), nullable=True)


# ─── Fund Allocation & Transparency ──────────────────────────────────────────

class FundAllocation(Base):
    """Track fund allocation at ward/panchayat/district level for full transparency."""
    __tablename__ = "fund_allocations"

    id = Column(String, primary_key=True, default=gen_uuid)
    scheme_id = Column(String, ForeignKey("schemes.id"), nullable=False)
    
    # Geographic granularity
    state = Column(String, nullable=False, index=True)
    district = Column(String, nullable=False, index=True)
    block = Column(String, nullable=True, index=True)
    panchayat = Column(String, nullable=True, index=True)
    ward = Column(String, nullable=True, index=True)
    
    # Fund details
    fiscal_year = Column(String, nullable=False)  # e.g., "2025-26"
    allocated_amount = Column(Float, nullable=False)
    utilized_amount = Column(Float, default=0.0)
    pending_amount = Column(Float, default=0.0)
    
    # Disbursement tracking
    total_beneficiaries_planned = Column(Integer, default=0)
    total_beneficiaries_served = Column(Integer, default=0)
    
    # Timestamps
    allocation_date = Column(DateTime(timezone=True), nullable=False)
    last_updated = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    # Audit trail
    allocated_by = Column(String, nullable=True)  # Officer ID who made allocation
    remarks = Column(Text, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        Index("idx_fund_location", "state", "district", "panchayat", "ward"),
        Index("idx_fund_scheme_year", "scheme_id", "fiscal_year"),
    )

    scheme = relationship("Scheme", backref="fund_allocations")


class FundUtilization(Base):
    """Immutable log of every fund disbursement — ensures transparency & prevents manipulation."""
    __tablename__ = "fund_utilizations"

    id = Column(String, primary_key=True, default=gen_uuid)
    fund_allocation_id = Column(String, ForeignKey("fund_allocations.id"), nullable=False)
    application_id = Column(String, ForeignKey("applications.id"), nullable=False)
    
    # Transaction details
    amount_disbursed = Column(Float, nullable=False)
    transaction_id = Column(String, nullable=True, unique=True)  # NPCI/Bank transaction ID
    utr_number = Column(String, nullable=True)  # Unique Transaction Reference
    
    # Beneficiary
    beneficiary_id = Column(String, ForeignKey("users.id"), nullable=False)
    beneficiary_account = Column(String, nullable=True)
    
    # Timestamps (immutable once recorded)
    disbursed_at = Column(DateTime(timezone=True), nullable=False)
    recorded_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Verification
    verified_by = Column(String, nullable=True)  # Officer ID
    verification_method = Column(String, nullable=True)  # "auto" / "manual" / "dbt"
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        Index("idx_util_allocation", "fund_allocation_id"),
        Index("idx_util_beneficiary", "beneficiary_id"),
        Index("idx_util_transaction", "transaction_id"),
    )

    fund_allocation = relationship("FundAllocation", backref="utilizations")
    application = relationship("Application", backref="fund_utilization")
    beneficiary = relationship("User", foreign_keys=[beneficiary_id])


# ─── Service Failure Reporting ───────────────────────────────────────────────

class ServiceFailureStatus(str, enum.Enum):
    REPORTED = "reported"
    ACKNOWLEDGED = "acknowledged"
    UNDER_INVESTIGATION = "under_investigation"
    RESOLVED = "resolved"
    CLOSED = "closed"


class ServiceFailure(Base):
    """Citizens can report service delivery failures with verifiable timestamps."""
    __tablename__ = "service_failures"

    id = Column(String, primary_key=True, default=gen_uuid)
    
    # Reporter
    reported_by = Column(String, ForeignKey("users.id"), nullable=False)
    
    # Failure details
    scheme_id = Column(String, ForeignKey("schemes.id"), nullable=True)
    application_id = Column(String, ForeignKey("applications.id"), nullable=True)
    
    failure_type = Column(String, nullable=False)  # "delay" / "denial" / "corruption" / "poor_quality" / "no_response"
    description = Column(Text, nullable=False)
    
    # Location
    state = Column(String, nullable=False)
    district = Column(String, nullable=False)
    block = Column(String, nullable=True)
    panchayat = Column(String, nullable=True)
    ward = Column(String, nullable=True)
    office_location = Column(String, nullable=True)
    
    # Supporting evidence
    evidence_urls = Column(JSON, nullable=True)  # Photos, documents, recordings
    witness_details = Column(Text, nullable=True)
    
    # Status tracking
    status = Column(Enum(ServiceFailureStatus), default=ServiceFailureStatus.REPORTED)
    priority = Column(String, default="medium")  # low/medium/high/critical
    
    # Assignment
    assigned_to = Column(String, ForeignKey("users.id"), nullable=True)
    assigned_at = Column(DateTime(timezone=True), nullable=True)
    
    # Resolution
    resolution_notes = Column(Text, nullable=True)
    resolved_by = Column(String, ForeignKey("users.id"), nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    
    # Verifiable timestamp (blockchain-ready)
    reported_timestamp = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    timestamp_hash = Column(String, nullable=True)  # SHA-256 hash for verification
    
    # Public visibility
    is_public = Column(Boolean, default=True)  # Allow public to see failures
    upvotes = Column(Integer, default=0)  # Community can upvote similar issues
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    __table_args__ = (
        Index("idx_failure_location", "state", "district", "panchayat"),
        Index("idx_failure_status", "status"),
        Index("idx_failure_type", "failure_type"),
    )

    reporter = relationship("User", foreign_keys=[reported_by], backref="reported_failures")
    assigned_officer = relationship("User", foreign_keys=[assigned_to], backref="assigned_failures")
    resolver = relationship("User", foreign_keys=[resolved_by], backref="resolved_failures")
    scheme = relationship("Scheme", backref="service_failures")
    application = relationship("Application", backref="service_failures")
