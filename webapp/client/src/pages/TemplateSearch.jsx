import React, { useState, useRef, useEffect, useCallback } from "react";
import { useConnection } from "../App";
import { searchTemplatesByName } from "../api";
import ResultTable from "../components/ResultTable";
import GoogleSheetExport from "../components/GoogleSheetExport";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import { Search, X, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function TemplateSearch() {
  const { connection } = useConnection();
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searching, setSearching] = useState(false);
  const [selectedResults, setSelectedResults] = useState([]);
  const [error, setError] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const inputRef = useRef();
  const dropdownRef = useRef();
  const debounceRef = useRef();

  const fetchSuggestions = useCallback(
    async (text) => {
      if (!text.trim()) {
        setSuggestions([]);
        setShowDropdown(false);
        return;
      }
      setSearching(true);
      setError("");
      try {
        const data = await searchTemplatesByName({
          ...connection,
          searchText: text,
          limit: 50,
        });
        setSuggestions(data.data || []);
        setShowDropdown(true);
        setHighlightIdx(-1);
      } catch (err) {
        setError(err.message);
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    },
    [connection]
  );

  function handleInputChange(e) {
    const val = e.target.value;
    setSearchText(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(val), 300);
  }

  function handleSelectTemplate(tpl) {
    setSelectedResults((prev) => {
      if (prev.find((r) => r.template_id === tpl.template_id)) return prev;
      return [...prev, tpl];
    });
    setShowDropdown(false);
  }

  function handleSelectAll() {
    setSelectedResults((prev) => {
      const existing = new Set(prev.map((r) => r.template_id));
      const newOnes = suggestions.filter((s) => !existing.has(s.template_id));
      return [...prev, ...newOnes];
    });
    setShowDropdown(false);
  }

  function handleRemoveResult(templateId) {
    setSelectedResults((prev) => prev.filter((r) => r.template_id !== templateId));
  }

  function handleClearAll() {
    setSelectedResults([]);
  }

  function handleKeyDown(e) {
    if (!showDropdown || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && highlightIdx >= 0) {
      e.preventDefault();
      handleSelectTemplate(suggestions[highlightIdx]);
    } else if (e.key === "Escape") {
      setShowDropdown(false);
    }
  }

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target) &&
        inputRef.current &&
        !inputRef.current.contains(e.target)
      ) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Highlight matching text
  function highlightMatch(name) {
    if (!searchText.trim()) return name;
    try {
      const escaped = searchText.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = escaped.replace(/\s+/g, ".*");
      const regex = new RegExp(`(${pattern})`, "ig");
      const parts = name.split(regex);
      return parts.map((part, i) =>
        regex.test(part) ? (
          <mark key={i} className="bg-yellow-200 text-yellow-900 rounded px-0.5">
            {part}
          </mark>
        ) : (
          part
        )
      );
    } catch {
      return name;
    }
  }

  const categoryLabels = { 0: "Template", 1: "Form", 2: "Sub-Form", 3: "Order" };

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Search className="w-6 h-6 text-emerald-600" /> Template Search
        </h2>
        <p className="text-gray-500 mt-1">
          Search templates by name — supports partial text, spaces, and flexible matching
        </p>
      </div>

      {/* Search input */}
      <div className="relative mb-6">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Search by Template Name
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              ref={inputRef}
              type="text"
              value={searchText}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onFocus={() => suggestions.length > 0 && setShowDropdown(true)}
              placeholder='Type template name... e.g. "skilled nurse visit" or "poc"'
              className="w-full pl-11 pr-10 py-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              autoComplete="off"
            />
            {searchText && (
              <button
                onClick={() => {
                  setSearchText("");
                  setSuggestions([]);
                  setShowDropdown(false);
                  inputRef.current?.focus();
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            {searching && (
              <div className="absolute right-10 top-1/2 -translate-y-1/2">
                <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>

          {/* Autocomplete dropdown */}
          {showDropdown && (
            <div
              ref={dropdownRef}
              className="absolute z-50 left-5 right-5 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-[400px] overflow-y-auto"
            >
              {suggestions.length === 0 && !searching && (
                <div className="px-4 py-3 text-sm text-gray-500">
                  No templates found for "{searchText}"
                </div>
              )}
              {suggestions.length > 0 && (
                <>
                  <div className="px-4 py-2 border-b border-gray-100 bg-gray-50/80 flex items-center justify-between sticky top-0">
                    <span className="text-xs text-gray-500 font-medium">
                      {suggestions.length} match{suggestions.length !== 1 ? "es" : ""} found
                    </span>
                    <button
                      onClick={handleSelectAll}
                      className="text-xs font-medium text-emerald-600 hover:text-emerald-700"
                    >
                      + Add All to Results
                    </button>
                  </div>
                  {suggestions.map((tpl, idx) => {
                    const isAlreadySelected = selectedResults.some(
                      (r) => r.template_id === tpl.template_id
                    );
                    return (
                      <div
                        key={tpl.template_id + "-" + idx}
                        onClick={() => !isAlreadySelected && handleSelectTemplate(tpl)}
                        className={`px-4 py-2.5 flex items-center gap-3 cursor-pointer border-b border-gray-50 last:border-0 transition-colors ${
                          highlightIdx === idx
                            ? "bg-emerald-50"
                            : isAlreadySelected
                            ? "bg-gray-50 opacity-50 cursor-default"
                            : "hover:bg-gray-50"
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-gray-900 truncate">
                            {highlightMatch(tpl.name)}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-emerald-600 font-mono font-medium">
                              #{tpl.template_id}
                            </span>
                            {tpl.purpose && (
                              <span className="text-xs text-gray-400">• {tpl.purpose}</span>
                            )}
                            {tpl.care_type && (
                              <span className="text-xs text-gray-400">• {tpl.care_type}</span>
                            )}
                            {tpl.category !== undefined && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-600">
                                {categoryLabels[tpl.category] || `Cat ${tpl.category}`}
                              </span>
                            )}
                          </div>
                        </div>
                        {isAlreadySelected ? (
                          <span className="text-[10px] text-gray-400 font-medium">ADDED</span>
                        ) : (
                          <ArrowRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <ErrorBanner message={error} />

      {/* Selected results */}
      {selectedResults.length > 0 && (
        <>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-700">
              Selected Templates ({selectedResults.length})
            </h3>
            <button
              onClick={handleClearAll}
              className="text-xs font-medium text-red-500 hover:text-red-700"
            >
              Clear All
            </button>
          </div>

          {/* Chips */}
          <div className="flex flex-wrap gap-2 mb-4">
            {selectedResults.map((tpl) => (
              <span
                key={tpl.template_id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-full text-xs font-medium border border-emerald-200"
              >
                <span className="font-mono">#{tpl.template_id}</span>
                <span className="text-emerald-500">—</span>
                <span className="max-w-[200px] truncate">{tpl.name}</span>
                <button
                  onClick={() => handleRemoveResult(tpl.template_id)}
                  className="ml-0.5 text-emerald-400 hover:text-red-500 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <ResultTable
            data={selectedResults}
            columns={[
              "template_id",
              "name",
              "purpose",
              "care_type",
              "category",
              "lob",
              "oldFormId",
              "componentCount",
            ]}
            title="Search Results"
            linkColumn="template_id"
            linkPrefix="/template/"
          />
          <GoogleSheetExport rows={selectedResults} />
        </>
      )}
    </div>
  );
}
