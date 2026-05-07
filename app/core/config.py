# backend/app/core/config.py
"""
Centralized Application Configuration
======================================
Uses Pydantic BaseSettings for type-safe,
environment-variable-driven configuration.
"""

from pydantic_settings import BaseSettings
from pathlib import Path
from typing import List


class Settings(BaseSettings):
    """All application settings with sensible defaults."""

    # ── App Identity ────────────────────────────
    PROJECT_NAME: str = "Automated BI & Predictive Analytics Platform"
    API_VERSION: str = "v1"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # ── Server ──────────────────────────────────
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    # ── CORS ────────────────────────────────────
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:5173",   # Vite dev server
        "http://localhost:3000",   # Alt React port
    ]

    # ── Storage ─────────────────────────────────
    # Resolved to an absolute path from project root
    STORAGE_PATH: Path = Path(__file__).resolve().parents[2] / "app" / "storage" / "sessions"

    # ── ML Settings ─────────────────────────────
    PYCARET_BUDGET_TIME: float = 0.05   # Minutes for AutoML search
    PROPHET_FORECAST_PERIODS: int = 30  # Default future periods

    # ── File Upload Limits ───────────────────────
    MAX_UPLOAD_SIZE_MB: int = 50
    ALLOWED_EXTENSIONS: List[str] = [".csv", ".xlsx", ".xls"]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = True


# Singleton instance used across the app
settings = Settings()