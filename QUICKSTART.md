# 🚀 Quick Start Guide - AutoML Prediction Service

## Prerequisites

✅ Python 3.8+
✅ FastAPI & Uvicorn (already in requirements.txt)
✅ PyCaret (already in requirements.txt)
✅ pandas (already in requirements.txt)

## Installation

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

Or if you prefer:

```bash
pip install fastapi uvicorn pycaret pandas openpyxl
```

### 2. Verify Installation

```bash
python -c "import pycaret; print(f'✅ PyCaret {pycaret.__version__} installed')"
python -c "import fastapi; print(f'✅ FastAPI {fastapi.__version__} installed')"
python -c "import pandas; print(f'✅ pandas {pandas.__version__} installed')"
```

## Starting the Service

### From Command Line

```bash
# Navigate to project root
cd path/to/your/project

# Start the FastAPI server
python main.py

# Or directly with uvicorn
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### Expected Output

```
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
INFO:     Started server process [12345]
INFO:     Application startup complete
🚀 BI Platform API starting up...
   Environment : development
   API Version : v1
   Storage Path: /path/to/storage
✅ Session storage directory verified.
```

## Accessing the API

### 1. API Documentation (Swagger UI)

Open in browser: **http://localhost:8000/docs**

You'll see:

- All endpoints with descriptions
- Try-it-out interface for testing
- Request/response schemas

### 2. Alternative Documentation (ReDoc)

Open in browser: **http://localhost:8000/redoc**

### 3. Health Check

```bash
curl http://localhost:8000/api/v1/predict/health
```

Should return:

```json
{
  "status": "healthy",
  "models_in_memory": 0,
  "models_on_disk": 0
}
```

## Testing the Service

### Quick Test with cURL

#### Step 1: Create Test Data

```bash
# training_data.csv
cat > training_data.csv << 'EOF'
age,income,credit_score,employment_years,salary
25,45000,650,2,50000
35,85000,720,10,95000
45,120000,780,15,140000
28,55000,680,3,60000
50,150000,800,20,180000
55,160000,810,22,190000
EOF
```

#### Step 2: Train Model

```bash
curl -X POST "http://localhost:8000/api/v1/predict/train" \
  -F "file=@training_data.csv" \
  -F "target=salary" \
  -F "task_type=regression" \
  -F "time_budget=0.1"
```

Save the `session_id` from response, e.g., `session_abc123`

#### Step 3: Create Prediction Data

```bash
# test_data.csv (without target column)
cat > test_data.csv << 'EOF'
age,income,credit_score,employment_years
26,48000,660,2
36,90000,730,11
46,125000,785,16
EOF
```

#### Step 4: Make Predictions

```bash
curl -X POST "http://localhost:8000/api/v1/predict/predict" \
  -F "file=@test_data.csv" \
  -F "model_key=session_abc123_regression"
```

You should see predictions like:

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

#### Step 5: List Models

```bash
curl http://localhost:8000/api/v1/predict/models
```

## Using Python for Testing

```python
import requests
import pandas as pd

BASE_URL = "http://localhost:8000"

# Create test data
df = pd.DataFrame({
    'age': [25, 35, 45, 28, 50],
    'income': [45000, 85000, 120000, 55000, 150000],
    'credit_score': [650, 720, 780, 680, 800],
    'employment_years': [2, 10, 15, 3, 20],
    'salary': [50000, 95000, 140000, 60000, 180000]
})

df.to_csv('train.csv', index=False)

# Train
with open('train.csv', 'rb') as f:
    resp = requests.post(
        f"{BASE_URL}/api/v1/predict/train",
        files={'file': f},
        data={'target': 'salary'}
    )
print("Train Response:", resp.json())
session_id = resp.json()['session_id']

# Predict
test_df = pd.DataFrame({
    'age': [30, 40],
    'income': [60000, 100000],
    'credit_score': [700, 750],
    'employment_years': [5, 12]
})

test_df.to_csv('test.csv', index=False)

with open('test.csv', 'rb') as f:
    resp = requests.post(
        f"{BASE_URL}/api/v1/predict/predict",
        files={'file': f},
        data={'model_key': f'{session_id}_regression'}
    )
print("Predictions:", resp.json())
```

## Project Structure

```
.
├── main.py                          # FastAPI entry point ✨
├── requirements.txt                 # Dependencies
├── app/
│   ├── __init__.py
│   ├── core/
│   │   ├── config.py               # Configuration
│   │   ├── exceptions.py           # Exception handlers
│   │   └── __init__.py
│   ├── services/
│   │   ├── automl_service.py       # ⭐ AutoML Core Logic
│   │   └── __init__.py
│   ├── api/
│   │   ├── routes/
│   │   │   ├── prediction.py       # ⭐ Prediction Endpoints
│   │   │   └── __init__.py
│   │   └── __init__.py
│   └── storage/
│       └── sessions/                # Models saved here
├── AUTOML_SERVICE.md               # Full API Documentation
├── AUTOML_EXAMPLES.md              # Usage Examples
└── QUICKSTART.md                   # This file
```

## Debugging

### Enable Debug Logging

Set in your environment:

```bash
export ENVIRONMENT=development
export DEBUG=True
```

### Check Logs

```bash
# View application logs
tail -f app.log

# Or check stdout
# Logs appear directly in terminal where server is running
```

### Common Issues

| Issue                          | Solution                                                     |
| ------------------------------ | ------------------------------------------------------------ |
| Port 8000 already in use       | `uvicorn main:app --port 8001`                               |
| Module not found errors        | `pip install -r requirements.txt`                            |
| PyCaret slow on first run      | First import takes time (normal), subsequent runs are cached |
| Memory issues with large files | Use sampling or break into batches                           |

## Next Steps

1. 📖 **Read Full Documentation**: [AUTOML_SERVICE.md](AUTOML_SERVICE.md)
2. 🔧 **Explore Examples**: [AUTOML_EXAMPLES.md](AUTOML_EXAMPLES.md)
3. 🧪 **Test with Your Data**: Replace test data with your own CSVs
4. 🎨 **Integrate with Frontend**: Connect React Dashboard to endpoints
5. 🐳 **Deploy with Docker**: Use docker-compose.yml for production

## API Endpoints Summary

| Method | Endpoint                      | Purpose                |
| ------ | ----------------------------- | ---------------------- |
| POST   | `/api/v1/predict/train`       | Train new AutoML model |
| POST   | `/api/v1/predict/predict`     | Make predictions       |
| GET    | `/api/v1/predict/models`      | List in-memory models  |
| GET    | `/api/v1/predict/models/disk` | List saved models      |
| GET    | `/api/v1/predict/health`      | Service health check   |

## Documentation Hierarchy

1. **QUICKSTART.md** (this file) - Get started in 5 minutes
2. **AUTOML_SERVICE.md** - Complete API reference
3. **AUTOML_EXAMPLES.md** - Code examples and tutorials

## Support Resources

- 📚 [PyCaret Documentation](https://pycaret.org/)
- 🚀 [FastAPI Documentation](https://fastapi.tiangolo.com/)
- 🐼 [Pandas Documentation](https://pandas.pydata.org/)
- 📝 [API Swagger Docs](http://localhost:8000/docs) (when running)

---

**🎉 You're ready to start building!**

Start the server and open http://localhost:8000/docs to see your API.
