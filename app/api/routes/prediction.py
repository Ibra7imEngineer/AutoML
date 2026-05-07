# backend/app/api/routes/prediction.py
"""
AutoML Prediction API Routes
============================
Endpoints for:
- Training AutoML models
- Making predictions
- Managing trained models
"""

import logging
from typing import Optional
from fastapi import APIRouter, File, UploadFile, Form, HTTPException, status
from pydantic import BaseModel
import pandas as pd
import io
import uuid

from app.services import automl_service
from app.core.exceptions import ValidationException, InternalServerException

logger = logging.getLogger(__name__)

# ─────────────────────────────────────────────
# Route Definition
# ─────────────────────────────────────────────
router = APIRouter(prefix="/api/v1/predict", tags=["Prediction"])


# ─────────────────────────────────────────────
# Request/Response Models
# ─────────────────────────────────────────────
class TrainRequest(BaseModel):
    """Request model for training AutoML model."""

    target: str
    task_type: Optional[str] = None  # "classification" or "regression", auto-detect if None
    session_id: Optional[str] = None  # Custom session ID, generated if None
    time_budget: Optional[float] = None  # Minutes for AutoML search

    class Config:
        json_schema_extra = {
            "example": {
                "target": "price",
                "task_type": "regression",
                "session_id": "session_12345",
                "time_budget": 0.1,
            }
        }


class AutoPredictRequest(BaseModel):
    """Request model for running AutoML prediction and forecasting."""

    target_column: str
    prediction_type: str
    date_column: Optional[str] = None
    horizon: Optional[int] = None
    session_id: Optional[str] = None

    class Config:
        json_schema_extra = {
            "example": {
                "target_column": "sales",
                "prediction_type": "forecast",
                "date_column": "order_date",
                "horizon": 30,
                "session_id": "session_12345",
            }
        }


class ModelListResponse(BaseModel):
    """Response model for listing available models."""

    available_models: list
    model_count: int

    class Config:
        json_schema_extra = {
            "example": {
                "available_models": ["session_1_classification", "session_2_regression"],
                "model_count": 2,
            }
        }


class TrainResponse(BaseModel):
    """Response model for training completion."""

    status: str
    model_type: str
    task_type: str
    target: str
    samples: int
    features: int
    model_path: str
    session_id: str

    class Config:
        json_schema_extra = {
            "example": {
                "status": "success",
                "model_type": "RandomForestClassifier",
                "task_type": "classification",
                "target": "churn",
                "samples": 10000,
                "features": 20,
                "model_path": "/path/to/model.pkl",
                "session_id": "session_12345",
            }
        }


# ─────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────


@router.post("/train", response_model=TrainResponse)
async def train_automl_model(
    file: UploadFile = File(..., description="CSV or Excel file for training"),
    target: str = Form(..., description="Target column name"),
    task_type: Optional[str] = Form(None, description="'classification' or 'regression', auto-detect if None"),
    session_id: Optional[str] = Form(None, description="Custom session ID, auto-generated if None"),
    time_budget: Optional[float] = Form(None, description="Time budget in minutes for AutoML search"),
):
    """
    Train an AutoML model on uploaded data.

    **Steps:**
    1. Upload a CSV or Excel file
    2. Specify the target column name
    3. Optionally specify task type (auto-detects if not provided)
    4. PyCaret will automatically search for the best model

    **Returns:**
    - Model metadata (type, task, performance metrics path)
    - Session ID for future predictions
    """
    try:
        # Generate session ID if not provided
        if not session_id:
            session_id = f"session_{uuid.uuid4().hex[:12]}"

        logger.info(f"📥 Received training file: {file.filename} | Session: {session_id}")

        # ── Load file ──
        contents = await file.read()
        if file.filename.endswith(".csv"):
            data = pd.read_csv(io.BytesIO(contents))
        elif file.filename.endswith((".xlsx", ".xls")):
            data = pd.read_excel(io.BytesIO(contents))
        else:
            raise ValidationException("File must be CSV or Excel format.")

        logger.info(f"✅ File loaded | Shape: {data.shape} | Columns: {list(data.columns)}")

        # ── Train model ──
        result = automl_service.train_model(
            data=data,
            target=target,
            task_type=task_type,
            session_id=session_id,
            time_budget=time_budget,
        )

        return TrainResponse(**result)

    except ValidationException as e:
        logger.warning(f"⚠️  Validation error: {str(e)}")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except InternalServerException as e:
        logger.error(f"❌ Internal error: {str(e)}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
    except Exception as e:
        logger.error(f"❌ Unexpected error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected error: {str(e)}",
        )


@router.post("/predict")
async def make_predictions(
    target_column: str = Form(..., description="Target column to predict"),
    prediction_type: str = Form(..., description="Task type: forecast, regression, or classification"),
    file: UploadFile | None = File(None, description="Optional CSV or Excel file for prediction data"),
    date_column: Optional[str] = Form(None, description="Date column for forecasts"),
    horizon: Optional[int] = Form(None, description="Forecast horizon in days (30 or 90)"),
    session_id: Optional[str] = Form(None, description="Optional session ID for an already uploaded dataset"),
):
    """
    Run the AutoML prediction engine.

    **Steps:**
    1. Upload a CSV or Excel file or provide a session ID
    2. Specify the target column and prediction type
    3. Returns forecasts, model insights, feature importance, and chart metadata
    """
    try:
        if file is None and not session_id:
            raise ValidationException("Please upload a dataset file or provide a session_id.")

        logger.info(
            f"📥 AutoML request | target={target_column} | type={prediction_type} | session_id={session_id}"
        )

        if file is not None:
            contents = await file.read()
            if file.filename.endswith(".csv"):
                data = pd.read_csv(io.BytesIO(contents))
            elif file.filename.endswith((".xlsx", ".xls")):
                data = pd.read_excel(io.BytesIO(contents))
            else:
                raise ValidationException("File must be CSV or Excel format.")
        else:
            data = automl_service._load_dataset_from_session(session_id)

        logger.info(f"✅ Prediction data loaded | Shape: {data.shape}")

        result = automl_service.create_prediction_engine(
            data=data,
            target=target_column,
            prediction_type=prediction_type,
            date_column=date_column,
            horizon=horizon,
            session_id=session_id,
        )

        return result

    except ValidationException as e:
        logger.warning(f"⚠️  Validation error: {str(e)}")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except InternalServerException as e:
        logger.error(f"❌ Internal error: {str(e)}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))
    except Exception as e:
        logger.error(f"❌ Unexpected error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected error: {str(e)}",
        )


@router.get("/models", response_model=ModelListResponse)
async def list_trained_models():
    """
    Get list of all trained models in current session.

    **Returns:**
    - List of model keys
    - Total count of available models
    """
    try:
        models = automl_service.get_model_list()
        model_keys = list(models.keys())

        logger.info(f"📊 Listed {len(model_keys)} trained models")

        return ModelListResponse(
            available_models=model_keys,
            model_count=len(model_keys),
        )

    except Exception as e:
        logger.error(f"❌ Error listing models: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error listing models: {str(e)}",
        )


@router.get("/models/disk")
async def list_saved_models():
    """
    Get list of all saved model files on disk.

    **Returns:**
    - List of model file names
    - Total count of saved models
    """
    try:
        saved_models = automl_service.get_available_models_on_disk()

        logger.info(f"💾 Listed {len(saved_models)} saved models on disk")

        return {
            "saved_models": saved_models,
            "count": len(saved_models),
        }

    except Exception as e:
        logger.error(f"❌ Error listing saved models: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error listing saved models: {str(e)}",
        )


@router.get("/health")
async def health_check():
    """Health check endpoint for prediction service."""
    try:
        models = automl_service.get_model_list()
        saved = automl_service.get_available_models_on_disk()

        return {
            "status": "healthy",
            "models_in_memory": len(models),
            "models_on_disk": len(saved),
        }

    except Exception as e:
        logger.error(f"❌ Health check failed: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Prediction service unavailable",
        )
