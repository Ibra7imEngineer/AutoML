// frontend/src/pages/Dashboard.jsx
/**
 * Dashboard Page — Central Orchestrator
 * =======================================
 * Responsibilities:
 * - Manages the top-level application state flow
 * - Renders sections conditionally based on upload/profiling status
 * - Composes all major UI sections (Upload → Profile → Visualize → Predict)
 */

import React, { useState, useCallback } from "react";

// Layout Components
import MainLayout from "../components/layout/MainLayout";

// Feature Components
import FileUploader from "../components/upload/FileUploader";
import PredictionPanel from "../components/prediction/PredictionPanel";
import ResultsDisplay from "../components/prediction/ResultsDisplay";

// NEW: Visualization Engine Components
import DataVisualizer from "../components/visualization/DataVisualizer";
import StatsGrid from "../components/visualization/StatsGrid";
import FilterSidebar from "../components/visualization/FilterSidebar";

// Common Components
import Loader from "../components/common/Loader";
import ErrorAlert from "../components/common/ErrorAlert";
import Badge from "../components/common/Badge";

// API
import { uploadFile } from "../api/ingestionApi";

// Utils
import { formatNumber } from "../utils/formatters";

// Icons (using inline SVGs for zero extra deps)
const icons = {
  database: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
    </svg>
  ),
  chart: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  ),
  brain: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
    </svg>
  ),
  filter: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
    </svg>
  ),
};

// ─────────────────────────────────────────────────────────────────────────────
// Section Header — Reusable section title with icon and badge
// ─────────────────────────────────────────────────────────────────────────────
const SectionHeader = ({ icon, title, subtitle, badge }) => (
  <div className="flex items-center justify-between mb-6">
    <div className="flex items-center gap-3">
      <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-blue-500/10 text-blue-400">
        {icon}
      </div>
      <div>
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        {subtitle && (
          <p className="text-sm text-slate-400">{subtitle}</p>
        )}
      </div>
    </div>
    {badge && <Badge label={badge.label} variant={badge.variant} />}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// Schema Summary Row — Shows detected column types at a glance
// ─────────────────────────────────────────────────────────────────────────────
const SchemaSummary = ({ schema }) => {
  const counts = Object.values(schema).reduce(
    (acc, type) => {
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    },
    {}
  );

  const typeConfig = {
    Numerical: { color: "text-emerald-400 bg-emerald-400/10", label: "Numerical" },
    Categorical: { color: "text-purple-400 bg-purple-400/10", label: "Categorical" },
    Datetime: { color: "text-amber-400 bg-amber-400/10", label: "Datetime" },
  };

  return (
    <div className="flex flex-wrap gap-3 mb-6">
      <span className="text-sm text-slate-400 self-center">Detected types:</span>
      {Object.entries(counts).map(([type, count]) => (
        <span
          key={type}
          className={`px-3 py-1 rounded-full text-xs font-medium ${typeConfig[type]?.color || "text-slate-400 bg-slate-700"}`}
        >
          {count} {typeConfig[type]?.label || type}
        </span>
      ))}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Main Dashboard Component
// ─────────────────────────────────────────────────────────────────────────────
const Dashboard = () => {
  // ── State ──────────────────────────────────────────────────────────────────
  const [uploadState, setUploadState] = useState({
    isLoading: false,
    error: null,
  });

  // Core data profile returned from backend after upload
  const [dataProfile, setDataProfile] = useState(null);
  /*
   * dataProfile shape (from backend):
   * {
   *   session_id: string,
   *   file_name: string,
   *   row_count: number,
   *   column_count: number,
   *   schema: { col_name: "Numerical" | "Categorical" | "Datetime" },
   *   kpi_stats: { col_name: { mean, sum, min, max, ... } },
   *   sample_data: [ { col: value, ... }, ... ]   // first N rows for charts
   * }
   */

  // ML prediction results
  const [predictionResults, setPredictionResults] = useState(null);

  // Visualization filters
  const [filters, setFilters] = useState({});

  // ── Handlers ───────────────────────────────────────────────────────────────

  /**
   * Called by FileUploader on successful file selection.
   * Sends file to backend, receives full data profile.
   */
  const handleFileUpload = useCallback(async (file) => {
    setUploadState({ isLoading: true, error: null });
    setDataProfile(null);
    setPredictionResults(null);
    setFilters({});

    try {
      const profile = await uploadFile(file);
      setDataProfile(profile);
    } catch (err) {
      setUploadState((prev) => ({
        ...prev,
        error: err.message || "Failed to process the uploaded file.",
      }));
    } finally {
      setUploadState((prev) => ({ ...prev, isLoading: false }));
    }
  }, []);

  /**
   * Called by PredictionPanel when ML results are returned.
   */
  const handlePredictionComplete = useCallback((results) => {
    setPredictionResults(results);
  }, []);

  /**
   * Handle filter changes from FilterSidebar
   */
  const handleFilterChange = useCallback((newFilters) => {
    setFilters(newFilters);
  }, []);

  // ── Derived Data ───────────────────────────────────────────────────────────

  /**
   * Build KPI cards from numerical column stats.
   * Returns array of { title, value, subtitle, trend } objects.
   */
  const buildKpiCards = (profile) => {
    if (!profile?.kpi_stats) return [];

    return Object.entries(profile.kpi_stats)
      .slice(0, 6) // Show up to 6 KPI cards
      .map(([colName, stats]) => ({
        title: colName.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        value: formatNumber(stats.mean),
        subtitle: `Range: ${formatNumber(stats.min)} - ${formatNumber(stats.max)}`,
        trend: stats.trend || null,
        icon: "📊",
      }));
  };

  const kpiCards = dataProfile ? buildKpiCards(dataProfile) : [];

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <MainLayout>
      <div className="min-h-screen bg-slate-900">
        <div className="flex">
          {/* Filter Sidebar */}
          {dataProfile && (
            <FilterSidebar
              schema={dataProfile.schema}
              filters={filters}
              onFilterChange={handleFilterChange}
              className="w-80"
            />
          )}

          {/* Main Content */}
          <div className="flex-1 space-y-8 p-6 max-w-screen-2xl mx-auto">
            {/* ── Page Title ─────────────────────────────────────────────────── */}
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  BI & Analytics Platform
                </h1>
                <p className="mt-1 text-sm text-slate-400">
                  Upload your dataset to automatically profile, visualize, and predict.
                </p>
              </div>
              {dataProfile && (
                <div className="hidden md:flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-sm text-slate-300">
                    Session active: <code className="text-blue-400">{dataProfile.file_name}</code>
                  </span>
                </div>
              )}
            </div>

            {/* ── Section 1: File Upload ─────────────────────────────────────── */}
            <section
              className="rounded-xl border border-slate-700 bg-slate-800/50 p-6"
              aria-label="Data Upload"
            >
              <SectionHeader
                icon={icons.database}
                title="Data Ingestion"
                subtitle="Upload a CSV or Excel file. The system will auto-detect all column types."
                badge={
                  dataProfile
                    ? { label: "Data Loaded", variant: "success" }
                    : { label: "Awaiting Upload", variant: "neutral" }
                }
              />

              <FileUploader
                onFileSelect={handleFileUpload}
                isLoading={uploadState.isLoading}
                acceptedTypes=".csv,.xlsx,.xls"
              />

              {/* Upload Loading State */}
              {uploadState.isLoading && (
                <div className="mt-6 flex items-center gap-4 p-4 rounded-lg bg-slate-700/50">
                  <Loader size="sm" />
                  <div>
                    <p className="text-sm font-medium text-white">Profiling your data...</p>
                    <p className="text-xs text-slate-400">
                      Detecting schema, computing statistics, preparing visualizations.
                    </p>
                  </div>
                </div>
              )}

              {/* Upload Error */}
              {uploadState.error && !uploadState.isLoading && (
                <div className="mt-4">
                  <ErrorAlert
                    message={uploadState.error}
                    onDismiss={() => setUploadState((prev) => ({ ...prev, error: null }))}
                  />
                </div>
              )}

              {/* Profile Summary (shown after upload) */}
              {dataProfile && !uploadState.isLoading && (
                <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: "File", value: dataProfile.file_name },
                    { label: "Rows", value: formatNumber(dataProfile.row_count) },
                    { label: "Columns", value: dataProfile.column_count },
                    { label: "Session", value: dataProfile.session_id.slice(0, 8) + "..." },
                  ].map((item) => (
                    <div key={item.label} className="p-3 rounded-lg bg-slate-700/50 border border-slate-600">
                      <p className="text-xs text-slate-400 mb-1">{item.label}</p>
                      <p className="text-sm font-semibold text-white truncate" title={item.value}>
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* ── Sections below are ONLY rendered after successful upload ──── */}
            {dataProfile && (
              <>
                {/* ── Section 2: KPI Stats Grid ─────────────────────────────── */}
                {kpiCards.length > 0 && (
                  <section aria-label="KPI Metrics">
                    <SectionHeader
                      icon={icons.chart}
                      title="Key Performance Indicators"
                      subtitle="Auto-computed statistics from all numerical columns in your dataset."
                    />
                    <StatsGrid stats={kpiCards} />
                  </section>
                )}

                {/* ── Section 3: Dynamic Data Visualizer ────────────────────── */}
                <section aria-label="Data Visualizations">
                  <SectionHeader
                    icon={icons.chart}
                    title="Dynamic Visualizations"
                    subtitle="Smart charts automatically selected based on detected column types."
                  />
                  <SchemaSummary schema={dataProfile.schema} />
                  <DataVisualizer
                    schema={dataProfile.schema}
                    data={dataProfile.sample_data}
                    title="Data Insights"
                  />
                </section>

                {/* ── Section 4: Prediction Engine ─────────────────────────── */}
                <section aria-label="ML Prediction Engine">
                  <SectionHeader
                    icon={icons.brain}
                    title="Predictive Analytics Engine"
                    subtitle="Select a target column. AutoML will pick the best model automatically."
                    badge={{ label: "AI Powered", variant: "info" }}
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    {/* Prediction Configuration Panel (left) */}
                    <div className="lg:col-span-2">
                      <PredictionPanel
                        sessionId={dataProfile.session_id}
                        schema={dataProfile.schema}
                        onPredictionComplete={handlePredictionComplete}
                      />
                    </div>

                    {/* Results Display (right) */}
                    <div className="lg:col-span-3">
                      {predictionResults ? (
                        <ResultsDisplay results={predictionResults} />
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full min-h-[200px] rounded-xl border border-dashed border-slate-600 text-slate-500 gap-2">
                          <div className="text-4xl">🤖</div>
                          <p className="text-sm">
                            Configure and run a prediction to see results here.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* ── Empty State (no upload yet) ──────────────────────────────── */}
            {!dataProfile && !uploadState.isLoading && (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <div className="text-6xl mb-4">📊</div>
                <h3 className="text-xl font-semibold text-slate-300 mb-2">
                  No Data Loaded Yet
                </h3>
                <p className="text-slate-500 max-w-md">
                  Upload a CSV or Excel file above to automatically generate KPI dashboards,
                  interactive visualizations, and ML-powered predictions.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export default Dashboard;