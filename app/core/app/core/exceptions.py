# backend/app/core/exceptions.py
"""
Global Exception Handlers
==========================
Provides structured JSON error responses
for all unhandled and custom exceptions.
"""

from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
import logging

logger = logging.getLogger(__name__)


# ── Custom Exception Classes ────────────────────────────────
class FileParsingError(Exception):
    """Raised when an uploaded file cannot be parsed."""
    def __init__(self, message: str):
        self.message = message
        super().__init__(self.message)


class UnsupportedFileTypeError(Exception):
    """Raised when an unsupported file extension is uploaded."""
    def __init__(self, extension: str):
        self.message = f"File type '{extension}' is not supported. Use CSV or Excel."
        super().__init__(self.message)


class SessionNotFoundError(Exception):
    """Raised when a session ID doesn't map to stored data."""
    def __init__(self, session_id: str):
        self.message = f"Session '{session_id}' not found or has expired."
        super().__init__(self.message)


class MLPipelineError(Exception):
    """Raised when the AutoML or forecasting pipeline fails."""
    def __init__(self, message: str):
        self.message = message
        super().__init__(self.message)


# ── Handler Registration ────────────────────────────────────
def register_exception_handlers(app: FastAPI) -> None:
    """Register all custom exception handlers on the FastAPI app."""

    @app.exception_handler(HTTPException)
    async def http_exception_handler(request: Request, exc: HTTPException):
        logger.warning(f"HTTP {exc.status_code} on {request.url}: {exc.detail}")
        return JSONResponse(
            status_code=exc.status_code,
            content={"success": False, "error": exc.detail},
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        logger.warning(f"Validation error on {request.url}: {exc.errors()}")
        return JSONResponse(
            status_code=422,
            content={
                "success": False,
                "error": "Request validation failed.",
                "details": exc.errors(),
            },
        )

    @app.exception_handler(FileParsingError)
    async def file_parsing_handler(request: Request, exc: FileParsingError):
        logger.error(f"File parsing error: {exc.message}")
        return JSONResponse(
            status_code=400,
            content={"success": False, "error": exc.message},
        )

    @app.exception_handler(UnsupportedFileTypeError)
    async def unsupported_file_handler(request: Request, exc: UnsupportedFileTypeError):
        return JSONResponse(
            status_code=415,
            content={"success": False, "error": exc.message},
        )

    @app.exception_handler(SessionNotFoundError)
    async def session_not_found_handler(request: Request, exc: SessionNotFoundError):
        return JSONResponse(
            status_code=404,
            content={"success": False, "error": exc.message},
        )

    @app.exception_handler(MLPipelineError)
    async def ml_pipeline_handler(request: Request, exc: MLPipelineError):
        logger.error(f"ML Pipeline error: {exc.message}")
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": exc.message},
        )

    @app.exception_handler(Exception)
    async def generic_exception_handler(request: Request, exc: Exception):
        logger.critical(f"Unhandled exception on {request.url}: {str(exc)}", exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "error": "An unexpected internal server error occurred.",
            },
        )