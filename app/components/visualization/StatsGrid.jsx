// frontend/src/components/visualization/StatsGrid.jsx
/**
 * StatsGrid Component — KPI Dashboard
 * ====================================
 * Displays high-level statistics and KPIs in a modern card-based grid.
 * Features:
 * - Auto-layout responsive grid
 * - Icon indicators per metric type
 * - Trend indicators (up/down/neutral)
 * - Professional dark theme styling
 * - Smooth animations
 */

import React, { useMemo } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// Icons for different metric types
// ─────────────────────────────────────────────────────────────────────────────

const ICONS = {
  average: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  ),
  total: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  trend: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
    </svg>
  ),
  range: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
    </svg>
  ),
  count: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4" />
    </svg>
  ),
};

// ─────────────────────────────────────────────────────────────────────────────
// Utility Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Format numbers with appropriate units (K, M, B)
 */
const formatValue = (value) => {
  if (typeof value !== "number") return String(value);
  
  if (Math.abs(value) >= 1e9) {
    return (value / 1e9).toFixed(1) + "B";
  }
  if (Math.abs(value) >= 1e6) {
    return (value / 1e6).toFixed(1) + "M";
  }
  if (Math.abs(value) >= 1e3) {
    return (value / 1e3).toFixed(1) + "K";
  }
  
  return typeof value === "number" ? value.toFixed(2) : value;
};

/**
 * Determine trend indicator based on comparison
 */
const getTrendIndicator = (current, previous) => {
  if (previous === undefined) return { direction: "neutral", icon: "–" };
  if (current > previous) return { direction: "up", icon: "↑" };
  if (current < previous) return { direction: "down", icon: "↓" };
  return { direction: "neutral", icon: "–" };
};

// ─────────────────────────────────────────────────────────────────────────────
// Stat Card Component
// ─────────────────────────────────────────────────────────────────────────────

const StatCard = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  unit = "",
  color = "cyan",
}) => {
  const colorMap = {
    cyan: "bg-cyan-500/10 border-cyan-500/30 text-cyan-400",
    emerald: "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
    amber: "bg-amber-500/10 border-amber-500/30 text-amber-400",
    purple: "bg-purple-500/10 border-purple-500/30 text-purple-400",
    blue: "bg-blue-500/10 border-blue-500/30 text-blue-400",
  };

  const trendColorMap = {
    up: "text-emerald-400 bg-emerald-500/10",
    down: "text-red-400 bg-red-500/10",
    neutral: "text-slate-400 bg-slate-500/10",
  };

  return (
    <div className={`p-5 rounded-lg border ${colorMap[color]} transition-all hover:shadow-lg hover:shadow-cyan-500/20`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {title}
          </p>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
          )}
        </div>
        <div className="flex-shrink-0 opacity-50">
          {icon}
        </div>
      </div>

      {/* Value */}
      <div className="flex items-end justify-between">
        <div>
          <p className="text-2xl font-bold text-white">
            {formatValue(value)}{unit}
          </p>
        </div>
        {trend && (
          <span
            className={`px-2 py-1 rounded text-xs font-semibold flex items-center gap-1 ${
              trendColorMap[trend.direction]
            }`}
          >
            {trend.icon}
          </span>
        )}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Main StatsGrid Component
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Props:
 * @param {Object} stats - Statistics object from backend
 *   {
 *     columnName: {
 *       mean: number,
 *       sum: number,
 *       min: number,
 *       max: number,
 *       std: number,
 *       count: number,
 *       ...
 *     }
 *   }
 * @param {number} rowCount - Total number of rows
 * @param {number} columnCount - Total number of columns
 * @param {string} title - Grid title
 */
const StatsGrid = ({ stats, rowCount, columnCount, title = "Data Statistics" }) => {
  // Build stat cards from data
  const statCards = useMemo(() => {
    if (!stats || Object.keys(stats).length === 0) return [];

    return Object.entries(stats)
      .slice(0, 8) // Limit to 8 cards
      .map(([colName, colStats], index) => {
        const colors = ["cyan", "emerald", "amber", "purple", "blue"];
        const color = colors[index % colors.length];
        
        // Determine which metric to show
        let displayValue = colStats.mean || colStats.count || 0;
        let displayLabel = "Mean";
        let displayIcon = ICONS.average;
        
        if (colStats.mean !== undefined) {
          displayValue = colStats.mean;
          displayLabel = "Mean";
          displayIcon = ICONS.average;
        } else if (colStats.sum !== undefined) {
          displayValue = colStats.sum;
          displayLabel = "Total";
          displayIcon = ICONS.total;
        } else if (colStats.count !== undefined) {
          displayValue = colStats.count;
          displayLabel = "Count";
          displayIcon = ICONS.count;
        }

        const trend = getTrendIndicator(
          colStats.mean || colStats.sum,
          colStats.previous_mean || colStats.previous_sum
        );

        return (
          <StatCard
            key={colName}
            title={colName.replace(/_/g, " ")}
            subtitle={`${displayLabel} • σ ${(colStats.std || 0).toFixed(2)}`}
            value={displayValue}
            icon={displayIcon}
            trend={trend}
            color={color}
          />
        );
      });
  }, [stats]);

  // Metadata cards
  const metadataCards = [
    {
      title: "Total Records",
      value: rowCount,
      icon: ICONS.count,
      color: "blue",
    },
    {
      title: "Columns",
      value: columnCount,
      icon: ICONS.range,
      color: "purple",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Title */}
      <div>
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        <p className="text-sm text-slate-400 mt-1">
          Key metrics and statistics from your dataset
        </p>
      </div>

      {/* Stats Grid */}
      {statCards.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Metadata first */}
          {metadataCards.map((card, index) => (
            <StatCard
              key={`metadata-${index}`}
              title={card.title}
              value={card.value}
              icon={card.icon}
              color={card.color}
            />
          ))}

          {/* Then statistics */}
          {statCards}
        </div>
      ) : (
        <div className="p-8 rounded-lg border border-slate-700 bg-slate-800/50 text-center">
          <p className="text-slate-400">No statistics available</p>
        </div>
      )}
    </div>
  );
};

export default StatsGrid;
