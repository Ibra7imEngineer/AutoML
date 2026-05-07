# AutoML Prediction Service Documentation

## Overview

The AutoML Prediction Service provides a complete, production-ready interface for automated machine learning using **PyCaret**. It enables you to:

✨ **Train** AutoML models automatically (classification & regression)
🔮 **Predict** on new data using trained models
💾 **Persist** models to disk for later use
📊 **Manage** multiple models in memory and on disk

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                  FastAPI Routes                         │
│  (app/api/routes/prediction.py)                         │
│  - POST /api/v1/predict/train                           │
│  - POST /api/v1/predict/predict                         │
│  - GET /api/v1/predict/models                           │
│  - GET /api/v1/predict/models/disk                      │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│            AutoML Service Layer                         │
│     (app/services/automl_service.py)                    │
│     - AutoMLService (core logic)                        │
│     - PyCaret integration                               │
│     - Model persistence                                 │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│              PyCaret Library                            │
│  (Classification & Regression AutoML)                   │
└─────────────────────────────────────────────────────────┘
```

---

## API Endpoints

### 1. Train AutoML Model

**POST** `/api/v1/predict/train`

Train a new AutoML model on uploaded data.

#### Request

```bash
curl -X POST "http://localhost:8000/api/v1/predict/train" \
  -F "file=@data.csv" \
  -F "target=price" \
  -F "task_type=regression" \
  -F "time_budget=0.1"
```

#### Form Parameters

| Parameter     | Type   | Required | Description                                                     |
| ------------- | ------ | -------- | --------------------------------------------------------------- |
| `file`        | File   | ✅       | CSV or Excel file for training                                  |
| `target`      | string | ✅       | Target column name                                              |
| `task_type`   | string | ❌       | `"classification"` or `"regression"` (auto-detected if omitted) |
| `session_id`  | string | ❌       | Custom session ID (auto-generated if omitted)                   |
| `time_budget` | float  | ❌       | Time budget in minutes for AutoML search (default: 0.05)        |

#### Response

```json
{
  "status": "success",
  "model_type": "RandomForestRegressor",
  "task_type": "regression",
  "target": "price",
  "samples": 10000,
  "features": 20,
  "model_path": "/path/to/session_abc123_regression.pkl",
  "session_id": "session_abc123"
}
```

---

### 2. Make Predictions

**POST** `/api/v1/predict/predict`

Generate predictions on new data using a trained model.

#### Request

```bash
curl -X POST "http://localhost:8000/api/v1/predict/predict" \
  -F "file=@test_data.csv" \
  -F "model_key=session_abc123_regression"
```

#### Form Parameters

| Parameter   | Type   | Required | Description                                |
| ----------- | ------ | -------- | ------------------------------------------ |
| `file`      | File   | ✅       | CSV or Excel file with features to predict |
| `model_key` | string | ✅       | Model key from training response           |

#### Response

```json
{
  "metadata": {
    "model_key": "session_abc123_regression",
    "task_type": "regression",
    "samples_predicted": 100,
    "prediction_column": "prediction_value"
  },
  "predictions": [
    {
      "feature_1": 10.5,
      "feature_2": 20.3,
      "...": "...",
      "prediction_value": 45678.90
    },
    ...
  ]
}
```

---

### 3. List Trained Models (In Memory)

**GET** `/api/v1/predict/models`

Get all models trained in the current session.

#### Response

```json
{
  "available_models": [
    "session_abc123_regression",
    "session_xyz789_classification"
  ],
  "model_count": 2
}
```

---

### 4. List Saved Models (On Disk)

**GET** `/api/v1/predict/models/disk`

Get all model files saved to disk.

#### Response

```json
{
  "saved_models": [
    "session_abc123_regression.pkl",
    "session_xyz789_classification.pkl"
  ],
  "count": 2
}
```

---

### 5. Health Check

**GET** `/api/v1/predict/health`

Check service status and model availability.

#### Response

```json
{
  "status": "healthy",
  "models_in_memory": 2,
  "models_on_disk": 2
}
```

---

## Usage Examples

### Python Client Example

```python
import requests
import pandas as pd

BASE_URL = "http://localhost:8000"

# 1. Train a model
with open("training_data.csv", "rb") as f:
    files = {"file": f}
    data = {
        "target": "salary",
        "task_type": "regression",
        "time_budget": 0.1
    }
    response = requests.post(f"{BASE_URL}/api/v1/predict/train", files=files, data=data)

training_result = response.json()
model_key = training_result["session_id"] + "_regression"
print(f"Model trained: {training_result['model_type']}")

# 2. Make predictions
with open("test_data.csv", "rb") as f:
    files = {"file": f}
    data = {"model_key": model_key}
    response = requests.post(f"{BASE_URL}/api/v1/predict/predict", files=files, data=data)

predictions = response.json()
print(f"Predicted {predictions['metadata']['samples_predicted']} samples")

# 3. Get available models
response = requests.get(f"{BASE_URL}/api/v1/predict/models")
models = response.json()
print(f"Available models: {models['available_models']}")
```

---

## Configuration

Settings are configured in [app/core/config.py](app/core/config.py):

```python
# AutoML Settings
PYCARET_BUDGET_TIME: float = 0.05   # Minutes for AutoML search
PROPHET_FORECAST_PERIODS: int = 30  # (For future forecasting)

# Storage
STORAGE_PATH: Path = ...  # Where models are saved
MAX_UPLOAD_SIZE_MB: int = 50
```

### Environment Variables

Create a `.env` file:

```
ENVIRONMENT=development
DEBUG=True
PYCARET_BUDGET_TIME=0.1
```

---

## File Structure

```
app/
├── core/
│   ├── config.py           # Configuration
│   ├── exceptions.py       # Exception handlers
│   └── __init__.py
├── services/
│   ├── automl_service.py   # ⭐ Core AutoML logic
│   └── __init__.py
├── api/
│   ├── routes/
│   │   ├── prediction.py   # ⭐ Prediction endpoints
│   │   └── __init__.py
│   └── __init__.py
├── storage/
│   └── sessions/           # Models saved here
└── Dashboard.jsx           # React frontend

main.py                      # FastAPI app entry point
```

---

## Key Features

### 🤖 Automatic Model Selection

- Compares multiple algorithms (Random Forest, XGBoost, Neural Networks, etc.)
- Selects best model based on AUC (classification) or R² (regression)
- Respects time budget constraints

### 📊 Task Type Auto-Detection

- Analyzes target column
- Automatically chooses classification or regression
- Can be overridden manually

### 💾 Model Persistence

- Models saved as pickle files
- Can be loaded later for predictions
- Path returned in training response

### 🔄 Session Management

- Each training session gets a unique ID
- Multiple models can coexist in memory
- Independent model namespacing

---

## Error Handling

The service returns descriptive errors:

```json
{
  "detail": "Target column 'invalid_column' not found.",
  "type": "validation_error"
}
```

### Status Codes

| Code | Meaning                        |
| ---- | ------------------------------ |
| 200  | Success                        |
| 400  | Bad request (validation error) |
| 500  | Internal server error          |
| 503  | Service unavailable            |

---

## Performance Considerations

1. **Time Budget**: Lower values = faster but potentially worse models
   - `0.05` = ~3 seconds (default)
   - `0.1` = ~6 seconds
   - `1.0` = ~60 seconds

2. **Data Size**: Works best with <1M rows
   - Larger datasets may require sampling

3. **Memory**: Models are cached in memory
   - Use `/models` endpoint to check what's loaded

---

## Next Steps

1. **Test the API**: Use provided curl examples
2. **Integrate with frontend**: Connect React Dashboard
3. **Monitor performance**: Check logs and health endpoint
4. **Deploy**: Use Docker (see docker-compose.yml)

---

## Support

For issues or questions:

- Check service logs: `tail -f app.log`
- Test health: `GET /api/v1/predict/health`
- Verify models exist: `GET /api/v1/predict/models/disk`
