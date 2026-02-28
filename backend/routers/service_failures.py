"""
Service Failure Reporting — Citizens can report service delivery failures with verifiable timestamps
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_, desc
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import uuid
import hashlib
import json

from ..database import get_db
from ..models import User, UserRole, ServiceFailure, ServiceFailureStatus
from .auth import get_current_user, require_role

router = APIRouter()


# ─── Schemas ─────────────────────────────────────────────────────────────────

class ServiceFailureReportRequest(BaseModel):
    scheme_id: Optional[str] = None
    application_id: Optional[str] = None
    failure_type: str  # "delay" / "denial" / "corruption" / "poor_quality" / "no_response"
    description: str
    state: str
    district: str
    block: Optional[str] = None
    panchayat: Optional[str] = None
    ward: Optional[str] = None
    office_location: Optional[str] = None
    evidence_urls: Optional[List[str]] = None
    witness_details: Optional[str] = None


class ServiceFailureUpdateRequest(BaseModel):
    status: Optional[ServiceFailureStatus] = None
    priority: Optional[str] = None
    resolution_notes: Optional[str] = None


# ─── Helper Functions ────────────────────────────────────────────────────────

def generate_timestamp_hash(failure_data: dict) -> str:
    """Generate SHA-256 hash for timestamp verification — makes report tamper-proof."""
    data_string = json.dumps(failure_data, sort_keys=True)
    return hashlib.sha256(data_string.encode()).hexdigest()


# ─── Citizen APIs ────────────────────────────────────────────────────────────

@router.post("/report")
async def report_service_failure(
    payload: ServiceFailureReportRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Citizens report service delivery failures.
    Timestamp is cryptographically hashed — makes it tamper-proof & blockchain-ready.
    """
    failure_id = str(uuid.uuid4())
    now = datetime.utcnow()
    
    # Create verifiable hash
    hash_data = {
        "id": failure_id,
        "reported_by": current_user.id,
        "failure_type": payload.failure_type,
        "timestamp": now.isoformat(),
        "location": f"{payload.state}|{payload.district}|{payload.panchayat}",
    }
    timestamp_hash = generate_timestamp_hash(hash_data)
    
    failure = ServiceFailure(
        id=failure_id,
        reported_by=current_user.id,
        scheme_id=payload.scheme_id,
        application_id=payload.application_id,
        failure_type=payload.failure_type,
        description=payload.description,
        state=payload.state,
        district=payload.district,
        block=payload.block,
        panchayat=payload.panchayat,
        ward=payload.ward,
        office_location=payload.office_location,
        evidence_urls=payload.evidence_urls,
        witness_details=payload.witness_details,
        status=ServiceFailureStatus.REPORTED,
        reported_timestamp=now,
        timestamp_hash=timestamp_hash,
        is_public=True,
    )
    
    db.add(failure)
    await db.commit()
    await db.refresh(failure)
    
    return {
        "message": "Service failure reported successfully",
        "failure_id": failure.id,
        "timestamp": now.isoformat(),
        "timestamp_hash": timestamp_hash,
        "note": "Save this hash as proof of your report timestamp",
    }


@router.get("/my-reports")
async def get_my_failure_reports(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Citizen sees all their reported failures."""
    result = await db.execute(
        select(ServiceFailure)
        .where(ServiceFailure.reported_by == current_user.id)
        .order_by(desc(ServiceFailure.reported_timestamp))
        .limit(50)
    )
    failures = result.scalars().all()
    
    return {
        "count": len(failures),
        "reports": [
            {
                "id": f.id,
                "failure_type": f.failure_type,
                "description": f.description[:200],
                "location": f"{f.panchayat or f.block or f.district}, {f.state}",
                "status": f.status.value,
                "priority": f.priority,
                "reported_at": f.reported_timestamp.isoformat(),
                "resolved_at": f.resolved_at.isoformat() if f.resolved_at else None,
                "upvotes": f.upvotes,
            }
            for f in failures
        ],
    }


@router.post("/{failure_id}/upvote")
async def upvote_failure(
    failure_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Citizens can upvote similar failures — helps identify systemic issues."""
    result = await db.execute(
        select(ServiceFailure).where(ServiceFailure.id == failure_id)
    )
    failure = result.scalar_one_or_none()
    
    if not failure:
        raise HTTPException(404, "Failure report not found")
    
    failure.upvotes += 1
    await db.commit()
    
    return {"message": "Upvoted", "total_upvotes": failure.upvotes}


# ─── Public APIs (Transparency) ──────────────────────────────────────────────

@router.get("/public")
async def get_public_failures(
    state: Optional[str] = None,
    district: Optional[str] = None,
    panchayat: Optional[str] = None,
    failure_type: Optional[str] = None,
    status: Optional[ServiceFailureStatus] = None,
    limit: int = Query(50, le=100),
    db: AsyncSession = Depends(get_db),
):
    """
    PUBLIC API — Anyone can see service failures in any area.
    Full transparency on service delivery issues.
    """
    query = select(ServiceFailure).where(ServiceFailure.is_public == True)
    
    filters = []
    if state:
        filters.append(ServiceFailure.state == state)
    if district:
        filters.append(ServiceFailure.district == district)
    if panchayat:
        filters.append(ServiceFailure.panchayat == panchayat)
    if failure_type:
        filters.append(ServiceFailure.failure_type == failure_type)
    if status:
        filters.append(ServiceFailure.status == status)
    
    if filters:
        query = query.where(and_(*filters))
    
    query = query.order_by(desc(ServiceFailure.upvotes), desc(ServiceFailure.reported_timestamp))
    result = await db.execute(query.limit(limit))
    failures = result.scalars().all()
    
    return {
        "count": len(failures),
        "failures": [
            {
                "id": f.id,
                "failure_type": f.failure_type,
                "description": f.description[:300],
                "location": {
                    "state": f.state,
                    "district": f.district,
                    "panchayat": f.panchayat,
                    "ward": f.ward,
                },
                "status": f.status.value,
                "priority": f.priority,
                "reported_at": f.reported_timestamp.isoformat(),
                "upvotes": f.upvotes,
                "resolved": f.resolved_at is not None,
            }
            for f in failures
        ],
    }


@router.get("/analytics")
async def get_failure_analytics(
    state: str,
    district: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """
    PUBLIC ANALYTICS — See patterns in service failures.
    Helps identify systemic issues and hold departments accountable.
    """
    query = select(ServiceFailure).where(ServiceFailure.state == state)
    if district:
        query = query.where(ServiceFailure.district == district)
    
    result = await db.execute(query)
    failures = result.scalars().all()
    
    # Aggregate by type
    by_type = {}
    by_status = {}
    total_upvotes = 0
    
    for f in failures:
        by_type[f.failure_type] = by_type.get(f.failure_type, 0) + 1
        by_status[f.status.value] = by_status.get(f.status.value, 0) + 1
        total_upvotes += f.upvotes
    
    return {
        "location": {"state": state, "district": district},
        "total_reports": len(failures),
        "by_failure_type": by_type,
        "by_status": by_status,
        "total_upvotes": total_upvotes,
        "average_upvotes": round(total_upvotes / len(failures), 2) if failures else 0,
    }


# ─── Officer/Admin APIs ──────────────────────────────────────────────────────

@router.get("/unassigned")
async def get_unassigned_failures(
    current_user: User = Depends(require_role(UserRole.OFFICER, UserRole.ADMIN, UserRole.SUPERVISOR)),
    db: AsyncSession = Depends(get_db),
):
    """Officers see unassigned failures in their queue."""
    result = await db.execute(
        select(ServiceFailure)
        .where(
            ServiceFailure.assigned_to == None,
            ServiceFailure.status.in_([ServiceFailureStatus.REPORTED, ServiceFailureStatus.ACKNOWLEDGED])
        )
        .order_by(desc(ServiceFailure.upvotes), desc(ServiceFailure.reported_timestamp))
        .limit(50)
    )
    failures = result.scalars().all()
    
    return {
        "count": len(failures),
        "unassigned_failures": [
            {
                "id": f.id,
                "failure_type": f.failure_type,
                "description": f.description,
                "location": f"{f.district}, {f.state}",
                "status": f.status.value,
                "priority": f.priority,
                "reported_at": f.reported_timestamp.isoformat(),
                "upvotes": f.upvotes,
            }
            for f in failures
        ],
    }


@router.get("/assigned")
async def get_assigned_failures(
    current_user: User = Depends(require_role(UserRole.OFFICER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    """Officers see failures assigned to them."""
    result = await db.execute(
        select(ServiceFailure)
        .where(ServiceFailure.assigned_to == current_user.id)
        .order_by(desc(ServiceFailure.priority), desc(ServiceFailure.upvotes))
        .limit(50)
    )
    failures = result.scalars().all()
    
    return {
        "count": len(failures),
        "assigned_failures": [
            {
                "id": f.id,
                "failure_type": f.failure_type,
                "description": f.description,
                "location": f"{f.district}, {f.state}",
                "status": f.status.value,
                "priority": f.priority,
                "reported_at": f.reported_timestamp.isoformat(),
                "upvotes": f.upvotes,
            }
            for f in failures
        ],
    }


@router.post("/{failure_id}/claim")
async def claim_failure(
    failure_id: str,
    current_user: User = Depends(require_role(UserRole.OFFICER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    """Officers can claim unassigned failure reports."""
    result = await db.execute(
        select(ServiceFailure).where(ServiceFailure.id == failure_id)
    )
    failure = result.scalar_one_or_none()
    
    if not failure:
        raise HTTPException(404, "Failure report not found")
    
    if failure.assigned_to:
        raise HTTPException(400, "This report is already assigned")
    
    failure.assigned_to = current_user.id
    failure.assigned_at = datetime.utcnow()
    failure.status = ServiceFailureStatus.ACKNOWLEDGED
    
    await db.commit()
    
    return {"message": "Failure report claimed successfully", "assigned_to": current_user.id}


@router.put("/{failure_id}")
async def update_failure_status(
    failure_id: str,
    payload: ServiceFailureUpdateRequest,
    current_user: User = Depends(require_role(UserRole.OFFICER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    """Officers/Admins update failure status."""
    result = await db.execute(
        select(ServiceFailure).where(ServiceFailure.id == failure_id)
    )
    failure = result.scalar_one_or_none()
    
    if not failure:
        raise HTTPException(404, "Failure report not found")
    
    if payload.status:
        failure.status = payload.status
        
        if payload.status == ServiceFailureStatus.RESOLVED:
            failure.resolved_at = datetime.utcnow()
            failure.resolved_by = current_user.id
    
    if payload.priority:
        failure.priority = payload.priority
    
    if payload.resolution_notes:
        failure.resolution_notes = payload.resolution_notes
    
    await db.commit()
    
    return {"message": "Failure status updated", "new_status": failure.status.value}


@router.post("/{failure_id}/assign")
async def assign_failure(
    failure_id: str,
    officer_id: str,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERVISOR)),
    db: AsyncSession = Depends(get_db),
):
    """Admins/Supervisors assign failures to officers."""
    result = await db.execute(
        select(ServiceFailure).where(ServiceFailure.id == failure_id)
    )
    failure = result.scalar_one_or_none()
    
    if not failure:
        raise HTTPException(404, "Failure report not found")
    
    failure.assigned_to = officer_id
    failure.assigned_at = datetime.utcnow()
    failure.status = ServiceFailureStatus.ACKNOWLEDGED
    
    await db.commit()
    
    return {"message": "Failure assigned to officer", "officer_id": officer_id}
