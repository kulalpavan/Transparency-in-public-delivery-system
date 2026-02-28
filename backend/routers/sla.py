from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, and_
from datetime import datetime, timedelta
import uuid, logging

from ..database import get_db
from ..models import User, UserRole, Application, ApplicationStatus, SLALevel, SLAEscalation, Notification, AuditLog
from .auth import require_role
from ..config import settings

router = APIRouter()
logger = logging.getLogger(__name__)

ADMIN_ONLY = require_role(UserRole.ADMIN, UserRole.SECRETARY)

SLA_ESCALATION_CHAIN = {
    None: (SLALevel.L1_OFFICER, settings.SLA_L1_HOURS),
    SLALevel.L1_OFFICER: (SLALevel.L2_SUPERVISOR, settings.SLA_L2_HOURS),
    SLALevel.L2_SUPERVISOR: (SLALevel.L3_DISTRICT, settings.SLA_L3_HOURS),
    SLALevel.L3_DISTRICT: (SLALevel.L4_SECRETARY, settings.SLA_L4_HOURS),
    SLALevel.L4_SECRETARY: None,
}


@router.post("/check-and-escalate")
async def check_and_escalate(
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db)
):
    """
    Called by a cron job every 15 minutes.
    Checks all active applications for SLA breaches and auto-escalates.
    Breaches are impossible to hide.
    """
    now = datetime.utcnow()

    result = await db.execute(
        select(Application).where(
            Application.status.in_([
                ApplicationStatus.SUBMITTED,
                ApplicationStatus.UNDER_REVIEW,
                ApplicationStatus.PENDING_DOCS,
                ApplicationStatus.ESCALATED,
            ]),
            Application.sla_deadline <= now,
            Application.sla_breached == False,
        )
    )
    breached = result.scalars().all()

    escalated_count = 0
    for app in breached:
        await escalate_application(app, db, now)
        escalated_count += 1

    await db.commit()
    logger.info(f"SLA check: {escalated_count} applications escalated")
    return {"escalated": escalated_count, "checked_at": now.isoformat()}


async def escalate_application(app: Application, db: AsyncSession, now: datetime):
    """Auto-escalate a single breached application up the chain."""
    current_level = app.sla_level
    next_entry = SLA_ESCALATION_CHAIN.get(current_level)

    if next_entry is None:
        # Already at max level
        app.sla_breached = True
        return

    next_level, next_sla_hours = next_entry
    app.sla_level = next_level
    app.sla_breached = True
    app.status = ApplicationStatus.ESCALATED
    app.escalation_count = (app.escalation_count or 0) + 1
    app.sla_deadline = now + timedelta(hours=next_sla_hours)
    app.current_stage = f"Escalated to {next_level.value.replace('_', ' ').title()}"

    # Escalation log
    esc = SLAEscalation(
        id=str(uuid.uuid4()),
        application_id=app.id,
        from_level=str(current_level),
        to_level=next_level.value,
        reason="SLA deadline breached — auto-escalated",
    )
    db.add(esc)

    # Immutable audit log
    log = AuditLog(
        id=str(uuid.uuid4()),
        application_id=app.id,
        actor_id=None,
        actor_role="system",
        action="sla_escalated",
        old_status=str(current_level),
        new_status=next_level.value,
        details={"escalation_count": app.escalation_count, "new_deadline": app.sla_deadline.isoformat()},
    )
    db.add(log)

    # Notify citizen
    notif = Notification(
        id=str(uuid.uuid4()),
        user_id=app.citizen_id,
        application_id=app.id,
        channel="sms",
        message=f"⚠️ Application {app.application_number} SLA breached. Escalated to {next_level.value}. We are taking action.",
        status="pending",
    )
    db.add(notif)


@router.get("/dashboard")
async def get_sla_dashboard(
    current_user=Depends(require_role(UserRole.ADMIN, UserRole.SECRETARY, UserRole.DISTRICT_OFFICER)),
    db: AsyncSession = Depends(get_db)
):
    """Admin SLA monitoring dashboard."""
    now = datetime.utcnow()

    # Breached applications
    breached_result = await db.execute(
        select(Application).where(Application.sla_breached == True)
    )
    breached = breached_result.scalars().all()

    # At-risk (within 24 hours of breach)
    at_risk_result = await db.execute(
        select(Application).where(
            Application.sla_deadline.between(now, now + timedelta(hours=24)),
            Application.sla_breached == False,
            Application.status.in_([ApplicationStatus.SUBMITTED, ApplicationStatus.UNDER_REVIEW])
        )
    )
    at_risk = at_risk_result.scalars().all()

    return {
        "breached_count": len(breached),
        "at_risk_count": len(at_risk),
        "breached_applications": [
            {
                "application_number": a.application_number,
                "sla_level": a.sla_level,
                "escalation_count": a.escalation_count,
                "status": a.status,
            }
            for a in breached[:20]
        ],
        "at_risk_applications": [
            {
                "application_number": a.application_number,
                "sla_deadline": a.sla_deadline,
                "status": a.status,
            }
            for a in at_risk[:20]
        ],
    }
