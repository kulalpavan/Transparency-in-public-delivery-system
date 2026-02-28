from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from contextlib import asynccontextmanager
import logging

from .config import settings
from .database import engine, Base
from .routers import auth, citizen, schemes, applications, officer, admin, notifications, sla, fund_transparency, service_failures

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("🚀 YojanaTracker Backend starting up...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("✅ Database tables created/verified")
    yield
    # Shutdown
    logger.info("🛑 YojanaTracker Backend shutting down...")


app = FastAPI(
    title="YojanaTracker API",
    description="AI-powered welfare delivery platform — transparent, fast, corruption-proof",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(citizen.router, prefix="/api/citizen", tags=["Citizen"])
app.include_router(schemes.router, prefix="/api/schemes", tags=["Schemes"])
app.include_router(applications.router, prefix="/api/applications", tags=["Applications"])
app.include_router(officer.router, prefix="/api/officer", tags=["Officer"])
app.include_router(admin.router, prefix="/api/admin", tags=["Admin"])
app.include_router(notifications.router, prefix="/api/notifications", tags=["Notifications"])
app.include_router(sla.router, prefix="/api/sla", tags=["SLA"])
app.include_router(fund_transparency.router, prefix="/api/funds", tags=["Fund Transparency"])
app.include_router(service_failures.router, prefix="/api/failures", tags=["Service Failures"])


@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "YojanaTracker Backend", "version": "1.0.0"}


@app.get("/")
async def root():
    return {
        "message": "YojanaTracker API — Making welfare delivery transparent, fast, and corruption-proof",
        "docs": "/docs",
        "version": "1.0.0"
    }
