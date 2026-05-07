# backend/app/core/__init__.py
"""Core module for configuration and exceptions."""

from app.core.config import settings
from app.core.exceptions import register_exception_handlers

__all__ = ["settings", "register_exception_handlers"]
