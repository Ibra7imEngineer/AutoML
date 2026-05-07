# backend/app/core/exceptions.py
"""
Custom Exception Handlers
=========================
Centralized exception handling for the application.
"""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
import logging

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────
# Custom Exceptions
# ─────────────────────────────────────────────


class ValidationException(Exception):
    """Raised for validation errors (400)."""

    pass


class AuthenticationException(Exception):
    """Raised for authentication errors (401)."""

    pass


class ForbiddenException(Exception):
    """Raised for authorization errors (403)."""

    pass


class NotFoundException(Exception):
    """Raised when resource not found (404)."""

    pass


class InternalServerException(Exception):
    """Raised for internal server errors (500)."""

    pass


# ─────────────────────────────────────────────
# Exception Handlers
# ─────────────────────────────────────────────


async def validation_exception_handler(request: Request, exc: ValidationException):
    """Handle validation exceptions."""
    logger.warning(f"Validation error: {str(exc)}")
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content={"detail": str(exc), "type": "validation_error"},
    )


async def authentication_exception_handler(request: Request, exc: AuthenticationException):
    """Handle authentication exceptions."""
    logger.warning(f"Authentication error: {str(exc)}")
    return JSONResponse(
        status_code=status.HTTP_401_UNAUTHORIZED,
        content={"detail": str(exc), "type": "authentication_error"},
    )


async def forbidden_exception_handler(request: Request, exc: ForbiddenException):
    """Handle forbidden exceptions."""
    logger.warning(f"Forbidden error: {str(exc)}")
    return JSONResponse(
        status_code=status.HTTP_403_FORBIDDEN,
        content={"detail": str(exc), "type": "forbidden_error"},
    )


async def not_found_exception_handler(request: Request, exc: NotFoundException):
    """Handle not found exceptions."""
    logger.warning(f"Not found error: {str(exc)}")
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content={"detail": str(exc), "type": "not_found_error"},
    )


async def internal_server_exception_handler(request: Request, exc: InternalServerException):
    """Handle internal server exceptions."""
    logger.error(f"Internal server error: {str(exc)}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": str(exc), "type": "internal_server_error"},
    )


# ─────────────────────────────────────────────
# Register Handlers
# ─────────────────────────────────────────────


def register_exception_handlers(app: FastAPI) -> None:
    """Register all exception handlers with the FastAPI app."""
    app.add_exception_handler(ValidationException, validation_exception_handler)
    app.add_exception_handler(AuthenticationException, authentication_exception_handler)
    app.add_exception_handler(ForbiddenException, forbidden_exception_handler)
    app.add_exception_handler(NotFoundException, not_found_exception_handler)
    app.add_exception_handler(InternalServerException, internal_server_exception_handler)
    logger.info("✅ Exception handlers registered")
