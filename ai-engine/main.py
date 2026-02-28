from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from config import settings
from routers import ai_routes, voice_service

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🧠 YojanaTracker AI Engine starting up...")
    # Pre-load RAG pipeline on startup
    from rag_pipeline import rag_pipeline
    await rag_pipeline.initialize()
    logger.info("✅ RAG pipeline initialized")
    yield
    logger.info("🛑 AI Engine shutting down...")


app = FastAPI(
    title="YojanaTracker AI Engine",
    description="RAG + LLM engine for scheme discovery, OCR verification, and eligibility matching",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ai_routes.router, prefix="/api/ai", tags=["AI"])
app.include_router(voice_service.router, prefix="/api/voice", tags=["Voice"])


@app.get("/health")
async def health():
    return {"status": "healthy", "service": "YojanaTracker AI Engine"}
