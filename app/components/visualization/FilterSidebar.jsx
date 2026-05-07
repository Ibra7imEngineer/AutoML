// frontend/src/components/visualization/FilterSidebar.jsx
/**
 * FilterSidebar Component — Column Selection & Filtering
 * =======================================================
 * Allows users to manually select which columns to visualize
 * and filter data based on column values.
 *
 * Features:
 * - Column type indicators (Numerical, Categorical, DateTime)
 * - Multi-select for visualization
 * - Range filters for numerical columns
 * - Search functionality
 * - Collapsible design for mobile
 */

import React, { useState, useMemo } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const TYPE_CONFIG = {
  Numerical: {
    color: "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
    icon: "123",
    label: "Numerical",
  },
  Categorical: {
    color: "bg-purple-500/10 border-purple-500/30 text-purple-400",
    icon: "ABC",
    label: "Categorical",
  },
  Datetime: {
    color: "bg-amber-500/10 border-amber-500/30 text-amber-400",
    icon: "📅",
    label: "DateTime",
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// FilterSidebar Component
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Props:
 * @param {Object} schema - Column types { colName: "Numerical"|"Categorical"|"Datetime" }
 * @param {Array} selectedColumns - Currently selected column names
 * @param {Function} onSelectionChange - Callback when selection changes
 * @param {boolean} isOpen - Whether sidebar is visible (for mobile)
 * @param {Function} onClose - Close sidebar on mobile
 */
const FilterSidebar = ({
  schema,
  selectedColumns = [],
  onSelectionChange = () => {},
  isOpen = true,
  onClose = () => {},
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedFilters, setExpandedFilters] = useState({});

  // Filter columns based on search
  const filteredColumns = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return Object.keys(schema).filter(col =>
      col.toLowerCase().includes(query)
    );
  }, [schema, searchQuery]);

  // Group columns by type
  const columnsByType = useMemo(() => {
    const grouped = {
      Numerical: [],
      Categorical: [],
      Datetime: [],
    };

    filteredColumns.forEach(col => {
      const type = schema[col];
      if (grouped[type]) {
        grouped[type].push(col);
      }
    });

    return grouped;
  }, [filteredColumns, schema]);

  const handleColumnToggle = (colName) => {
    const newSelection = selectedColumns.includes(colName)
      ? selectedColumns.filter(c => c !== colName)
      : [...selectedColumns, colName];

    onSelectionChange(newSelection);
  };

  const handleSelectAll = (type) => {
    const allOfType = columnsByType[type];
    const allSelected = allOfType.every(col => selectedColumns.includes(col));

    const newSelection = allSelected
      ? selectedColumns.filter(c => !allOfType.includes(c))
      : [...new Set([...selectedColumns, ...allOfType])];

    onSelectionChange(newSelection);
  };

  const handleClearAll = () => {
    onSelectionChange([]);
  };

  // Count selected
  const selectedCount = selectedColumns.length;
  const totalColumns = Object.keys(schema).length;

  return (
    <>
      {/* Mobile Overlay */}
      {!isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-64 bg-slate-900 border-r border-slate-700 transform transition-transform duration-200 ease-out md:transform-none ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } flex flex-col`}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-700">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-white text-sm">Column Selection</h3>
            <button
              onClick={onClose}
              className="md:hidden p-1 hover:bg-slate-800 rounded"
            >
              <svg
                className="w-4 h-4 text-slate-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Selection Counter */}
          <div className="inline-block px-3 py-1 rounded-full text-xs font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
            {selectedCount} of {totalColumns} selected
          </div>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-slate-700">
          <div className="relative">
            <input
              type="text"
              placeholder="Search columns..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
            />
            <svg
              className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="p-3 border-b border-slate-700 flex gap-2">
          <button
            onClick={() => handleSelectAll("Numerical")}
            className="flex-1 px-3 py-1.5 rounded text-xs font-medium bg-slate-700/50 hover:bg-slate-700 text-slate-300 transition-colors"
            title="Select all numerical columns"
          >
            All Num
          </button>
          <button
            onClick={() => handleSelectAll("Categorical")}
            className="flex-1 px-3 py-1.5 rounded text-xs font-medium bg-slate-700/50 hover:bg-slate-700 text-slate-300 transition-colors"
            title="Select all categorical columns"
          >
            All Cat
          </button>
          <button
            onClick={handleClearAll}
            className="flex-1 px-3 py-1.5 rounded text-xs font-medium bg-slate-700/50 hover:bg-slate-700 text-slate-300 transition-colors"
            title="Clear all selections"
          >
            Clear
          </button>
        </div>

        {/* Column Groups */}
        <div className="flex-1 overflow-y-auto">
          {Object.entries(columnsByType).map(([type, columns]) => {
            if (columns.length === 0) return null;

            const isExpanded = expandedFilters[type] !== false;
            const typeInfo = TYPE_CONFIG[type];
            const allSelected = columns.every(col => selectedColumns.includes(col));
            const someSelected = columns.some(col => selectedColumns.includes(col));

            return (
              <div key={type} className="border-b border-slate-700">
                {/* Group Header */}
                <button
                  onClick={() =>
                    setExpandedFilters(prev => ({
                      ...prev,
                      [type]: !prev[type],
                    }))
                  }
                  className="w-full p-4 flex items-center justify-between hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      indeterminate={someSelected && !allSelected}
                      onChange={() => handleSelectAll(type)}
                      className="w-4 h-4 rounded border-slate-600 text-cyan-500 focus:ring-cyan-500 cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    />
                    <span className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold ${typeInfo.color}`}>
                      {typeInfo.icon}
                    </span>
                    <span className="text-sm font-medium text-white">
                      {typeInfo.label}
                    </span>
                    <span className="text-xs text-slate-500 ml-auto">
                      {columns.length}
                    </span>
                  </div>
                  <svg
                    className={`w-4 h-4 text-slate-500 transition-transform ${
                      isExpanded ? "" : "-rotate-90"
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 14l-7 7m0 0l-7-7m7 7V3"
                    />
                  </svg>
                </button>

                {/* Column List */}
                {isExpanded && (
                  <div className="px-4 py-2 space-y-2 bg-slate-800/30">
                    {columns.map(col => (
                      <label
                        key={col}
                        className="flex items-center gap-3 p-2 rounded hover:bg-slate-700/50 cursor-pointer transition-colors group"
                      >
                        <input
                          type="checkbox"
                          checked={selectedColumns.includes(col)}
                          onChange={() => handleColumnToggle(col)}
                          className="w-4 h-4 rounded border-slate-600 text-cyan-500 focus:ring-cyan-500 cursor-pointer"
                        />
                        <span className="flex-1 text-sm text-slate-300 truncate group-hover:text-white transition-colors">
                          {col}
                        </span>
                        <span className="text-xs text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                          {type === "Numerical" ? "📊" : type === "Categorical" ? "🏷️" : "📅"}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Info */}
        <div className="p-4 border-t border-slate-700 bg-slate-800/50">
          <p className="text-xs text-slate-500 text-center">
            Select columns to customize visualizations
          </p>
        </div>
      </aside>
    </>
  );
};

export default FilterSidebar;
