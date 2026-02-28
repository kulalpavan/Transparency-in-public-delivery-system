from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional, List
import httpx

from ..database import get_db
from ..models import Scheme, UserRole
from .auth import get_current_user, require_role
from ..config import settings

router = APIRouter()


@router.get("/")
async def list_schemes(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, le=100),
    state: Optional[str] = None,
    ministry: Optional[str] = None,
    search: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    query = select(Scheme).where(Scheme.is_active == True)
    if state:
        query = query.where(Scheme.states_applicable.contains([state]))
    if ministry:
        query = query.where(Scheme.ministry == ministry)

    offset = (page - 1) * per_page
    query = query.offset(offset).limit(per_page)
    result = await db.execute(query)
    schemes = result.scalars().all()

    return [
        {
            "id": s.id,
            "scheme_code": s.scheme_code,
            "name": s.name,
            "name_hindi": s.name_hindi,
            "ministry": s.ministry,
            "department": s.department,
            "description": s.description,
            "benefits": s.benefits,
            "benefit_amount": s.benefit_amount,
            "disbursement_method": s.disbursement_method,
            "is_central": s.is_central,
        }
        for s in schemes
    ]


@router.get("/{scheme_id}")
async def get_scheme(scheme_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Scheme).where(Scheme.id == scheme_id))
    scheme = result.scalar_one_or_none()
    if not scheme:
        from fastapi import HTTPException
        raise HTTPException(404, "Scheme not found")
    return {
        "id": scheme.id,
        "scheme_code": scheme.scheme_code,
        "name": scheme.name,
        "name_hindi": scheme.name_hindi,
        "ministry": scheme.ministry,
        "department": scheme.department,
        "description": scheme.description,
        "benefits": scheme.benefits,
        "benefit_amount": scheme.benefit_amount,
        "disbursement_method": scheme.disbursement_method,
        "min_age": scheme.min_age,
        "max_age": scheme.max_age,
        "gender_eligibility": scheme.gender_eligibility,
        "states_applicable": scheme.states_applicable,
        "income_limit": scheme.income_limit,
        "caste_eligibility": scheme.caste_eligibility,
        "other_criteria": scheme.other_criteria,
        "required_documents": scheme.required_documents,
        "scheme_metadata": scheme.scheme_metadata,  # Include dynamic metadata
        "is_central": scheme.is_central,
        "source_url": scheme.source_url,
    }


@router.get("/eligibility/check/{scheme_id}")
async def check_eligibility(
    scheme_id: str,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Quick eligibility check for a specific scheme against citizen profile."""
    result = await db.execute(select(Scheme).where(Scheme.id == scheme_id))
    scheme = result.scalar_one_or_none()
    if not scheme:
        from fastapi import HTTPException
        raise HTTPException(404, "Scheme not found")

    # Call AI engine for deep eligibility check
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            f"{settings.AI_ENGINE_URL}/api/ai/check-eligibility",
            json={
                "scheme_id": scheme_id,
                "citizen_profile": {
                    "state": current_user.state,
                    "annual_income": current_user.annual_income,
                    "caste_category": current_user.caste_category,
                    "gender": current_user.gender,
                    "date_of_birth": current_user.date_of_birth,
                }
            }
        )
        return resp.json()
