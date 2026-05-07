# Example: Using the AutoML Prediction Service

This example shows how to use the AutoML Prediction Service with sample data.

## Step 1: Prepare Your Data

Create `training_data.csv`:

```csv
age,income,credit_score,employment_years,salary
25,45000,650,2,50000
35,85000,720,10,95000
45,120000,780,15,140000
28,55000,680,3,60000
50,150000,800,20,180000
```

Create `test_data.csv` (without target column):

```csv
age,income,credit_score,employment_years
26,48000,660,2
36,90000,730,11
46,125000,785,16
```

## Step 2: Train the Model

### Option A: Using Python

```python
import requests

response = requests.post(
    "http://localhost:8000/api/v1/predict/train",
    files={"file": open("training_data.csv", "rb")},
    data={
        "target": "salary",
        "task_type": "regression",
        "time_budget": 0.1
    }
)

result = response.json()
print(f"✅ Model trained: {result['model_type']}")
print(f"   Session ID: {result['session_id']}")
print(f"   Features: {result['features']}")
print(f"   Samples: {result['samples']}")

model_key = f"{result['session_id']}_regression"
```

### Option B: Using cURL

```bash
curl -X POST "http://localhost:8000/api/v1/predict/train" \
  -F "file=@training_data.csv" \
  -F "target=salary" \
  -F "task_type=regression" \
  -F "time_budget=0.1"
```

### Expected Response

```json
{
  "status": "success",
  "model_type": "RandomForestRegressor",
  "task_type": "regression",
  "target": "salary",
  "samples": 5,
  "features": 4,
  "model_path": "/path/to/session_abc123_regression.pkl",
  "session_id": "session_abc123"
}
```

## Step 3: Make Predictions

### Option A: Using Python

```python
import requests
import json

response = requests.post(
    "http://localhost:8000/api/v1/predict/predict",
    files={"file": open("test_data.csv", "rb")},
    data={
        "model_key": model_key
    }
)

predictions = response.json()

print(f"✅ Predictions completed")
print(f"   Model: {predictions['metadata']['model_key']}")
print(f"   Samples: {predictions['metadata']['samples_predicted']}")
print(f"   Prediction Column: {predictions['metadata']['prediction_column']}")

# Display predictions
for i, pred in enumerate(predictions['predictions']):
    print(f"   Sample {i+1} Prediction: ${pred['prediction_value']:,.2f}")
```

### Option B: Using cURL

```bash
curl -X POST "http://localhost:8000/api/v1/predict/predict" \
  -F "file=@test_data.csv" \
  -F "model_key=session_abc123_regression"
```

### Expected Response

```json
{
  "metadata": {
    "model_key": "session_abc123_regression",
    "task_type": "regression",
    "samples_predicted": 3,
    "prediction_column": "prediction_value"
  },
  "predictions": [
    {
      "age": 26,
      "income": 48000,
      "credit_score": 660,
      "employment_years": 2,
      "prediction_value": 52500.75
    },
    {
      "age": 36,
      "income": 90000,
      "credit_score": 730,
      "employment_years": 11,
      "prediction_value": 98750.25
    },
    {
      "age": 46,
      "income": 125000,
      "credit_score": 785,
      "employment_years": 16,
      "prediction_value": 142300.5
    }
  ]
}
```

## Step 4: List Available Models

```python
response = requests.get("http://localhost:8000/api/v1/predict/models")
models = response.json()

print(f"Available models in memory:")
for model in models['available_models']:
    print(f"  - {model}")
```

## Step 5: Check Service Health

```python
response = requests.get("http://localhost:8000/api/v1/predict/health")
health = response.json()

print(f"Service Status: {health['status']}")
print(f"Models in memory: {health['models_in_memory']}")
print(f"Models on disk: {health['models_on_disk']}")
```

---

## Complete Python Script

```python
#!/usr/bin/env python
"""Complete example of using the AutoML Prediction Service."""

import requests
import json

BASE_URL = "http://localhost:8000"

def main():
    print("=" * 60)
    print("AutoML Prediction Service - Example Usage")
    print("=" * 60)

    # Step 1: Train
    print("\n📚 Step 1: Training AutoML Model")
    print("-" * 60)

    with open("training_data.csv", "rb") as f:
        train_response = requests.post(
            f"{BASE_URL}/api/v1/predict/train",
            files={"file": f},
            data={
                "target": "salary",
                "task_type": "regression",
                "time_budget": 0.1
            }
        )

    train_result = train_response.json()
    model_key = f"{train_result['session_id']}_regression"

    print(f"✅ Model Type: {train_result['model_type']}")
    print(f"   Task: {train_result['task_type']}")
    print(f"   Samples: {train_result['samples']}")
    print(f"   Features: {train_result['features']}")
    print(f"   Model Key: {model_key}")

    # Step 2: Predict
    print("\n🔮 Step 2: Making Predictions")
    print("-" * 60)

    with open("test_data.csv", "rb") as f:
        pred_response = requests.post(
            f"{BASE_URL}/api/v1/predict/predict",
            files={"file": f},
            data={"model_key": model_key}
        )

    predictions = pred_response.json()

    print(f"✅ Predictions: {predictions['metadata']['samples_predicted']} samples")
    for i, pred in enumerate(predictions['predictions'], 1):
        print(f"   Sample {i}: ${pred['prediction_value']:,.2f}")

    # Step 3: List Models
    print("\n📊 Step 3: Available Models")
    print("-" * 60)

    models_response = requests.get(f"{BASE_URL}/api/v1/predict/models")
    models_data = models_response.json()

    print(f"✅ Models in memory: {models_data['model_count']}")
    for model in models_data['available_models']:
        print(f"   - {model}")

    # Step 4: Health Check
    print("\n🏥 Step 4: Service Health")
    print("-" * 60)

    health_response = requests.get(f"{BASE_URL}/api/v1/predict/health")
    health = health_response.json()

    print(f"✅ Status: {health['status']}")
    print(f"   Models in memory: {health['models_in_memory']}")
    print(f"   Models on disk: {health['models_on_disk']}")

    print("\n" + "=" * 60)
    print("✨ All steps completed successfully!")
    print("=" * 60)

if __name__ == "__main__":
    main()
```

---

## Classification Example

For classification tasks (e.g., predicting customer churn):

```python
# Training
response = requests.post(
    "http://localhost:8000/api/v1/predict/train",
    files={"file": open("churn_data.csv", "rb")},
    data={
        "target": "churn",  # Binary: Yes/No
        "task_type": "classification",
        "time_budget": 0.1
    }
)

# The service will automatically select algorithms optimized for classification
# (Logistic Regression, Random Forest Classifier, XGBoost Classifier, etc.)
```

---

## Tips & Tricks

### 1. Auto-detect Task Type

You don't need to specify `task_type` if you're unsure:

```python
data = {
    "target": "salary",
    # task_type is optional - will auto-detect as regression
}
```

### 2. Increase Time Budget for Better Models

More time = potentially better accuracy:

```python
data = {
    "target": "price",
    "time_budget": 1.0  # 1 minute instead of default 0.05
}
```

### 3. Custom Session ID

Use meaningful session IDs for tracking:

```python
data = {
    "target": "salary",
    "session_id": "experiment_2024_05_06_v1"  # Custom ID
}
```

---

## Troubleshooting

### Error: "File must be CSV or Excel format"

- Ensure your file is `.csv` or `.xlsx`
- Check file encoding (UTF-8 recommended)

### Error: "Target column not found"

- Verify the exact column name matches (case-sensitive)
- Check that column exists in the uploaded file

### Error: "Model not found"

- Ensure you're using the correct `model_key` from training response
- Verify the session is still active (models are in-memory)

### Service is slow

- Reduce `time_budget` to train faster
- Use smaller datasets for testing
- Consider sampling large datasets

---

See [AUTOML_SERVICE.md](AUTOML_SERVICE.md) for complete API documentation.
