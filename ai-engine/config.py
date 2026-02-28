import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional


# Resolve the local ChromaDB path relative to the repo root
_REPO_ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
_DEFAULT_CHROMA_PATH = os.path.join(_REPO_ROOT, "data", "chroma")


class Settings(BaseSettings):
    # ── Google Gemini (optional — leave as default to use local/free mode) ───
    # Supports multiple comma-separated API keys for automatic rotation on quota exceeded
    # Example: "key1,key2,key3" — will try each key sequentially if one hits quota
    GEMINI_API_KEY: str = "your-gemini-api-key-here"
    LLM_MODEL: str = "models/gemini-2.5-flash"
    EMBEDDING_MODEL: str = "models/text-embedding-004"
    
    # ── OpenAI (required for voice services) ─────────────────────────────────
    OPENAI_API_KEY: Optional[str] = None

    # ── ChromaDB ──────────────────────────────────────────────────────────────
    # LOCAL mode (default): PersistentClient using local files — no Docker
    CHROMA_PATH: str = _DEFAULT_CHROMA_PATH
    CHROMA_COLLECTION: str = "yojana_schemes"

    # DOCKER mode: set CHROMA_USE_HTTP=true + CHROMA_HOST/PORT env vars
    CHROMA_USE_HTTP: bool = False
    CHROMA_HOST: str = "localhost"
    CHROMA_PORT: int = 8002

    # ── Local embeddings (sentence-transformers) ──────────────────────────────
    # Used automatically when OPENAI_API_KEY is the default placeholder
    LOCAL_EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"

    # ── Other ─────────────────────────────────────────────────────────────────
    TOP_K_RESULTS: int = 5
    BACKEND_URL: str = "http://localhost:8000"
    REDIS_URL: str = "redis://localhost:6379/0"
    AWS_ACCESS_KEY_ID: Optional[str] = None
    AWS_SECRET_ACCESS_KEY: Optional[str] = None
    AWS_REGION: str = "ap-south-1"

    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(__file__), ".env"),
        case_sensitive=True,
        extra="ignore",
    )

    def get_gemini_api_keys(self) -> list[str]:
        """Parse API keys from comma-separated string."""
        if not self.GEMINI_API_KEY or self.GEMINI_API_KEY == "your-gemini-api-key-here":
            return []
        # Split by comma and strip whitespace
        keys = [k.strip() for k in self.GEMINI_API_KEY.split(",") if k.strip()]
        return keys

    @property
    def local_mode(self) -> bool:
        """True when running fully locally without Gemini API key."""
        return self.GEMINI_API_KEY in ("your-gemini-api-key-here", "", None)


settings = Settings()
