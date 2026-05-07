import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";

const predictionTypeOptions = [
  { value: "forecast", label: "Forecast" },
  { value: "regression", label: "Regression" },
  { value: "classification", label: "Classification" },
];

const horizonOptions = [
  { value: 30, label: "Next 30 days" },
  { value: 90, label: "Next 90 days" },
];

const PredictionPanel = ({ schema = {}, sessionId, onPredictionComplete }) => {
  const columns = useMemo(() => Object.keys(schema || {}), [schema]);
  const dateColumns = useMemo(
    () => columns.filter((col) => schema[col] === "Datetime" || schema[col] === "datetime"),
    [columns, schema]
  );

  const [targetColumn, setTargetColumn] = useState(columns[0] || "");
  const [predictionType, setPredictionType] = useState("forecast");
  const [dateColumn, setDateColumn] = useState(dateColumns[0] || "");
  const [horizon, setHorizon] = useState(30);
  const [file, setFile] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  useEffect(() => {
    if (columns.length > 0 && !targetColumn) {
      setTargetColumn(columns[0]);
    }
  }, [columns, targetColumn]);

  useEffect(() => {
    if (predictionType === "forecast" && dateColumns.length > 0 && !dateColumn) {
      setDateColumn(dateColumns[0]);
    }
  }, [dateColumns, dateColumn, predictionType]);

  const handleFileChange = (event) => {
    setFile(event.target.files?.[0] || null);
    setError(null);
  };

  const buildFormData = () => {
    const formData = new FormData();
    if (file) {
      formData.append("file", file);
    }
    formData.append("target_column", targetColumn);
    formData.append("prediction_type", predictionType);
    if (dateColumn) {
      formData.append("date_column", dateColumn);
    }
    if (horizon) {
      formData.append("horizon", horizon);
    }
    if (sessionId) {
      formData.append("session_id", sessionId);
    }
    return formData;
  };

  const handleRunPrediction = async () => {
    setError(null);
    setSuccessMessage(null);

    if (!targetColumn) {
      setError("Please select a target column to predict.");
      return;
    }

    if (predictionType === "forecast" && !dateColumn && dateColumns.length === 0) {
      setError("Please select a date column for forecasting.");
      return;
    }

    if (!file && !sessionId) {
      setError("Upload a dataset or use an active session to run the prediction.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await axios.post("/api/v1/predict/predict", buildFormData(), {
        headers: { "Content-Type": "multipart/form-data" },
      });

      onPredictionComplete(response.data);
      setSuccessMessage("AI analysis completed successfully.");
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err?.message ||
          "Unable to run prediction. Please verify the input and try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-white">Prediction Configuration</h3>
          <p className="text-sm text-slate-400">
            Choose a target column, select the analysis type, and run the AI engine.
          </p>
        </div>
        <span className="rounded-full bg-slate-700 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-slate-300">
          Brain mode
        </span>
      </div>

      <div className="grid gap-4">
        <div>
          <label className="text-sm font-medium text-slate-300">Target column</label>
          <select
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan-500"
            value={targetColumn}
            onChange={(event) => setTargetColumn(event.target.value)}
          >
            {columns.map((col) => (
              <option key={col} value={col}>
                {col}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium text-slate-300">Prediction goal</label>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {predictionTypeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`rounded-2xl border px-4 py-3 text-left text-sm font-medium transition ${
                  predictionType === option.value
                    ? "border-cyan-400 bg-cyan-500/10 text-cyan-200"
                    : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
                }`}
                onClick={() => setPredictionType(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {predictionType === "forecast" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-slate-300">Date column</label>
              <select
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan-500"
                value={dateColumn}
                onChange={(event) => setDateColumn(event.target.value)}
              >
                {dateColumns.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-300">Forecast horizon</label>
              <select
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan-500"
                value={horizon}
                onChange={(event) => setHorizon(Number(event.target.value))}
              >
                {horizonOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div>
          <label className="text-sm font-medium text-slate-300">Dataset file</label>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileChange}
            className="mt-2 block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 file:rounded-lg file:border-0 file:bg-cyan-500 file:px-4 file:py-2 file:text-slate-950"
          />
          {sessionId && (
            <p className="mt-2 text-xs text-slate-500">
              Using active session: <span className="font-semibold text-slate-200">{sessionId}</span>
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-100">
            {error}
          </div>
        )}

        {successMessage && (
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
            {successMessage}
          </div>
        )}

        <button
          type="button"
          onClick={handleRunPrediction}
          disabled={isLoading}
          className="inline-flex items-center justify-center rounded-2xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-600"
        >
          {isLoading ? "Running AI Analysis..." : "Run AI Analysis"}
        </button>
      </div>
    </div>
  );
};

export default PredictionPanel;
