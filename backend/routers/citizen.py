from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from pydantic import BaseModel
from typing import Optional, List
import uuid, httpx

from ..database import get_db
from ..models import User, UserRole, Application, ApplicationStatus, Document, ApplicationStage, AuditLog
from .auth import get_current_user, require_role
from ..config import settings

router = APIRouter()

CITIZEN_OR_ABOVE = require_role(UserRole.CITIZEN, UserRole.OFFICER, UserRole.SUPERVISOR, UserRole.ADMIN)


# ─── Schemas ─────────────────────────────────────────────────────────────────

class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    date_of_birth: Optional[str] = None
    gender: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    annual_income: Optional[float] = None
    caste_category: Optional[str] = None
    pan_number: Optional[str] = None

class NLQueryRequest(BaseModel):
    query: str
    language: str = "en"  # en / hi / kn


class ApplicationCreateRequest(BaseModel):
    scheme_id: str
    form_data: dict
    bank_account: Optional[str] = None
    ifsc_code: Optional[str] = None


# ─── Profile ─────────────────────────────────────────────────────────────────

@router.get("/profile")
async def get_profile(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "phone": current_user.phone,
        "full_name": current_user.full_name,
        "date_of_birth": current_user.date_of_birth,
        "gender": current_user.gender,
        "state": current_user.state,
        "district": current_user.district,
        "annual_income": current_user.annual_income,
        "caste_category": current_user.caste_category,
        "aadhaar_verified": current_user.aadhaar_verified,
        "digilocker_linked": current_user.digilocker_linked,
        "pan_number": current_user.pan_number,
    }


@router.put("/profile")
async def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    update_data = {k: v for k, v in payload.dict().items() if v is not None}
    for key, val in update_data.items():
        setattr(current_user, key, val)
    db.add(current_user)
    await db.commit()
    return {"message": "Profile updated", "data": update_data}


# ─── AI Scheme Discovery ─────────────────────────────────────────────────────

@router.post("/query-schemes")
async def query_schemes(
    payload: NLQueryRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Natural language query → RAG-LLM → matched schemes.
    Calls AI Engine microservice.
    """
    citizen_profile = {
        "age": current_user.date_of_birth,
        "gender": current_user.gender,
        "state": current_user.state,
        "annual_income": current_user.annual_income,
        "caste_category": current_user.caste_category,
        "aadhaar_verified": current_user.aadhaar_verified,
    }

    async with httpx.AsyncClient(timeout=90.0) as client:
        try:
            resp = await client.post(
                f"{settings.AI_ENGINE_URL}/api/ai/query-schemes",
                json={
                    "query": payload.query,
                    "language": payload.language,
                    "citizen_profile": citizen_profile,
                }
            )
            resp.raise_for_status()
            return resp.json()
        except httpx.TimeoutException:
            raise HTTPException(504, "AI Engine timed out. Please try again.")
        except httpx.ConnectError:
            raise HTTPException(502, "Cannot connect to AI Engine. Please try again later.")
        except httpx.HTTPStatusError as e:
            detail = f"AI Engine error {e.response.status_code}"
            try:
                body = e.response.json()
                detail = body.get("detail", detail)
            except Exception:
                pass
            raise HTTPException(502, detail)
        except Exception as e:
            raise HTTPException(500, f"Unexpected error: {str(e)}")


# ─── Applications ─────────────────────────────────────────────────────────────

@router.post("/applications")
async def create_application(
    payload: ApplicationCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    from datetime import datetime, timedelta
    app_number = f"YT-{str(uuid.uuid4())[:8].upper()}"
    sla_deadline = datetime.utcnow() + timedelta(hours=settings.SLA_L1_HOURS)

    app = Application(
        id=str(uuid.uuid4()),
        application_number=app_number,
        citizen_id=current_user.id,
        scheme_id=payload.scheme_id,
        form_data=payload.form_data,
        bank_account=payload.bank_account,
        ifsc_code=payload.ifsc_code,
        status=ApplicationStatus.SUBMITTED,
        sla_deadline=sla_deadline,
        current_stage="Submitted",
        current_desk="Document Verification",
        submitted_at=datetime.utcnow(),
    )
    db.add(app)

    # Create initial stage
    stage = ApplicationStage(
        id=str(uuid.uuid4()),
        application_id=app.id,
        stage_number=1,
        stage_name="Application Submitted",
        status="completed",
        started_at=datetime.utcnow(),
        completed_at=datetime.utcnow(),
    )
    db.add(stage)

    # Audit log
    log = AuditLog(
        id=str(uuid.uuid4()),
        application_id=app.id,
        actor_id=current_user.id,
        actor_role=current_user.role.value,
        action="submitted",
        new_status="submitted",
        details={"scheme_id": payload.scheme_id},
    )
    db.add(log)
    await db.commit()

    return {"message": "Application submitted", "application_id": app.id, "application_number": app_number}


@router.get("/applications")
async def get_my_applications(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Application).where(Application.citizen_id == current_user.id)
        .order_by(Application.created_at.desc())
    )
    apps = result.scalars().all()
    return [
        {
            "id": a.id,
            "application_number": a.application_number,
            "scheme_id": a.scheme_id,
            "status": a.status,
            "current_stage": a.current_stage,
            "current_desk": a.current_desk,
            "sla_deadline": a.sla_deadline,
            "sla_breached": a.sla_breached,
            "submitted_at": a.submitted_at,
            "updated_at": a.updated_at,
        }
        for a in apps
    ]


@router.get("/applications/{application_id}/track")
async def track_application(
    application_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Real-time lifecycle tracking — stage-by-stage visibility."""
    result = await db.execute(
        select(Application).where(
            Application.id == application_id,
            Application.citizen_id == current_user.id
        )
    )
    app = result.scalar_one_or_none()
    if not app:
        raise HTTPException(404, "Application not found")

    stages_result = await db.execute(
        select(ApplicationStage)
        .where(ApplicationStage.application_id == application_id)
        .order_by(ApplicationStage.stage_number)
    )
    stages = stages_result.scalars().all()

    return {
        "application_number": app.application_number,
        "status": app.status,
        "current_stage": app.current_stage,
        "current_desk": app.current_desk,
        "sla_deadline": app.sla_deadline,
        "sla_breached": app.sla_breached,
        "escalation_count": app.escalation_count,
        "stages": [
            {
                "stage_number": s.stage_number,
                "stage_name": s.stage_name,
                "status": s.status,
                "desk": s.desk,
                "notes": s.notes,
                "started_at": s.started_at,
                "completed_at": s.completed_at,
            }
            for s in stages
        ],
    }


# ─── Document Upload ─────────────────────────────────────────────────────────

@router.post("/applications/{application_id}/documents")
async def upload_document(
    application_id: str,
    document_type: str,
    file: UploadFile = File(...),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Upload document and trigger OCR + cross-validation asynchronously."""
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:  # 10MB limit
        raise HTTPException(400, "File too large (max 10MB)")

    doc = Document(
        id=str(uuid.uuid4()),
        application_id=application_id,
        citizen_id=current_user.id,
        document_type=document_type,
        file_name=file.filename,
        file_size=len(content),
        mime_type=file.content_type,
        ocr_status="pending",
    )
    db.add(doc)
    await db.commit()

    # Trigger async OCR via AI Engine
    background_tasks.add_task(trigger_ocr, doc.id, content, document_type)

    return {"document_id": doc.id, "message": "Document uploaded. OCR verification in progress.", "ocr_status": "pending"}


async def trigger_ocr(doc_id: str, content: bytes, document_type: str):
    import base64
    async with httpx.AsyncClient(timeout=60.0) as client:
        try:
            await client.post(
                f"{settings.AI_ENGINE_URL}/api/ai/ocr-verify",
                json={
                    "document_id": doc_id,
                    "document_type": document_type,
                    "file_content_b64": base64.b64encode(content).decode(),
                }
            )
        except Exception as e:
            print(f"OCR trigger failed for {doc_id}: {e}")
