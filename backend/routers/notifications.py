from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from datetime import datetime
import httpx, logging

from ..database import get_db
from ..models import Notification, User, UserRole
from .auth import get_current_user, require_role
from ..config import settings

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/my")
async def get_my_notifications(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
    )
    notifs = result.scalars().all()
    return [
        {"id": n.id, "message": n.message, "channel": n.channel, "status": n.status, "created_at": n.created_at}
        for n in notifs
    ]


@router.post("/send-pending")
async def send_pending_notifications(
    db: AsyncSession = Depends(get_db)
):
    """Called by cron job — sends all pending SMS/WhatsApp notifications."""
    result = await db.execute(
        select(Notification).where(Notification.status == "pending").limit(100)
    )
    notifs = result.scalars().all()
    sent = 0

    for notif in notifs:
        try:
            if settings.MSG91_AUTH_KEY:
                await send_sms(notif.message, notif.user_id, db)
            notif.status = "sent"
            notif.sent_at = datetime.utcnow()
            sent += 1
        except Exception as e:
            logger.error(f"Failed to send notification {notif.id}: {e}")
            notif.status = "failed"

    await db.commit()
    return {"sent": sent}


async def send_sms(message: str, user_id: str, db: AsyncSession):
    """Send SMS via MSG91."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user or not user.phone:
        return

    async with httpx.AsyncClient() as client:
        await client.post(
            "https://api.msg91.com/api/v5/flow/",
            headers={"authkey": settings.MSG91_AUTH_KEY},
            json={
                "template_id": "yojana_status_update",
                "short_url": "0",
                "recipients": [{"mobiles": user.phone, "message": message}],
            }
        )
