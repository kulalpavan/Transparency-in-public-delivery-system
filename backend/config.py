from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional


class Settings(BaseSettings):
    # App
    APP_NAME: str = "YojanaTracker"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Database (defaults to SQLite for local dev; set DATABASE_URL env var for PostgreSQL)
    DATABASE_URL: str = "sqlite+aiosqlite:///./yojanatracker.db"

    # Redis (optional)
    REDIS_URL: str = "redis://localhost:6379/0"

    # JWT
    JWT_SECRET: str = "super-secret-jwt-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440  # 24 hours

    # External APIs
    AI_ENGINE_URL: str = "http://localhost:8002"
    MYSCHEME_API_URL: str = "https://api.myscheme.gov.in/schemes"
    DIGILOCKER_CLIENT_ID: Optional[str] = None
    DIGILOCKER_CLIENT_SECRET: Optional[str] = None
    AADHAAR_API_KEY: Optional[str] = None

    # SMS/WhatsApp
    MSG91_AUTH_KEY: Optional[str] = None
    MSG91_SENDER_ID: str = "YOJTRC"
    WHATSAPP_API_URL: Optional[str] = None

    # AWS S3
    AWS_ACCESS_KEY_ID: Optional[str] = None
    AWS_SECRET_ACCESS_KEY: Optional[str] = None
    AWS_REGION: str = "ap-south-1"
    AWS_S3_BUCKET: str = "yojana-tracker-docs"

    # CORS
    FRONTEND_URL: str = "http://localhost:3000"

    # SLA (in hours)
    SLA_L1_HOURS: int = 48      # Officer review
    SLA_L2_HOURS: int = 120     # Supervisor
    SLA_L3_HOURS: int = 240     # District Officer
    SLA_L4_HOURS: int = 480     # Secretary

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=True)


settings = Settings()
