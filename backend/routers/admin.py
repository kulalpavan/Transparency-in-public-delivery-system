from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from datetime import datetime, timedelta

from ..database import get_db
from ..models import User, Application, ApplicationStatus, Scheme, AuditLog, SLAEscalation, UserRole
from .auth import require_role

router = APIRouter()
ADMIN_ONLY = require_role(UserRole.ADMIN)


@router.get("/dashboard")
async def admin_dashboard(
    current_user=Depends(ADMIN_ONLY),
    db: AsyncSession = Depends(get_db)
):
    """Full platform analytics for admin."""
    # Total users
    total_users = await db.execute(select(func.count(User.id)))
    total_applications = await db.execute(select(func.count(Application.id)))
    total_schemes = await db.execute(select(func.count(Scheme.id)).where(Scheme.is_active == True))

    approved = await db.execute(
        select(func.count(Application.id)).where(Application.status == ApplicationStatus.APPROVED)
    )
    rejected = await db.execute(
        select(func.count(Application.id)).where(Application.status == ApplicationStatus.REJECTED)
    )
    pending = await db.execute(
        select(func.count(Application.id)).where(
            Application.status.in_([ApplicationStatus.SUBMITTED, ApplicationStatus.UNDER_REVIEW])
        )
    )
    sla_breached = await db.execute(
        select(func.count(Application.id)).where(Application.sla_breached == True)
    )
    disbursed = await db.execute(
        select(func.count(Application.id)).where(Application.status == ApplicationStatus.DISBURSED)
    )

    return {
        "total_users": total_users.scalar(),
        "total_applications": total_applications.scalar(),
        "total_active_schemes": total_schemes.scalar(),
        "applications_approved": approved.scalar(),
        "applications_rejected": rejected.scalar(),
        "applications_pending": pending.scalar(),
        "sla_breaches": sla_breached.scalar(),
        "benefits_disbursed": disbursed.scalar(),
    }


@router.get("/users")
async def list_users(
    current_user=Depends(ADMIN_ONLY),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(User).order_by(User.created_at.desc()).limit(100))
    users = result.scalars().all()
    return [
        {"id": u.id, "email": u.email, "full_name": u.full_name, "role": u.role, "is_active": u.is_active, "created_at": u.created_at}
        for u in users
    ]


@router.get("/audit-logs")
async def get_audit_logs(
    current_user=Depends(ADMIN_ONLY),
    db: AsyncSession = Depends(get_db)
):
    """Immutable audit log — tamper-proof record of all officer actions."""
    result = await db.execute(
        select(AuditLog).order_by(AuditLog.created_at.desc()).limit(200)
    )
    logs = result.scalars().all()
    return [
        {
            "id": log.id,
            "application_id": log.application_id,
            "actor_id": log.actor_id,
            "actor_role": log.actor_role,
            "action": log.action,
            "old_status": log.old_status,
            "new_status": log.new_status,
            "details": log.details,
            "created_at": log.created_at,
        }
        for log in logs
    ]


@router.get("/sla-report")
async def sla_report(
    current_user=Depends(ADMIN_ONLY),
    db: AsyncSession = Depends(get_db)
):
    """Full SLA accountability report — delays are impossible to hide."""
    result = await db.execute(
        select(SLAEscalation).order_by(SLAEscalation.escalated_at.desc()).limit(100)
    )
    escalations = result.scalars().all()
    return {
        "total_escalations": len(escalations),
        "escalations": [
            {
                "application_id": e.application_id,
                "from_level": e.from_level,
                "to_level": e.to_level,
                "reason": e.reason,
                "escalated_at": e.escalated_at,
                "resolved_at": e.resolved_at,
            }
            for e in escalations
        ]
    }
