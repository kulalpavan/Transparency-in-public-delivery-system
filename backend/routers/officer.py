from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, func, and_
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta, timezone
import uuid

from ..database import get_db
from ..models import User, UserRole, Application, ApplicationStatus, ApplicationStage, AuditLog, Notification, SLAEscalation
from .auth import get_current_user, require_role
from ..config import settings

router = APIRouter()
OFFICER_ROLES = require_role(UserRole.OFFICER, UserRole.SUPERVISOR, UserRole.DISTRICT_OFFICER, UserRole.SECRETARY, UserRole.ADMIN)


class DecisionRequest(BaseModel):
    decision: str  # "approved" | "rejected" | "pending_docs"
    reason_code: Optional[str] = None
    notes: Optional[str] = None
    approved_amount: Optional[float] = None


@router.get("/queue")
async def get_desk_queue(
    current_user: User = Depends(OFFICER_ROLES),
    db: AsyncSession = Depends(get_db)
):
    """Get all applications assigned to this officer's desk."""
    result = await db.execute(
        select(Application).where(
            Application.assigned_officer_id == current_user.id,
            Application.status.in_([
                ApplicationStatus.SUBMITTED,
                ApplicationStatus.UNDER_REVIEW,
                ApplicationStatus.PENDING_DOCS,
                ApplicationStatus.ESCALATED,
            ])
        ).order_by(Application.sla_deadline.asc())
    )
    apps = result.scalars().all()
    return [
        {
            "id": a.id,
            "application_number": a.application_number,
            "citizen_id": a.citizen_id,
            "scheme_id": a.scheme_id,
            "status": a.status,
            "current_stage": a.current_stage,
            "sla_deadline": a.sla_deadline,
            "sla_breached": a.sla_breached,
            "escalation_count": a.escalation_count,
            "submitted_at": a.submitted_at,
        }
        for a in apps
    ]


@router.get("/queue/unassigned")
async def get_unassigned_queue(
    current_user: User = Depends(OFFICER_ROLES),
    db: AsyncSession = Depends(get_db)
):
    """Get unassigned applications auto-routed to this department."""
    result = await db.execute(
        select(Application).where(
            Application.assigned_officer_id == None,
            Application.status == ApplicationStatus.SUBMITTED,
        ).order_by(Application.submitted_at.asc())
    )
    apps = result.scalars().all()
    return [
        {
            "id": a.id,
            "application_number": a.application_number,
            "citizen_id": a.citizen_id,
            "scheme_id": a.scheme_id,
            "status": a.status,
            "current_stage": a.current_stage,
            "sla_deadline": a.sla_deadline,
            "sla_breached": a.sla_breached,
            "escalation_count": a.escalation_count,
            "submitted_at": a.submitted_at,
        }
        for a in apps
    ]


@router.post("/applications/{app_id}/claim")
async def claim_application(
    app_id: str,
    current_user: User = Depends(OFFICER_ROLES),
    db: AsyncSession = Depends(get_db)
):
    """Officer claims an unassigned application."""
    result = await db.execute(select(Application).where(Application.id == app_id))
    app = result.scalar_one_or_none()
    if not app:
        raise HTTPException(404, "Application not found")
    if app.assigned_officer_id:
        raise HTTPException(400, "Application already assigned")

    app.assigned_officer_id = current_user.id
    app.status = ApplicationStatus.UNDER_REVIEW
    app.current_stage = "Under Review"
    app.current_desk = current_user.department or "Officer Review"

    log = AuditLog(
        id=str(uuid.uuid4()),
        application_id=app.id,
        actor_id=current_user.id,
        actor_role=current_user.role.value,
        action="claimed",
        old_status="submitted",
        new_status="under_review",
    )
    db.add(log)
    await db.commit()
    return {"message": "Application claimed", "application_id": app_id}


@router.get("/applications/{app_id}")
async def get_application_detail(
    app_id: str,
    current_user: User = Depends(OFFICER_ROLES),
    db: AsyncSession = Depends(get_db)
):
    """Get full application detail for officer review — pre-verified packet."""
    result = await db.execute(select(Application).where(Application.id == app_id))
    app = result.scalar_one_or_none()
    if not app:
        raise HTTPException(404, "Application not found")

    return {
        "id": app.id,
        "application_number": app.application_number,
        "citizen_id": app.citizen_id,
        "scheme_id": app.scheme_id,
        "status": app.status,
        "form_data": app.form_data,
        "current_stage": app.current_stage,
        "current_desk": app.current_desk,
        "sla_deadline": app.sla_deadline,
        "sla_breached": app.sla_breached,
        "bank_account": app.bank_account,
        "citizen_declaration": app.citizen_declaration,
        "e_signed": app.e_signed,
    }


@router.post("/applications/{app_id}/decide")
async def decide_application(
    app_id: str,
    payload: DecisionRequest,
    current_user: User = Depends(OFFICER_ROLES),
    db: AsyncSession = Depends(get_db)
):
    """Approve / Reject / Request more documents — with mandatory reason code."""
    result = await db.execute(select(Application).where(Application.id == app_id))
    app = result.scalar_one_or_none()
    if not app:
        raise HTTPException(404, "Application not found")

    old_status = app.status.value

    if payload.decision == "approved":
        app.status = ApplicationStatus.APPROVED
        app.current_stage = "Approved — Pending Disbursement"
        app.approved_amount = payload.approved_amount
    elif payload.decision == "rejected":
        if not payload.reason_code:
            raise HTTPException(400, "Reason code required for rejection")
        app.status = ApplicationStatus.REJECTED
        app.current_stage = "Rejected"
        app.rejection_reason = payload.notes
        app.decision_code = payload.reason_code
    elif payload.decision == "pending_docs":
        app.status = ApplicationStatus.PENDING_DOCS
        app.current_stage = "Additional Documents Required"
    else:
        raise HTTPException(400, "Invalid decision")

    log = AuditLog(
        id=str(uuid.uuid4()),
        application_id=app.id,
        actor_id=current_user.id,
        actor_role=current_user.role.value,
        action=payload.decision,
        old_status=old_status,
        new_status=app.status.value,
        details={"reason_code": payload.reason_code, "notes": payload.notes},
    )
    db.add(log)

    # Queue notification to citizen
    notif = Notification(
        id=str(uuid.uuid4()),
        user_id=app.citizen_id,
        application_id=app.id,
        channel="sms",
        message=f"Your application {app.application_number} has been {payload.decision}. {payload.notes or ''}",
        status="pending",
    )
    db.add(notif)
    await db.commit()

    return {"message": f"Application {payload.decision}", "application_id": app_id}


# ─── Reports ─────────────────────────────────────────────────────────────────

@router.get("/reports/summary")
async def get_reports_summary(
    days: int = Query(30, ge=1, le=365),
    current_user: User = Depends(OFFICER_ROLES),
    db: AsyncSession = Depends(get_db),
):
    """Performance summary for this officer over the last N days."""
    since = datetime.now(timezone.utc) - timedelta(days=days)

    # All applications ever assigned to this officer
    all_result = await db.execute(
        select(Application).where(Application.assigned_officer_id == current_user.id)
    )
    all_apps = all_result.scalars().all()

    total_assigned = len(all_apps)
    approved = sum(1 for a in all_apps if a.status == ApplicationStatus.APPROVED)
    rejected = sum(1 for a in all_apps if a.status == ApplicationStatus.REJECTED)
    pending_docs = sum(1 for a in all_apps if a.status == ApplicationStatus.PENDING_DOCS)
    under_review = sum(1 for a in all_apps if a.status == ApplicationStatus.UNDER_REVIEW)
    sla_breached = sum(1 for a in all_apps if a.sla_breached)
    escalated = sum(1 for a in all_apps if a.status == ApplicationStatus.ESCALATED)
    total_decided = approved + rejected + pending_docs

    # Decisions made within the window (audit log)
    audit_result = await db.execute(
        select(AuditLog).where(
            and_(
                AuditLog.actor_id == current_user.id,
                AuditLog.action.in_(["approved", "rejected", "pending_docs"]),
                AuditLog.created_at >= since,
            )
        ).order_by(AuditLog.created_at.desc())
    )
    recent_decisions = audit_result.scalars().all()

    decisions_in_window = len(recent_decisions)
    approved_in_window = sum(1 for d in recent_decisions if d.action == "approved")
    rejected_in_window = sum(1 for d in recent_decisions if d.action == "rejected")
    pending_docs_in_window = sum(1 for d in recent_decisions if d.action == "pending_docs")

    # Rejection breakdown by reason code
    reason_counts: dict[str, int] = {}
    for d in recent_decisions:
        if d.action == "rejected" and d.details and d.details.get("reason_code"):
            rc = d.details["reason_code"]
            reason_counts[rc] = reason_counts.get(rc, 0) + 1

    # Total disbursed amount approved by this officer
    disbursed_total = sum(
        (a.approved_amount or 0)
        for a in all_apps
        if a.status in (ApplicationStatus.APPROVED, ApplicationStatus.DISBURSED)
    )

    return {
        "period_days": days,
        "officer_name": current_user.full_name,
        "total_assigned": total_assigned,
        "approved": approved,
        "rejected": rejected,
        "pending_docs": pending_docs,
        "under_review": under_review,
        "total_decided": total_decided,
        "sla_breached_count": sla_breached,
        "escalated_count": escalated,
        "sla_compliance_pct": round((1 - sla_breached / total_assigned) * 100, 1) if total_assigned else 100,
        "approval_rate_pct": round(approved / total_decided * 100, 1) if total_decided else 0,
        "rejection_rate_pct": round(rejected / total_decided * 100, 1) if total_decided else 0,
        "disbursed_total": disbursed_total,
        "window_decisions": decisions_in_window,
        "window_approved": approved_in_window,
        "window_rejected": rejected_in_window,
        "window_pending_docs": pending_docs_in_window,
        "rejection_reasons": reason_counts,
    }


@router.get("/reports/activity")
async def get_reports_activity(
    days: int = Query(30, ge=7, le=90),
    current_user: User = Depends(OFFICER_ROLES),
    db: AsyncSession = Depends(get_db),
):
    """Daily decision counts for the sparkline / bar chart."""
    since = datetime.now(timezone.utc) - timedelta(days=days)
    audit_result = await db.execute(
        select(AuditLog).where(
            and_(
                AuditLog.actor_id == current_user.id,
                AuditLog.action.in_(["approved", "rejected", "pending_docs", "claimed"]),
                AuditLog.created_at >= since,
            )
        ).order_by(AuditLog.created_at.asc())
    )
    logs = audit_result.scalars().all()

    # Bucket by date
    buckets: dict[str, dict] = {}
    for i in range(days):
        d = (since + timedelta(days=i + 1)).strftime("%Y-%m-%d")
        buckets[d] = {"date": d, "approved": 0, "rejected": 0, "pending_docs": 0, "claimed": 0}

    for log in logs:
        if log.created_at:
            d_str = log.created_at.strftime("%Y-%m-%d")
            if d_str in buckets:
                action = log.action if log.action in buckets[d_str] else None
                if action:
                    buckets[d_str][action] += 1

    return {"days": days, "data": list(buckets.values())}


@router.get("/reports/audit-log")
async def get_officer_audit_log(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=5, le=100),
    action_filter: Optional[str] = Query(None),
    current_user: User = Depends(OFFICER_ROLES),
    db: AsyncSession = Depends(get_db),
):
    """Paginated personal audit trail for the logged-in officer."""
    query = select(AuditLog).where(AuditLog.actor_id == current_user.id)
    if action_filter:
        query = query.where(AuditLog.action == action_filter)
    query = query.order_by(AuditLog.created_at.desc()).offset((page - 1) * limit).limit(limit)

    result = await db.execute(query)
    logs = result.scalars().all()

    count_result = await db.execute(
        select(func.count()).select_from(AuditLog).where(AuditLog.actor_id == current_user.id)
    )
    total = count_result.scalar() or 0

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "pages": (total + limit - 1) // limit,
        "logs": [
            {
                "id": l.id,
                "application_id": l.application_id,
                "action": l.action,
                "old_status": l.old_status,
                "new_status": l.new_status,
                "details": l.details,
                "created_at": l.created_at,
            }
            for l in logs
        ],
    }
