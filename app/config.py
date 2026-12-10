"""Application configuration loaded from environment variables and `.env`."""

from dataclasses import dataclass
import os
from functools import lru_cache

from dotenv import load_dotenv

load_dotenv()

MAX_UPLOAD_SIZE_BYTES: int = 5 * 1024 * 1024  # 5 MB
DEFAULT_GEMINI_MODEL: str = "gemini-3.5-flash-lite"


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the ATS Matcher service."""

    gemini_api_key: str
    gemini_model: str = DEFAULT_GEMINI_MODEL
    max_upload_size_bytes: int = MAX_UPLOAD_SIZE_BYTES


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings loaded from environment variables."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
    return Settings(
        gemini_api_key=api_key,
        gemini_model=model,
        max_upload_size_bytes=MAX_UPLOAD_SIZE_BYTES,
    )
