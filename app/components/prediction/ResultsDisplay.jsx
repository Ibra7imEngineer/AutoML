import React, { useMemo } from "react";
import {
  LineChart,
  BarChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from "recharts";

const ResultsDisplay = ({ results }) => {
  const chartData = useMemo(() => {
    const traces = results?.chart_data?.data || [];
    if (!traces.length) return [];

    const xValues = traces[0]?.x || [];
    return xValues.map((x, index) => {
      const record = { x };
      traces.forEach((trace) => {
        record[trace.name] = trace.y?.[index] ?? null;
      });
      return record;
    });
  }, [results]);

  const importanceData = results?.feature_importance || [];
  const metricRows = useMemo(() => {
    const metadata = results?.metadata || {};
    const rows = [];
    if (metadata.r2_score !== undefined) {
      rows.push({ label: "R2 Score", value: metadata.r2_score });
    }
    if (metadata.f1_score !== undefined) {
      rows.push({ label: "F1 Score", value: metadata.f1_score });
    }
    if (metadata.mape !== undefined) {
      rows.push({ label: "MAPE", value: `${metadata.mape.toFixed(1)}%` });
    }
    rows.push({ label: "Samples", value: metadata.samples ?? "-" });
    return rows;
  }, [results]);

  const isForecast = results?.metadata?.mode === "forecast";
  const isClassification = results?.metadata?.mode === "classification";

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-6">
        <h3 className="text-lg font-semibold text-white">AI Summary</h3>
        <p className="mt-3 text-sm text-slate-300">{results?.summary || "No summary available."}</p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metricRows.map((metric) => (
            <div key={metric.label} className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{metric.label}</p>
              <p className="mt-2 text-xl font-semibold text-white">{metric.value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-700 bg-slate-800/50 p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h4 className="text-base font-semibold text-white">Forecast Chart</h4>
              <p className="text-sm text-slate-400">
                {isForecast
                  ? "Predicted future trend with neon green forecast line."
                  : isClassification
                  ? "Predicted label distribution." 
                  : "Actual vs predicted values."}
              </p>
            </div>
          </div>

          <div className="mt-6 h-[320px]">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                {isClassification ? (
                  <BarChart data={chartData}>
                    <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                    <XAxis dataKey="x" stroke="#94a3b8" />
                    <YAxis stroke="#94a3b8" />
                    <Tooltip wrapperStyle={{ backgroundColor: "#0f172a", borderRadius: 12 }} />
                    <Legend />
                    <Bar dataKey="Predicted count" fill="#22c55e" />
                  </BarChart>
                ) : (
                  <LineChart data={chartData}>
                    <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                    <XAxis dataKey="x" stroke="#94a3b8" />
                    <YAxis stroke="#94a3b8" />
                    <Tooltip wrapperStyle={{ backgroundColor: "#0f172a", borderRadius: 12 }} />
                    <Legend />
                    {Object.keys(chartData[0] || {})
                      .filter((key) => key !== "x")
                      .map((lineKey, index) => (
                        <Line
                          key={lineKey}
                          type="monotone"
                          dataKey={lineKey}
                          stroke={index === 0 ? "#38bdf8" : "#22c55e"}
                          strokeWidth={2}
                          dot={false}
                        />
                      ))}
                  </LineChart>
                )}
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/70 text-slate-500">
                Chart preview will appear once results are available.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-700 bg-slate-800/50 p-6">
          <h4 className="text-base font-semibold text-white">Feature Importance</h4>
          <p className="mt-2 text-sm text-slate-400">Drivers ranked by influence on the model decision.</p>

          {importanceData.length > 0 ? (
            <div className="mt-6 space-y-3">
              {importanceData.slice(0, 6).map((item) => (
                <div key={item.feature} className="space-y-2">
                  <div className="flex items-center justify-between text-sm text-slate-300">
                    <span>{item.feature}</span>
                    <span>{item.importance.toFixed(2)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-900">
                    <div
                      className="h-full rounded-full bg-cyan-400"
                      style={{ width: `${Math.min(100, item.importance * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-slate-700 bg-slate-900/70 p-4 text-sm text-slate-500">
              Feature importance is not available for this task.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResultsDisplay;
