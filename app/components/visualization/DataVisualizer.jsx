// frontend/src/components/visualization/DataVisualizer.jsx
/**
 * DataVisualizer Component — Smart Chart Selector & Renderer
 * ============================================================
 * Automatically detects column types and renders appropriate visualizations:
 * - DateTime columns → Line Chart (Trend Analysis)
 * - Categorical columns → Bar/Pie Chart (Distribution Analysis)
 * - Two Numerical columns → Scatter Plot (Correlation Analysis)
 *
 * Features:
 * - Auto-selection logic with manual override
 * - Responsive design for all screen sizes
 * - Smooth animations and professional styling
 * - Tooltip support for data exploration
 */

import React, { useState, useMemo } from "react";
import {
  LineChart,
  BarChart,
  PieChart,
  ScatterChart,
  Line,
  Bar,
  Pie,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from "recharts";

// ─────────────────────────────────────────────────────────────────────────────
// Constants & Theme
// ─────────────────────────────────────────────────────────────────────────────

// Professional dark theme color palette
const THEME = {
  colors: {
    primary: "#0ea5e9",      // Cyan-500
    secondary: "#06b6d4",    // Cyan-600
    accent: "#10b981",       // Emerald-500
    warning: "#f59e0b",      // Amber-500
    error: "#ef4444",        // Red-500
    muted: "#64748b",        // Slate-500
  },
  chart: {
    lineColors: ["#0ea5e9", "#06b6d4", "#10b981", "#f59e0b", "#8b5cf6"],
    barColors: ["#0ea5e9", "#06b6d4", "#10b981"],
    pieColors: ["#0ea5e9", "#06b6d4", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6"],
    scatterColor: "#0ea5e9",
    background: "#0f172a",
    grid: "#1e293b",
    text: "#e2e8f0",
  },
};

// Custom tooltip styling
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-900 border border-slate-700 rounded-lg p-3 shadow-lg">
        {label && (
          <p className="text-xs text-slate-400 mb-2">{label}</p>
        )}
        {payload.map((entry, index) => (
          <p key={index} style={{ color: entry.color }} className="text-sm font-medium">
            {entry.name}: {typeof entry.value === "number" ? entry.value.toFixed(2) : entry.value}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

// ─────────────────────────────────────────────────────────────────────────────
// Chart Type Detection Logic
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Detect appropriate chart type based on column data types
 * @param {Object} schema - Column type mapping { colName: "Numerical"|"Categorical"|"Datetime" }
 * @param {Array} data - Sample data rows
 * @returns {Array} Array of chart configurations
 */
const detectChartTypes = (schema, data) => {
  if (!schema || !data || data.length === 0) return [];

  const charts = [];
  const columns = Object.keys(schema);
  
  // Get numerical, categorical, and datetime columns
  const numericalCols = columns.filter(col => schema[col] === "Numerical");
  const categoricalCols = columns.filter(col => schema[col] === "Categorical");
  const datetimeCols = columns.filter(col => schema[col] === "Datetime");

  // Priority 1: DateTime columns → Line Chart
  if (datetimeCols.length > 0 && numericalCols.length > 0) {
    charts.push({
      id: `line_${datetimeCols[0]}`,
      type: "line",
      title: `${datetimeCols[0]} Trend Analysis`,
      subtitle: "Time-series trend visualization",
      xAxis: datetimeCols[0],
      yAxis: numericalCols[0],
      description: "Track values over time",
    });
  }

  // Priority 2: Categorical columns → Bar Chart & Pie Chart
  if (categoricalCols.length > 0) {
    // Bar Chart for categorical distribution
    charts.push({
      id: `bar_${categoricalCols[0]}`,
      type: "bar",
      title: `${categoricalCols[0]} Distribution`,
      subtitle: "Category counts",
      xAxis: categoricalCols[0],
      yAxis: numericalCols[0] || null,
      description: "See distribution across categories",
    });

    // Pie Chart if data is suitable
    if (data.length <= 10) {
      charts.push({
        id: `pie_${categoricalCols[0]}`,
        type: "pie",
        title: `${categoricalCols[0]} Breakdown`,
        subtitle: "Proportional representation",
        dimension: categoricalCols[0],
        measure: numericalCols[0] || null,
        description: "View proportions at a glance",
      });
    }
  }

  // Priority 3: Two Numerical columns → Scatter Plot
  if (numericalCols.length >= 2) {
    charts.push({
      id: `scatter_${numericalCols[0]}_${numericalCols[1]}`,
      type: "scatter",
      title: `${numericalCols[0]} vs ${numericalCols[1]}`,
      subtitle: "Correlation analysis",
      xAxis: numericalCols[0],
      yAxis: numericalCols[1],
      description: "Analyze relationships between variables",
    });
  }

  return charts;
};

// ─────────────────────────────────────────────────────────────────────────────
// Chart Rendering Components
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Line Chart Component — Trend Analysis
 */
const LineChartComponent = ({ data, xAxis, yAxis }) => (
  <ResponsiveContainer width="100%" height={300}>
    <LineChart data={data}>
      <CartesianGrid strokeDasharray="3 3" stroke={THEME.chart.grid} />
      <XAxis
        dataKey={xAxis}
        stroke={THEME.chart.text}
        tick={{ fontSize: 12 }}
      />
      <YAxis stroke={THEME.chart.text} tick={{ fontSize: 12 }} />
      <Tooltip content={<CustomTooltip />} />
      <Legend />
      <Line
        type="monotone"
        dataKey={yAxis}
        stroke={THEME.colors.primary}
        strokeWidth={2}
        dot={false}
        isAnimationActive={true}
        animationDuration={800}
      />
    </LineChart>
  </ResponsiveContainer>
);

/**
 * Bar Chart Component — Distribution Analysis
 */
const BarChartComponent = ({ data, xAxis, yAxis }) => (
  <ResponsiveContainer width="100%" height={300}>
    <BarChart data={data}>
      <CartesianGrid strokeDasharray="3 3" stroke={THEME.chart.grid} />
      <XAxis
        dataKey={xAxis}
        stroke={THEME.chart.text}
        tick={{ fontSize: 12 }}
        angle={data.length > 5 ? -45 : 0}
        textAnchor={data.length > 5 ? "end" : "middle"}
        height={data.length > 5 ? 80 : 30}
      />
      <YAxis stroke={THEME.chart.text} tick={{ fontSize: 12 }} />
      <Tooltip content={<CustomTooltip />} />
      <Legend />
      <Bar
        dataKey={yAxis || xAxis}
        fill={THEME.colors.primary}
        isAnimationActive={true}
        animationDuration={800}
      />
    </BarChart>
  </ResponsiveContainer>
);

/**
 * Pie Chart Component — Proportional Distribution
 */
const PieChartComponent = ({ data, dimension, measure }) => {
  // Transform data for pie chart if needed
  const pieData = data.map((item) => ({
    name: item[dimension],
    value: measure ? item[measure] : 1,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={pieData}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
          outerRadius={80}
          fill={THEME.colors.primary}
          dataKey="value"
          isAnimationActive={true}
          animationDuration={800}
        >
          {pieData.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={THEME.chart.pieColors[index % THEME.chart.pieColors.length]}
            />
          ))}
        </Pie>
        <Tooltip content={<CustomTooltip />} />
      </PieChart>
    </ResponsiveContainer>
  );
};

/**
 * Scatter Chart Component — Correlation Analysis
 */
const ScatterChartComponent = ({ data, xAxis, yAxis }) => (
  <ResponsiveContainer width="100%" height={300}>
    <ScatterChart
      margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
    >
      <CartesianGrid strokeDasharray="3 3" stroke={THEME.chart.grid} />
      <XAxis
        type="number"
        dataKey={xAxis}
        stroke={THEME.chart.text}
        tick={{ fontSize: 12 }}
      />
      <YAxis
        type="number"
        dataKey={yAxis}
        stroke={THEME.chart.text}
        tick={{ fontSize: 12 }}
      />
      <Tooltip content={<CustomTooltip />} />
      <Scatter
        dataKey={yAxis}
        data={data}
        fill={THEME.colors.primary}
        isAnimationActive={true}
        animationDuration={800}
      />
    </ScatterChart>
  </ResponsiveContainer>
);

// ─────────────────────────────────────────────────────────────────────────────
// Main DataVisualizer Component
// ─────────────────────────────────────────────────────────────────────────────

const DataVisualizer = ({ schema, data, title = "Data Visualization" }) => {
  const [selectedCharts, setSelectedCharts] = useState([]);
  const [showChartSelector, setShowChartSelector] = useState(false);

  // Detect charts on data change
  const availableCharts = useMemo(
    () => detectChartTypes(schema, data),
    [schema, data]
  );

  // Auto-select top 3 charts on first load
  React.useEffect(() => {
    if (availableCharts.length > 0 && selectedCharts.length === 0) {
      setSelectedCharts(availableCharts.slice(0, 3).map(c => c.id));
    }
  }, [availableCharts, selectedCharts.length]);

  const handleChartToggle = (chartId) => {
    setSelectedCharts(prev =>
      prev.includes(chartId)
        ? prev.filter(id => id !== chartId)
        : [...prev, chartId]
    );
  };

  const renderChart = (config) => {
    switch (config.type) {
      case "line":
        return (
          <LineChartComponent
            data={data}
            xAxis={config.xAxis}
            yAxis={config.yAxis}
          />
        );
      case "bar":
        return (
          <BarChartComponent
            data={data}
            xAxis={config.xAxis}
            yAxis={config.yAxis}
          />
        );
      case "pie":
        return (
          <PieChartComponent
            data={data}
            dimension={config.dimension}
            measure={config.measure}
          />
        );
      case "scatter":
        return (
          <ScatterChartComponent
            data={data}
            xAxis={config.xAxis}
            yAxis={config.yAxis}
          />
        );
      default:
        return null;
    }
  };

  const activeCharts = availableCharts.filter(c => selectedCharts.includes(c.id));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <p className="text-sm text-slate-400 mt-1">
            {availableCharts.length} visualizations detected
          </p>
        </div>
        <button
          onClick={() => setShowChartSelector(!showChartSelector)}
          className="px-4 py-2 rounded-lg bg-slate-700/50 border border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors text-sm font-medium"
        >
          {showChartSelector ? "Hide" : "Show"} Chart Options
        </button>
      </div>

      {/* Chart Selector */}
      {showChartSelector && availableCharts.length > 0 && (
        <div className="p-4 rounded-lg bg-slate-800/50 border border-slate-700">
          <p className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">
            Available Charts
          </p>
          <div className="space-y-2">
            {availableCharts.map(chart => (
              <label
                key={chart.id}
                className="flex items-center gap-3 p-2 rounded hover:bg-slate-700/50 cursor-pointer transition-colors"
              >
                <input
                  type="checkbox"
                  checked={selectedCharts.includes(chart.id)}
                  onChange={() => handleChartToggle(chart.id)}
                  className="w-4 h-4 rounded border-slate-600 text-cyan-500 focus:ring-cyan-500 cursor-pointer"
                />
                <div className="flex-1">
                  <p className="text-sm font-medium text-white">{chart.title}</p>
                  <p className="text-xs text-slate-400">{chart.description}</p>
                </div>
                <span className="px-2 py-1 rounded text-xs font-medium bg-slate-700 text-slate-300">
                  {chart.type}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Charts Grid */}
      {activeCharts.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {activeCharts.map(config => (
            <div
              key={config.id}
              className="p-6 rounded-xl border border-slate-700 bg-slate-800/50 hover:border-slate-600 transition-colors"
            >
              {/* Chart Header */}
              <div className="mb-4">
                <h4 className="text-sm font-semibold text-white">{config.title}</h4>
                <p className="text-xs text-slate-400 mt-1">{config.subtitle}</p>
              </div>

              {/* Chart */}
              <div className="w-full overflow-x-auto">
                {renderChart(config)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-8 rounded-lg border border-slate-700 bg-slate-800/50 text-center">
          <svg
            className="w-12 h-12 mx-auto text-slate-600 mb-3"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z"
            />
          </svg>
          <p className="text-slate-400">No charts selected</p>
        </div>
      )}
    </div>
  );
};

export default DataVisualizer;
