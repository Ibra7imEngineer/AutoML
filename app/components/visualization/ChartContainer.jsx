// frontend/src/components/visualization/ChartContainer.jsx
/**
 * ChartContainer Component — Responsive Chart Wrapper
 * ====================================================
 * Provides a reusable, responsive container for chart components.
 * Features:
 * - Automatic responsive sizing
 * - Loading and error states
 * - Export functionality
 * - Smooth animations
 * - Professional styling with dark theme
 */

import React from "react";

// ─────────────────────────────────────────────────────────────────────────────
// ChartContainer Component
// ─────────────────────────────────────────────────────────────────────────────

const ChartContainer = ({
  title,
  subtitle,
  children,
  isLoading = false,
  error = null,
  onExport = null,
  className = "",
  size = "medium", // small, medium, large
}) => {
  const sizeMap = {
    small: "h-64",
    medium: "h-80",
    large: "h-96",
  };

  const handleExport = () => {
    if (onExport) {
      onExport();
    } else {
      // Default: take screenshot of chart
      console.log("Export chart functionality");
    }
  };

  return (
    <div
      className={`rounded-xl border border-slate-700 bg-gradient-to-br from-slate-800/50 to-slate-900/50 p-6 transition-all hover:border-slate-600 ${className}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h4 className="text-sm font-semibold text-white">{title}</h4>
          {subtitle && (
            <p className="text-xs text-slate-400 mt-1">{subtitle}</p>
          )}
        </div>
        {onExport && (
          <button
            onClick={handleExport}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/50 transition-colors"
            title="Export chart"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
          </button>
        )}
      </div>

      {/* Content */}
      <div
        className={`relative ${sizeMap[size]} w-full rounded-lg bg-slate-900/50 border border-slate-700/50 overflow-hidden`}
      >
        {isLoading ? (
          // Loading State
          <div className="flex items-center justify-center h-full">
            <div className="space-y-3 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-cyan-500/10 animate-pulse">
                <svg
                  className="w-6 h-6 text-cyan-400 animate-spin"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
              </div>
              <p className="text-sm text-slate-400">Loading chart data...</p>
            </div>
          </div>
        ) : error ? (
          // Error State
          <div className="flex items-center justify-center h-full p-4">
            <div className="text-center space-y-2">
              <svg
                className="w-12 h-12 mx-auto text-red-400/50"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <p className="text-sm font-medium text-red-400">Error loading chart</p>
              <p className="text-xs text-slate-400">{error}</p>
            </div>
          </div>
        ) : (
          // Content
          <div className="w-full h-full">
            {children}
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="mt-4 flex items-center justify-between">
        <p className="text-xs text-slate-500">
          {isLoading ? "Rendering..." : "Chart rendered"}
        </p>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400/50"></span>
          <span className="text-xs text-slate-400">Live Data</span>
        </div>
      </div>
    </div>
  );
};

export default ChartContainer;
