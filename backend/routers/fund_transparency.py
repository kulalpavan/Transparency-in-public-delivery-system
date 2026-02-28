"""
Fund Transparency Router — Ward/Panchayat-level fund allocation & utilization visibility
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import uuid

from ..database import get_db
from ..models import User, UserRole, FundAllocation, FundUtilization, Scheme
from .auth import get_current_user, require_role

router = APIRouter()


# ─── Schemas ─────────────────────────────────────────────────────────────────

class FundAllocationRequest(BaseModel):
    scheme_id: str
    state: str
    district: str
    block: Optional[str] = None
    panchayat: Optional[str] = None
    ward: Optional[str] = None
    fiscal_year: str
    allocated_amount: float
    total_beneficiaries_planned: int
    remarks: Optional[str] = None


class FundUtilizationRequest(BaseModel):
    fund_allocation_id: str
    application_id: str
    amount_disbursed: float
    transaction_id: Optional[str] = None
    utr_number: Optional[str] = None
    beneficiary_account: Optional[str] = None
    disbursed_at: datetime
    verification_method: str = "auto"


# ─── Public Fund Transparency APIs ───────────────────────────────────────────

@router.get("/allocations")
async def get_fund_allocations(
    state: Optional[str] = None,
    district: Optional[str] = None,
    panchayat: Optional[str] = None,
    ward: Optional[str] = None,
    scheme_id: Optional[str] = None,
    fiscal_year: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """
    PUBLIC API — Citizens can see fund allocation at any geographic level.
    Provides complete transparency into fund distribution.
    """
    query = select(FundAllocation)
    
    filters = []
    if state:
        filters.append(FundAllocation.state == state)
    if district:
        filters.append(FundAllocation.district == district)
    if panchayat:
        filters.append(FundAllocation.panchayat == panchayat)
    if ward:
        filters.append(FundAllocation.ward == ward)
    if scheme_id:
        filters.append(FundAllocation.scheme_id == scheme_id)
    if fiscal_year:
        filters.append(FundAllocation.fiscal_year == fiscal_year)
    
    if filters:
        query = query.where(and_(*filters))
    
    result = await db.execute(query.limit(100))
    allocations = result.scalars().all()
    
    return {
        "count": len(allocations),
        "allocations": [
            {
                "id": a.id,
                "scheme_id": a.scheme_id,
                "location": {
                    "state": a.state,
                    "district": a.district,
                    "block": a.block,
                    "panchayat": a.panchayat,
                    "ward": a.ward,
                },
                "fiscal_year": a.fiscal_year,
                "allocated_amount": a.allocated_amount,
                "utilized_amount": a.utilized_amount,
                "pending_amount": a.pending_amount,
                "utilization_percentage": round((a.utilized_amount / a.allocated_amount * 100), 2) if a.allocated_amount > 0 else 0,
                "beneficiaries_planned": a.total_beneficiaries_planned,
                "beneficiaries_served": a.total_beneficiaries_served,
                "allocation_date": a.allocation_date.isoformat(),
                "last_updated": a.last_updated.isoformat() if a.last_updated else None,
            }
            for a in allocations
        ],
    }


@router.get("/allocations/{allocation_id}/utilizations")
async def get_fund_utilizations(
    allocation_id: str,
    db: AsyncSession = Depends(get_db),
):
    """
    PUBLIC API — See detailed utilization records for a fund allocation.
    Shows every disbursement with beneficiary, amount, and transaction ID.
    Complete transparency, impossible to hide misuse.
    """
    result = await db.execute(
        select(FundUtilization)
        .where(FundUtilization.fund_allocation_id == allocation_id)
        .order_by(FundUtilization.disbursed_at.desc())
        .limit(200)
    )
    utilizations = result.scalars().all()
    
    return {
        "allocation_id": allocation_id,
        "count": len(utilizations),
        "utilizations": [
            {
                "id": u.id,
                "application_id": u.application_id,
                "amount_disbursed": u.amount_disbursed,
                "transaction_id": u.transaction_id,
                "beneficiary_id": u.beneficiary_id,
                "disbursed_at": u.disbursed_at.isoformat(),
                "verification_method": u.verification_method,
                "recorded_at": u.recorded_at.isoformat(),
            }
            for u in utilizations
        ],
    }


@router.get("/dashboard/summary")
async def get_fund_dashboard(
    state: str,
    district: Optional[str] = None,
    fiscal_year: Optional[str] = "2025-26",
    db: AsyncSession = Depends(get_db),
):
    """
    PUBLIC DASHBOARD — Summary of fund allocation & utilization for a location.
    Citizens can monitor how their local area is performing.
    """
    query = select(FundAllocation).where(
        FundAllocation.state == state,
        FundAllocation.fiscal_year == fiscal_year,
    )
    
    if district:
        query = query.where(FundAllocation.district == district)
    
    result = await db.execute(query)
    allocations = result.scalars().all()
    
    total_allocated = sum(a.allocated_amount for a in allocations)
    total_utilized = sum(a.utilized_amount for a in allocations)
    total_pending = sum(a.pending_amount for a in allocations)
    total_beneficiaries_planned = sum(a.total_beneficiaries_planned for a in allocations)
    total_beneficiaries_served = sum(a.total_beneficiaries_served for a in allocations)
    
    return {
        "location": {"state": state, "district": district},
        "fiscal_year": fiscal_year,
        "summary": {
            "total_allocated": total_allocated,
            "total_utilized": total_utilized,
            "total_pending": total_pending,
            "utilization_rate": round((total_utilized / total_allocated * 100), 2) if total_allocated > 0 else 0,
            "beneficiaries_planned": total_beneficiaries_planned,
            "beneficiaries_served": total_beneficiaries_served,
            "service_delivery_rate": round((total_beneficiaries_served / total_beneficiaries_planned * 100), 2) if total_beneficiaries_planned > 0 else 0,
        },
        "scheme_count": len(allocations),
    }


# ─── Admin APIs (Fund Management) ────────────────────────────────────────────

@router.post("/allocations")
async def create_fund_allocation(
    payload: FundAllocationRequest,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.DISTRICT_OFFICER)),
    db: AsyncSession = Depends(get_db),
):
    """Admin/District Officers can create fund allocations."""
    allocation = FundAllocation(
        id=str(uuid.uuid4()),
        scheme_id=payload.scheme_id,
        state=payload.state,
        district=payload.district,
        block=payload.block,
        panchayat=payload.panchayat,
        ward=payload.ward,
        fiscal_year=payload.fiscal_year,
        allocated_amount=payload.allocated_amount,
        pending_amount=payload.allocated_amount,  # Initially all pending
        total_beneficiaries_planned=payload.total_beneficiaries_planned,
        allocation_date=datetime.utcnow(),
        allocated_by=current_user.id,
        remarks=payload.remarks,
    )
    
    db.add(allocation)
    await db.commit()
    await db.refresh(allocation)
    
    return {"message": "Fund allocation created", "allocation_id": allocation.id}


@router.post("/utilizations")
async def record_fund_utilization(
    payload: FundUtilizationRequest,
    current_user: User = Depends(require_role(UserRole.OFFICER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    """
    Record a fund disbursement — IMMUTABLE once recorded.
    Automatically updates the allocation's utilized_amount.
    """
    # Get the allocation
    result = await db.execute(
        select(FundAllocation).where(FundAllocation.id == payload.fund_allocation_id)
    )
    allocation = result.scalar_one_or_none()
    if not allocation:
        raise HTTPException(404, "Fund allocation not found")
    
    # Create utilization record
    utilization = FundUtilization(
        id=str(uuid.uuid4()),
        fund_allocation_id=payload.fund_allocation_id,
        application_id=payload.application_id,
        amount_disbursed=payload.amount_disbursed,
        transaction_id=payload.transaction_id,
        utr_number=payload.utr_number,
        beneficiary_id=current_user.id,  # Should be from application
        beneficiary_account=payload.beneficiary_account,
        disbursed_at=payload.disbursed_at,
        verified_by=current_user.id,
        verification_method=payload.verification_method,
    )
    
    # Update allocation summary
    allocation.utilized_amount += payload.amount_disbursed
    allocation.pending_amount -= payload.amount_disbursed
    allocation.total_beneficiaries_served += 1
    
    db.add(utilization)
    db.add(allocation)
    await db.commit()
    
    return {"message": "Fund utilization recorded", "utilization_id": utilization.id}
