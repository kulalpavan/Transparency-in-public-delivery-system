from fastapi import APIRouter, Depends
from ..database import get_db
router = APIRouter()

@router.get("/")
async def list_applications():
    return {"message": "Use /citizen/applications for citizen applications or /officer/queue for officer queue"}
