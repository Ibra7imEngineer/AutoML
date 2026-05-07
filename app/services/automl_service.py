# backend/app/services/automl_service.py
"""
AutoML Prediction Service using PyCaret
========================================
Provides high-level interface for:
- Training AutoML models
- Making predictions
- Model persistence and loading
- Handling classification and regression tasks
"""

import logging
from pathlib import Path
from typing import Optional, Dict, Any, Tuple, List
import pickle

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import f1_score, r2_score
from sklearn.preprocessing import LabelEncoder

from app.core.config import settings
from app.core.exceptions import ValidationException, InternalServerException

logger = logging.getLogger(__name__)

PYCARET_AVAILABLE = True
PROPHET_AVAILABLE = True
try:
    from prophet import Prophet
except Exception as exc:
    PROPHET_AVAILABLE = False
    logger.warning("Prophet import failed, fallback forecasting will be used. %s", exc)

try:
    from pycaret.classification import setup as setup_classification
    from pycaret.classification import compare_models as compare_classification
    from pycaret.classification import predict_model as predict_classification
    from pycaret.classification import tune_model as tune_classification
    from pycaret.regression import setup as setup_regression
    from pycaret.regression import compare_models as compare_regression
    from pycaret.regression import predict_model as predict_regression
    from pycaret.regression import tune_model as tune_regression
    from pycaret.classification import load_model as load_classification
    from pycaret.regression import load_model as load_regression
except Exception as exc:
    PYCARET_AVAILABLE = False
    logger.warning("PyCaret import failed, using scikit-learn fallback. %s", exc)


class AutoMLService:
    """High-level AutoML service wrapper around PyCaret."""

    def __init__(self):
        """Initialize AutoML service."""
        self.models_path = settings.STORAGE_PATH / "automl_models"
        self.datasets_path = settings.STORAGE_PATH / "datasets"
        self.models_path.mkdir(parents=True, exist_ok=True)
        self.datasets_path.mkdir(parents=True, exist_ok=True)
        self.trained_models = {}

    def _get_task_type(self, data: pd.DataFrame, target: str) -> str:
        """
        Infer whether this is a classification or regression task.

        Args:
            data: Input dataframe
            target: Target column name

        Returns:
            "classification" or "regression"
        """
        if target not in data.columns:
            raise ValidationException(f"Target column '{target}' not found in data.")

        # Simple heuristic: if target has < 20 unique values and is categorical/integer,
        # treat as classification
        unique_count = data[target].nunique()
        if unique_count < 20 and (data[target].dtype == "object" or data[target].dtype in ["int64", "int32"]):
            return "classification"
        return "regression"

    def _get_date_column(self, data: pd.DataFrame, date_column: Optional[str] = None) -> str:
        if date_column:
            if date_column not in data.columns:
                raise ValidationException(f"Date column '{date_column}' not found in data.")
            return date_column

        datetime_columns = [
            col
            for col in data.columns
            if np.issubdtype(data[col].dtype, np.datetime64)
        ]
        if datetime_columns:
            return datetime_columns[0]

        for col in data.columns:
            try:
                pd.to_datetime(data[col], errors="raise")
                return col
            except Exception:
                continue

        raise ValidationException(
            "No datetime column found. Please provide a valid date_column for forecasting."
        )

    def _validate_data(self, data: pd.DataFrame, target: str) -> None:
        if data.empty:
            raise ValidationException("Input dataset is empty.")
        if target not in data.columns:
            raise ValidationException(f"Target column '{target}' not found in the dataset.")

    def _extract_feature_importance(self, model: Any, feature_names: List[str]) -> List[Dict[str, Any]]:
        estimator = model
        if hasattr(model, "steps"):
            estimator = model.steps[-1][1]

        importance_values = None
        if hasattr(estimator, "feature_importances_"):
            importance_values = np.array(estimator.feature_importances_)
        elif hasattr(estimator, "coef_"):
            coef = estimator.coef_
            importance_values = np.abs(coef.mean(axis=0)) if coef.ndim > 1 else np.abs(coef)

        if importance_values is None or len(importance_values) != len(feature_names):
            return []

        return sorted(
            [
                {"feature": feature, "importance": float(value)}
                for feature, value in zip(feature_names, importance_values)
            ],
            key=lambda item: item["importance"],
            reverse=True,
        )[:12]

    def _safe_r2(self, y_true: np.ndarray, y_pred: np.ndarray) -> float:
        try:
            return float(r2_score(y_true, y_pred))
        except Exception:
            return 0.0

    def _safe_f1(self, y_true: np.ndarray, y_pred: np.ndarray) -> float:
        try:
            return float(f1_score(y_true, y_pred, average="weighted", zero_division=0))
        except Exception:
            return 0.0

    def _build_forecast_chart(self, training: pd.DataFrame, forecast: pd.DataFrame, target: str, date_column: str) -> Dict[str, Any]:
        actual_x = training[date_column].dt.strftime("%Y-%m-%d").tolist()
        actual_y = training[target].tolist()
        forecast_x = forecast["ds"].dt.strftime("%Y-%m-%d").tolist()

        return {
            "data": [
                {
                    "name": "Actual",
                    "type": "scatter",
                    "mode": "lines+markers",
                    "x": actual_x,
                    "y": actual_y,
                    "line": {"color": "#38bdf8", "width": 2},
                },
                {
                    "name": "Forecast",
                    "type": "scatter",
                    "mode": "lines",
                    "x": forecast_x,
                    "y": forecast["yhat"].tolist(),
                    "line": {"color": "#22c55e", "width": 3, "dash": "dash"},
                },
                {
                    "name": "Upper Bound",
                    "type": "scatter",
                    "x": forecast_x,
                    "y": forecast["yhat_upper"].tolist(),
                    "fill": "none",
                    "line": {"width": 0},
                    "showlegend": False,
                },
                {
                    "name": "Lower Bound",
                    "type": "scatter",
                    "x": forecast_x,
                    "y": forecast["yhat_lower"].tolist(),
                    "fill": "tonexty",
                    "fillcolor": "rgba(34, 197, 94, 0.12)",
                    "line": {"width": 0},
                    "showlegend": False,
                },
            ],
            "layout": {
                "title": f"Forecast for {target}",
                "xaxis": {"title": date_column},
                "yaxis": {"title": target},
                "margin": {"t": 36, "r": 16, "l": 44, "b": 40},
            },
        }

    def _build_regression_chart(self, actual: np.ndarray, predicted: np.ndarray, index: List[Any], target: str) -> Dict[str, Any]:
        x = [str(item) for item in index]
        return {
            "data": [
                {
                    "name": "Actual",
                    "type": "scatter",
                    "mode": "lines+markers",
                    "x": x,
                    "y": actual.tolist(),
                    "line": {"color": "#38bdf8", "width": 2},
                },
                {
                    "name": "Predicted",
                    "type": "scatter",
                    "mode": "lines",
                    "x": x,
                    "y": predicted.tolist(),
                    "line": {"color": "#22c55e", "width": 3, "dash": "dash"},
                },
            ],
            "layout": {
                "title": f"Regression prediction for {target}",
                "xaxis": {"title": "Index"},
                "yaxis": {"title": target},
                "margin": {"t": 36, "r": 16, "l": 44, "b": 40},
            },
        }

    def _build_classification_chart(self, predictions: pd.Series) -> Dict[str, Any]:
        counts = predictions.value_counts().reset_index()
        counts.columns = ["label", "count"]
        return {
            "data": [
                {
                    "name": "Predicted count",
                    "type": "bar",
                    "x": counts["label"].astype(str).tolist(),
                    "y": counts["count"].tolist(),
                    "marker": {"color": "#22c55e"},
                }
            ],
            "layout": {
                "title": "Predicted label distribution",
                "xaxis": {"title": "Predicted label"},
                "yaxis": {"title": "Count"},
                "margin": {"t": 36, "r": 16, "l": 44, "b": 40},
            },
        }

    def _format_summary(self, prediction_type: str, target: str, stats: Dict[str, Any]) -> str:
        if prediction_type == "forecast":
            direction = "increase" if stats["pct_change"] > 0 else "decrease" if stats["pct_change"] < 0 else "remain stable"
            return (
                f"The model predicts a {abs(stats['pct_change']):.1f}% {direction} in {target} "
                f"over the next {stats['horizon']} days."
            )

        if prediction_type == "classification":
            return (
                f"The classifier predicts '{stats['majority_class']}' for {stats['majority_pct']:.0f}% of the sample, "
                f"with an estimated F1 of {stats['f1_score']:.2f}."
            )

        return (
            f"The regression model forecasts an average {target} of {stats['average_prediction']:.2f}. "
            f"Model R2 is {stats['r2_score']:.2f}."
        )

    def _format_feature_importance(self, model: Any, data: pd.DataFrame, target: str) -> List[Dict[str, Any]]:
        feature_names = [col for col in data.columns if col != target]
        return self._extract_feature_importance(model, feature_names)

    def _encode_target(self, y: pd.Series) -> Tuple[np.ndarray, Optional[LabelEncoder]]:
        encoder = None
        if y.dtype == "object" or y.dtype.name == "category":
            encoder = LabelEncoder()
            y = encoder.fit_transform(y.astype(str))
        else:
            try:
                y = y.to_numpy(dtype=float)
            except Exception:
                encoder = LabelEncoder()
                y = encoder.fit_transform(y.astype(str))
        return y, encoder

    def _prepare_features(
        self,
        data: pd.DataFrame,
        target: Optional[str] = None,
        feature_columns: Optional[List[str]] = None,
    ) -> Tuple[pd.DataFrame, List[str]]:
        if target and target in data.columns:
            data = data.drop(columns=[target])

        df = pd.get_dummies(data, drop_first=True).fillna(0)
        if feature_columns:
            for col in feature_columns:
                if col not in df.columns:
                    df[col] = 0
            df = df.reindex(columns=feature_columns, fill_value=0)

        if df.empty:
            raise ValidationException("No valid features available after encoding.")

        return df, list(df.columns)

    def _train_sklearn_model(
        self,
        data: pd.DataFrame,
        target: str,
        prediction_type: str,
    ) -> Tuple[Any, pd.DataFrame, np.ndarray, Optional[LabelEncoder], List[str]]:
        self._validate_data(data, target)

        X, feature_columns = self._prepare_features(data, target)
        y, target_encoder = self._encode_target(data[target])

        if prediction_type == "classification":
            model = RandomForestClassifier(n_estimators=100, random_state=42)
        else:
            model = RandomForestRegressor(n_estimators=100, random_state=42)

        model.fit(X, y)
        return model, X, y, target_encoder, feature_columns

    def _load_dataset_from_session(self, session_id: str) -> pd.DataFrame:
        if not session_id:
            raise ValidationException("Session ID is required when no file is uploaded.")

        candidates = list(settings.STORAGE_PATH.rglob(f"{session_id}.*"))
        if not candidates:
            raise ValidationException(f"No stored dataset found for session '{session_id}'.")

        dataset_path = candidates[0]
        if dataset_path.suffix.lower() == ".csv":
            return pd.read_csv(dataset_path)
        if dataset_path.suffix.lower() in [".xlsx", ".xls"]:
            return pd.read_excel(dataset_path)
        if dataset_path.suffix.lower() == ".parquet":
            return pd.read_parquet(dataset_path)

        raise ValidationException(f"Unsupported stored dataset type: {dataset_path.suffix}")

    def forecast_time_series(
        self,
        data: pd.DataFrame,
        target: str,
        date_column: Optional[str] = None,
        periods: Optional[int] = None,
    ) -> Dict[str, Any]:
        self._validate_data(data, target)
        date_column = self._get_date_column(data, date_column)

        time_series = data[[date_column, target]].copy().dropna()
        time_series[date_column] = pd.to_datetime(time_series[date_column], errors="coerce")
        time_series = time_series.dropna(subset=[date_column, target])
        if time_series.empty:
            raise ValidationException("Filtered time-series dataset is empty after dropping missing values.")

        time_series = time_series.sort_values(date_column)
        time_series[target] = pd.to_numeric(time_series[target], errors="coerce")
        time_series = time_series.dropna(subset=[target])
        if time_series.empty:
            raise ValidationException("Target column could not be converted to numeric values for forecasting.")

        periods = int(periods or settings.PROPHET_FORECAST_PERIODS)
        logger.info(f"📈 Starting Prophet forecast | target={target} | date={date_column} | periods={periods}")

        prophet_df = time_series.rename(columns={date_column: "ds", target: "y"})
        if PROPHET_AVAILABLE:
            model = Prophet(daily_seasonality=True, weekly_seasonality=True, yearly_seasonality=True)
            model.fit(prophet_df)

            future = model.make_future_dataframe(periods=periods, freq="D")
            forecast = model.predict(future)

            train_pred = model.predict(prophet_df)
            y_true = prophet_df["y"].to_numpy()
            y_pred = train_pred["yhat"].to_numpy()
            r2 = self._safe_r2(y_true, y_pred)
            mape = float(np.mean(np.abs((y_true - y_pred) / np.where(np.abs(y_true) < 1e-8, 1.0, np.abs(y_true)))) * 100)

            horizon_data = forecast[forecast["ds"] > prophet_df["ds"].max()]
            last_actual = prophet_df["y"].iloc[-1]
            future_avg = float(horizon_data["yhat"].mean())
            pct_change = float((future_avg - last_actual) / np.where(np.abs(last_actual) < 1e-8, 1.0, np.abs(last_actual))) * 100

            chart_data = self._build_forecast_chart(prophet_df, forecast, target, date_column)
            summary = self._format_summary("forecast", target, {"pct_change": pct_change, "horizon": periods})

            return {
                "metadata": {
                    "mode": "forecast",
                    "target": target,
                    "date_column": date_column,
                    "horizon": periods,
                    "samples": len(prophet_df),
                    "r2_score": round(r2, 4),
                    "mape": round(mape, 4),
                },
                "predictions": forecast[["ds", "yhat", "yhat_lower", "yhat_upper"]].rename(
                    columns={"ds": date_column, "yhat": target}
                ).to_dict(orient="records"),
                "feature_importance": [],
                "chart_data": chart_data,
                "summary": summary,
            }

        # Fallback forecasting without Prophet using linear trend
        X = np.arange(len(time_series)).reshape(-1, 1)
        y_true = time_series[target].astype(float).to_numpy()
        fallback_model = LinearRegression()
        fallback_model.fit(X, y_true)

        future_X = np.arange(len(time_series), len(time_series) + periods).reshape(-1, 1)
        future_predictions = fallback_model.predict(future_X)
        last_actual = y_true[-1]
        future_avg = float(np.mean(future_predictions))
        pct_change = float((future_avg - last_actual) / np.where(np.abs(last_actual) < 1e-8, 1.0, np.abs(last_actual))) * 100
        r2 = self._safe_r2(y_true, fallback_model.predict(X))
        mape = float(np.mean(np.abs((y_true - fallback_model.predict(X)) / np.where(np.abs(y_true) < 1e-8, 1.0, np.abs(y_true)))) * 100)

        forecast_dates = pd.date_range(start=time_series[date_column].max() + pd.Timedelta(days=1), periods=periods, freq="D")
        forecast = pd.DataFrame(
            {
                "ds": forecast_dates,
                "yhat": future_predictions,
                "yhat_lower": future_predictions * 0.95,
                "yhat_upper": future_predictions * 1.05,
            }
        )

        chart_data = self._build_forecast_chart(prophet_df, forecast, target, date_column)
        summary = self._format_summary("forecast", target, {"pct_change": pct_change, "horizon": periods})

        return {
            "metadata": {
                "mode": "forecast",
                "target": target,
                "date_column": date_column,
                "horizon": periods,
                "samples": len(prophet_df),
                "r2_score": round(r2, 4),
                "mape": round(mape, 4),
            },
            "predictions": forecast[["ds", "yhat", "yhat_lower", "yhat_upper"]].rename(
                columns={"ds": date_column, "yhat": target}
            ).to_dict(orient="records"),
            "feature_importance": [],
            "chart_data": chart_data,
            "summary": summary,
        }

    def create_prediction_engine(
        self,
        data: pd.DataFrame,
        target: str,
        prediction_type: str,
        date_column: Optional[str] = None,
        horizon: Optional[int] = None,
        session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        if data is None or data.empty:
            raise ValidationException("Prediction dataset is empty or missing.")

        if prediction_type is None:
            prediction_type = self._get_task_type(data, target)

        prediction_type = prediction_type.lower()
        if prediction_type == "forecast":
            return self.forecast_time_series(
                data=data,
                target=target,
                date_column=date_column,
                periods=horizon,
            )

        self._validate_data(data, target)

        if prediction_type not in ["classification", "regression"]:
            raise ValidationException("prediction_type must be 'forecast', 'classification', or 'regression'.")

        if prediction_type == "classification":
            if PYCARET_AVAILABLE:
                setup_classification(
                    data=data,
                    target=target,
                    session_id=session_id,
                    verbose=False,
                    html=False,
                )
                logger.info("✅ Classification setup complete for AutoML prediction")
                best_model = compare_classification(
                    budget_time=settings.PYCARET_BUDGET_TIME,
                    sort="F1",
                    verbose=False,
                )
                best_model = tune_classification(best_model, verbose=False)
                predictions_df = predict_classification(best_model, data=data)
                y_true = data[target].astype(str).to_numpy()
                y_pred = predictions_df["Label"].astype(str).to_numpy()
                f1 = self._safe_f1(y_true, y_pred)
                feature_importance = self._format_feature_importance(best_model, data, target)
                chart_data = self._build_classification_chart(predictions_df["Label"])
                majority_class = predictions_df["Label"].mode()[0] if not predictions_df["Label"].mode().empty else "unknown"
                majority_pct = float((predictions_df["Label"] == majority_class).mean() * 100)
                summary = self._format_summary(
                    "classification",
                    target,
                    {"majority_class": majority_class, "majority_pct": majority_pct, "f1_score": f1},
                )

                return {
                    "metadata": {
                        "mode": "classification",
                        "target": target,
                        "samples": len(data),
                        "f1_score": round(f1, 4),
                    },
                    "predictions": predictions_df.to_dict(orient="records"),
                    "feature_importance": feature_importance,
                    "chart_data": chart_data,
                    "summary": summary,
                }

            model, X, y_true, target_encoder, feature_columns = self._train_sklearn_model(
                data=data,
                target=target,
                prediction_type="classification",
            )
            y_pred_encoded = model.predict(X)
            y_pred = (
                target_encoder.inverse_transform(y_pred_encoded) if target_encoder is not None else y_pred_encoded
            )
            predictions_df = data.copy()
            predictions_df["Label"] = y_pred
            f1 = self._safe_f1(y_true, y_pred_encoded)
            feature_importance = self._extract_feature_importance(model, X.columns.tolist())
            chart_data = self._build_classification_chart(predictions_df["Label"])
            majority_class = predictions_df["Label"].mode()[0] if not predictions_df["Label"].mode().empty else "unknown"
            majority_pct = float((predictions_df["Label"] == majority_class).mean() * 100)
            summary = self._format_summary(
                "classification",
                target,
                {"majority_class": majority_class, "majority_pct": majority_pct, "f1_score": f1},
            )

            return {
                "metadata": {
                    "mode": "classification",
                    "target": target,
                    "samples": len(data),
                    "f1_score": round(f1, 4),
                },
                "predictions": predictions_df.to_dict(orient="records"),
                "feature_importance": feature_importance,
                "chart_data": chart_data,
                "summary": summary,
            }

        if PYCARET_AVAILABLE:
            setup_regression(
                data=data,
                target=target,
                session_id=session_id,
                verbose=False,
                html=False,
            )
            logger.info("✅ Regression setup complete for AutoML prediction")
            best_model = compare_regression(
                budget_time=settings.PYCARET_BUDGET_TIME,
                sort="R2",
                verbose=False,
            )
            best_model = tune_regression(best_model, verbose=False)
            predictions_df = predict_regression(best_model, data=data)

            y_true = data[target].to_numpy()
            y_pred = predictions_df["Label"].to_numpy()
            r2 = self._safe_r2(y_true, y_pred)
            feature_importance = self._format_feature_importance(best_model, data, target)
            chart_data = self._build_regression_chart(y_true, y_pred, data.index.tolist(), target)
            summary = self._format_summary(
                "regression",
                target,
                {"average_prediction": float(np.mean(y_pred)), "r2_score": r2},
            )

            return {
                "metadata": {
                    "mode": "regression",
                    "target": target,
                    "samples": len(data),
                    "r2_score": round(r2, 4),
                },
                "predictions": predictions_df.to_dict(orient="records"),
                "feature_importance": feature_importance,
                "chart_data": chart_data,
                "summary": summary,
            }

        model, X, y_true, target_encoder, feature_columns = self._train_sklearn_model(
            data=data,
            target=target,
            prediction_type="regression",
        )
        y_pred = model.predict(X)
        predictions_df = data.copy()
        predictions_df["Label"] = y_pred
        r2 = self._safe_r2(y_true, y_pred)
        feature_importance = self._extract_feature_importance(model, X.columns.tolist())
        chart_data = self._build_regression_chart(y_true, y_pred, data.index.tolist(), target)
        summary = self._format_summary(
            "regression",
            target,
            {"average_prediction": float(np.mean(y_pred)), "r2_score": r2},
        )

        return {
            "metadata": {
                "mode": "regression",
                "target": target,
                "samples": len(data),
                "r2_score": round(r2, 4),
            },
            "predictions": predictions_df.to_dict(orient="records"),
            "feature_importance": feature_importance,
            "chart_data": chart_data,
            "summary": summary,
        }

    def train_model(
        self,
        data: pd.DataFrame,
        target: str,
        task_type: Optional[str] = None,
        session_id: Optional[str] = None,
        time_budget: Optional[float] = None,
    ) -> Dict[str, Any]:
        """
        Train an AutoML model using PyCaret.

        Args:
            data: Training dataframe
            target: Target column name
            task_type: "classification" or "regression". Auto-detected if None.
            session_id: Unique session identifier for model storage
            time_budget: Time budget in minutes for model search (default from config)

        Returns:
            Dictionary with model info and metrics
        """
        try:
            # Validate inputs
            if data.empty:
                raise ValidationException("Input data is empty.")
            if target not in data.columns:
                raise ValidationException(f"Target column '{target}' not found.")

            # Infer task type if not provided
            if task_type is None:
                task_type = self._get_task_type(data, target)

            time_budget = time_budget or settings.PYCARET_BUDGET_TIME

            logger.info(
                f"🤖 Starting AutoML training | Task: {task_type} | Target: {target} | "
                f"Samples: {len(data)} | Features: {len(data.columns) - 1}"
            )

            # ── Setup Phase ──
            if task_type == "classification":
                if PYCARET_AVAILABLE:
                    setup_classification(
                        data=data,
                        target=target,
                        session_id=session_id,
                        verbose=False,
                        html=False,
                    )
                    logger.info("✅ Classification setup complete")

                    # ── Model Comparison ──
                    best_model = compare_classification(
                        budget_time=time_budget,
                        sort="AUC",
                        verbose=False,
                    )
                    logger.info(f"✅ Best model: {best_model}")
                else:
                    best_model, _, _, target_encoder, feature_columns = self._train_sklearn_model(
                        data=data,
                        target=target,
                        prediction_type="classification",
                    )
                    logger.info("✅ Fallback scikit-learn classification setup complete")

                # ── Store reference ──
                model_key = f"{session_id}_classification" if session_id else "default_classification"
                self.trained_models[model_key] = {
                    "model": best_model,
                    "task_type": "classification",
                    "target": target,
                    "data_shape": data.shape,
                }
                if not PYCARET_AVAILABLE:
                    self.trained_models[model_key]["feature_columns"] = feature_columns
                    self.trained_models[model_key]["target_encoder"] = target_encoder

                # ── Save model ──
                model_path = self.models_path / f"{model_key}.pkl"
                with open(model_path, "wb") as f:
                    pickle.dump(best_model, f)

                return {
                    "status": "success",
                    "model_type": best_model.__class__.__name__,
                    "task_type": "classification",
                    "target": target,
                    "samples": len(data),
                    "features": len(data.columns) - 1,
                    "model_path": str(model_path),
                    "session_id": session_id,
                }

            else:  # regression
                if PYCARET_AVAILABLE:
                    setup_regression(
                        data=data,
                        target=target,
                        session_id=session_id,
                        verbose=False,
                        html=False,
                    )
                    logger.info("✅ Regression setup complete")

                    # ── Model Comparison ──
                    best_model = compare_regression(
                        budget_time=time_budget,
                        sort="R2",
                        verbose=False,
                    )
                    logger.info(f"✅ Best model: {best_model}")
                else:
                    best_model, _, _, target_encoder, feature_columns = self._train_sklearn_model(
                        data=data,
                        target=target,
                        prediction_type="regression",
                    )
                    logger.info("✅ Fallback scikit-learn regression setup complete")

                # ── Store reference ──
                model_key = f"{session_id}_regression" if session_id else "default_regression"
                self.trained_models[model_key] = {
                    "model": best_model,
                    "task_type": "regression",
                    "target": target,
                    "data_shape": data.shape,
                }
                if not PYCARET_AVAILABLE:
                    self.trained_models[model_key]["feature_columns"] = feature_columns
                    self.trained_models[model_key]["target_encoder"] = target_encoder

                # ── Save model ──
                model_path = self.models_path / f"{model_key}.pkl"
                with open(model_path, "wb") as f:
                    pickle.dump(best_model, f)

                return {
                    "status": "success",
                    "model_type": best_model.__class__.__name__,
                    "task_type": "regression",
                    "target": target,
                    "samples": len(data),
                    "features": len(data.columns) - 1,
                    "model_path": str(model_path),
                    "session_id": session_id,
                }

        except Exception as e:
            logger.error(f"❌ AutoML training failed: {str(e)}")
            raise InternalServerException(f"AutoML training failed: {str(e)}")

    def predict(
        self,
        data: pd.DataFrame,
        model_key: str,
    ) -> Tuple[pd.DataFrame, Dict[str, Any]]:
        """
        Make predictions using a trained AutoML model.

        Args:
            data: Input dataframe for prediction
            model_key: Key to retrieve the trained model

        Returns:
            Tuple of (predictions dataframe, metadata dict)
        """
        try:
            if model_key not in self.trained_models:
                raise ValidationException(f"Model '{model_key}' not found. Train a model first.")

            model_info = self.trained_models[model_key]
            model = model_info["model"]
            task_type = model_info["task_type"]

            logger.info(f"🔮 Making predictions | Model: {model_key} | Samples: {len(data)}")

            # Make predictions
            if task_type == "classification":
                if PYCARET_AVAILABLE:
                    predictions_df = predict_classification(model=model, data=data)
                else:
                    feature_columns = model_info.get("feature_columns")
                    X, _ = self._prepare_features(data, feature_columns=feature_columns)
                    predictions = model.predict(X)
                    encoder = model_info.get("target_encoder")
                    labels = encoder.inverse_transform(predictions) if encoder is not None else predictions
                    predictions_df = data.copy()
                    predictions_df["Label"] = labels
            else:
                if PYCARET_AVAILABLE:
                    predictions_df = predict_regression(model=model, data=data)
                else:
                    feature_columns = model_info.get("feature_columns")
                    X, _ = self._prepare_features(data, feature_columns=feature_columns)
                    predictions = model.predict(X)
                    predictions_df = data.copy()
                    predictions_df["Label"] = predictions

            logger.info(f"✅ Predictions complete | Output shape: {predictions_df.shape}")

            metadata = {
                "model_key": model_key,
                "task_type": task_type,
                "samples_predicted": len(data),
                "prediction_column": "prediction_label" if task_type == "classification" else "prediction_value",
            }

            return predictions_df, metadata

        except Exception as e:
            logger.error(f"❌ Prediction failed: {str(e)}")
            raise InternalServerException(f"Prediction failed: {str(e)}")

    def load_model_from_disk(self, model_path: str, task_type: str, session_id: Optional[str] = None) -> str:
        """
        Load a previously trained model from disk.

        Args:
            model_path: Path to the saved model
            task_type: "classification" or "regression"
            session_id: Optional session identifier

        Returns:
            Model key for future reference
        """
        try:
            model_key = session_id or Path(model_path).stem

            if not Path(model_path).exists():
                raise ValidationException(f"Model file not found: {model_path}")

            # Load model based on task type
            if task_type == "classification":
                model = load_classification(model_path)
            else:
                model = load_regression(model_path)

            self.trained_models[model_key] = {
                "model": model,
                "task_type": task_type,
                "target": None,  # Unknown when loaded
                "data_shape": None,
            }

            logger.info(f"✅ Model loaded from disk: {model_key}")
            return model_key

        except Exception as e:
            logger.error(f"❌ Failed to load model: {str(e)}")
            raise InternalServerException(f"Failed to load model: {str(e)}")

    def get_model_list(self) -> Dict[str, Dict[str, Any]]:
        """Get list of all available trained models."""
        return self.trained_models

    def get_available_models_on_disk(self) -> list:
        """Get list of all saved model files on disk."""
        return [f.name for f in self.models_path.glob("*.pkl")]


# ─────────────────────────────────────────────
# Global Service Instance
# ─────────────────────────────────────────────
automl_service = AutoMLService()
