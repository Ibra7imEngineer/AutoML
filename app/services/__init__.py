# backend/app/services/__init__.py
"""Services package for AutoML and data processing."""

from app.services.automl_service import automl_service, AutoMLService

__all__ = ["automl_service", "AutoMLService"]
