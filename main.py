# backend/main.py
"""
BI & Predictive Analytics Platform - FastAPI Entry Point
========================================================
Responsibilities:
- Bootstrap the FastAPI application
- Register all route modules
- Configure CORS for React frontend
- Mount global exception handlers
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import uvicorn
import logging

from app.core.config import settings
from app.core.exceptions import register_exception_handlers
from app.api.routes import prediction

# ─────────────────────────────────────────────
# Logging Configuration
# ─────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────
# Lifespan: Startup & Shutdown Events
# ─────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle application startup and shutdown lifecycle."""
    # ── Startup ──
    logger.info("🚀 BI Platform API starting up...")
    logger.info(f"   Environment : {settings.ENVIRONMENT}")
    logger.info(f"   API Version : {settings.API_VERSION}")
    logger.info(f"   Storage Path: {settings.STORAGE_PATH}")

    # Ensure session storage directory exists
    settings.STORAGE_PATH.mkdir(parents=True, exist_ok=True)
    logger.info("✅ Session storage directory verified.")

    yield  # Application runs here

    # ── Shutdown ──
    logger.info("🛑 BI Platform API shutting down. Cleaning up resources...")


# ─────────────────────────────────────────────
# FastAPI Application Factory
# ─────────────────────────────────────────────
def create_application() -> FastAPI:
    """
    Application factory pattern.
    Returns a fully configured FastAPI instance.
    """
    app = FastAPI(
        title=settings.PROJECT_NAME,
        description=(
            "A state-of-the-art Automated BI & Predictive Analytics Platform. "
            "Supports dynamic data profiling, interactive visualization data, "
            "and AutoML-powered predictions."
        ),
        version=settings.API_VERSION,
        docs_url="/api/docs",
        redoc_url="/api/redoc",
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )

    # ── Middleware ──────────────────────────────
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ── Exception Handlers ──────────────────────
    register_exception_handlers(app)

    # ── API Routers ─────────────────────────────
    # All routes are prefixed with /api/v1 for versioning
    API_PREFIX = f"/api/{settings.API_VERSION}"

    app.include_router(
        prediction.router,
        prefix=f"{API_PREFIX}/predict",
        tags=["🤖 ML Predictions"],
    )

    # ── Health Check ────────────────────────────
    @app.get("/health", tags=["🏥 System"])
    async def health_check():
        """Quick liveness probe for load balancers and monitoring."""
        return {
            "status": "healthy",
            "service": settings.PROJECT_NAME,
            "version": settings.API_VERSION,
            "environment": settings.ENVIRONMENT,
        }

    logger.info("✅ Application factory complete. All routers registered.")
    return app


# ─────────────────────────────────────────────
# App Instance (used by uvicorn)
# ─────────────────────────────────────────────
app = create_application()


# ─────────────────────────────────────────────
# Dev Server Entry Point
# ─────────────────────────────────────────────
if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level="info",
    )