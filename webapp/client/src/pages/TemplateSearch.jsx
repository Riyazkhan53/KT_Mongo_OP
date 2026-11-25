import React, { useState, useRef, useEffect, useCallback } from "react";
import { useConnection } from "../App";
import { searchTemplatesByName, searchTemplatesByLinkedSubform, searchComponents, fetchTemplatesByCategory } from "../api";
import ResultTable from "../components/ResultTable";
import GoogleSheetExport from "../components/GoogleSheetExport";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import { Search, X, ArrowRight, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function TemplateSearch() {
  const { connection } = useConnection();
  const navigate = useNavigate();
  const [searchMode, setSearchMode] = useState("name");
  const [searchText, setSearchText] = useState("");
  const [componentCid, setComponentCid] = useState("StandardScales");
  const [selectedSubform, setSelectedSubform] = useState(null);
  const [showLinkedParents, setShowLinkedParents] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searching, setSearching] = useState(false);
  const [selectedResults, setSelectedResults] = useState([]);
  const [error, setError] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [previewComponent, setPreviewComponent] = useState(null);
  const [previewTemplates, setPreviewTemplates] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const inputRef = useRef();
  const dropdownRef = useRef();
  const debounceRef = useRef();
  const requestIdRef = useRef(0);

  const fetchSuggestions = useCallback(
    async (text, parentSearch = false) => {
      const requestId = ++requestIdRef.current;
      if (!text.trim()) {
        setSuggestions([]);
        setShowDropdown(false);
        return;
      }
      setSearching(true);
      setError("");
      try {
        let data;
        if (searchMode === "component") {
          data = await searchComponents({
            ...connection,
            searchText: text,
            limit: 50,
          });
        } else if (searchMode === "linked-subform") {
          data = parentSearch
            ? await searchTemplatesByLinkedSubform({
                ...connection,
                componentCid: componentCid.trim(),
                subformTemplateId: text.trim(),
                limit: 50,
              })
            : await searchTemplatesByName({
                ...connection,
                searchText: text,
                limit: 50,
              });
        } else {
          data = await searchTemplatesByName({
            ...connection,
            searchText: text,
            limit: 50,
          });
        }
        if (requestId !== requestIdRef.current) return;
        setSuggestions(data.data || []);
        setShowLinkedParents(parentSearch);
        setShowDropdown(true);
        setHighlightIdx(-1);
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setError(err.message);
        setSuggestions([]);
      } finally {
        if (requestId === requestIdRef.current) setSearching(false);
      }
    },
    [connection, searchMode, componentCid]
  );

  function handleInputChange(e) {
    const val = e.target.value;
    setSearchText(val);
    clearTimeout(debounceRef.current);
    requestIdRef.current++;
    setSearching(false);
    if (searchMode === "linked-subform") {
      setSelectedSubform(null);
      setShowLinkedParents(false);
      setSuggestions([]);
      setShowDropdown(false);
    }
    debounceRef.current = setTimeout(() => fetchSuggestions(val), 300);
  }

  function handleModeChange(mode) {
    clearTimeout(debounceRef.current);
    requestIdRef.current++;
    setSearching(false);
    setSearchMode(mode);
    setSearchText("");
    setSelectedSubform(null);
    setShowLinkedParents(false);
    setSuggestions([]);
    setShowDropdown(false);
    setError("");
  }

  function handleSelectTemplate(tpl) {
    setSelectedResults((prev) => {
      if (prev.find((r) => r.template_id === tpl.template_id)) return prev;
      return [...prev, tpl];
    });
    setShowDropdown(false);
  }

  function handleSelectSubform(tpl) {
    clearTimeout(debounceRef.current);
    setSelectedSubform(tpl);
    setSearchText(tpl.name);
    setSuggestions([]);
    setShowDropdown(false);
    if (componentCid.trim()) fetchSuggestions(tpl.template_id, true);
  }

  async function handleSelectComponent(option) {
    setShowDropdown(false);
    setSearching(true);
    setError("");
    try {
      const data = await fetchTemplatesByCategory({
        ...connection,
        componentLib: option.lib,
        componentCid: option.cid,
        componentVer: option.ver,
        isTest: false,
      });
      const templates = data.data || [];
      setSelectedResults((prev) => {
        const existing = new Set(prev.map((r) => r.template_id));
        const newOnes = templates.filter((t) => !existing.has(t.template_id));
        return [...prev, ...newOnes];
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  }

  async function handlePreviewComponent(option, e) {
    e.stopPropagation();
    setPreviewComponent(option);
    setPreviewTemplates([]);
    setPreviewError("");
    setPreviewLoading(true);
    try {
      const data = await fetchTemplatesByCategory({
        ...connection,
        componentLib: option.lib,
        componentCid: option.cid,
        componentVer: option.ver,
        isTest: false,
      });
      setPreviewTemplates(data.data || []);
    } catch (err) {
      setPreviewError(err.message || "Failed to load templates");
    } finally {
      setPreviewLoading(false);
    }
  }

  function handleClosePreview() {
    setPreviewComponent(null);
    setPreviewTemplates([]);
    setPreviewError("");
  }

  function handleSelectAll() {
    if (searchMode === "component") return;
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
    if (searchMode === "linked-subform" && e.key === "Enter" && (!showDropdown || highlightIdx < 0)) {
      e.preventDefault();
      const id = selectedSubform?.template_id || (/^\d+$/.test(searchText.trim()) ? searchText.trim() : "");
      if (componentCid.trim() && id) {
        clearTimeout(debounceRef.current);
        fetchSuggestions(id, true);
      }
      return;
    }
    if (!showDropdown || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && highlightIdx >= 0) {
      e.preventDefault();
      if (searchMode === "component") {
        handleSelectComponent(suggestions[highlightIdx]);
      } else if (searchMode === "linked-subform" && !showLinkedParents) {
        handleSelectSubform(suggestions[highlightIdx]);
      } else {
        handleSelectTemplate(suggestions[highlightIdx]);
      }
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
          Search templates by name, component, or linked sub-form
        </p>
      </div>

      {/* Search input */}
      <div className="relative mb-6">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center gap-4 mb-4">
            <label className="text-sm font-medium text-gray-700">Search mode:</label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleModeChange("name")}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  searchMode === "name"
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                Template Name
              </button>
              <button
                onClick={() => handleModeChange("component")}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  searchMode === "component"
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                Component
              </button>
              <button
                onClick={() => handleModeChange("linked-subform")}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  searchMode === "linked-subform"
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                Linked Sub-Form
              </button>
            </div>
          </div>
          {searchMode === "linked-subform" && (
            <div className="mb-4">
              <label htmlFor="linked-component-cid" className="block text-sm font-medium text-gray-700 mb-2">
                Component CID
              </label>
              <input
                id="linked-component-cid"
                type="text"
                value={componentCid}
                onChange={(e) => {
                  setComponentCid(e.target.value);
                  requestIdRef.current++;
                  setSearching(false);
                  setSuggestions([]);
                  setShowDropdown(false);
                }}
                placeholder="e.g. StandardScales"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
          )}
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {searchMode === "component" ? "Search by Component Name" : searchMode === "linked-subform" ? "Search Linked Sub-Form by Name or Template ID" : "Search by Template Name"}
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
              placeholder={
                searchMode === "component"
                  ? 'Type component name... e.g. "Medical Status"'
                  : searchMode === "linked-subform"
                  ? 'Type a sub-form name or ID... e.g. "Standard" or "100000928"'
                  : 'Type template name... e.g. "skilled nurse visit" or "poc"'
              }
              className="w-full pl-11 pr-10 py-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              autoComplete="off"
            />
            {searchText && (
              <button
                onClick={() => {
                  setSearchText("");
                  clearTimeout(debounceRef.current);
                  requestIdRef.current++;
                  setSearching(false);
                  setSelectedSubform(null);
                  setShowLinkedParents(false);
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
          {searchMode === "linked-subform" && (
            <div className="mt-3">
              {selectedSubform && (
                <p className="text-xs text-gray-600 mb-2">
                  Selected sub-form: {selectedSubform.name} (#{selectedSubform.template_id})
                </p>
              )}
              <button
                onClick={() => {
                  clearTimeout(debounceRef.current);
                  fetchSuggestions(selectedSubform?.template_id || searchText, true);
                }}
                disabled={!componentCid.trim() || !(selectedSubform?.template_id || /^\d+$/.test(searchText.trim())) || searching}
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Find Parent Templates
              </button>
              {!selectedSubform && searchText.trim() && !/^\d+$/.test(searchText.trim()) && (
                <p className="text-xs text-gray-500 mt-2">Select a matching sub-form to find its parent templates.</p>
              )}
            </div>
          )}

          {/* Autocomplete dropdown */}
          {showDropdown && (
            <div
              ref={dropdownRef}
              className="absolute z-50 left-5 right-5 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-[400px] overflow-y-auto"
            >
              {suggestions.length === 0 && !searching && (
                <div className="px-4 py-3 text-sm text-gray-500">
                  {searchMode === "linked-subform" && showLinkedParents
                    ? "No parent templates found with this linked sub-form."
                    : `No templates found for "${searchText}"`}
                </div>
              )}
              {suggestions.length > 0 && (
                <>
                  <div className="px-4 py-2 border-b border-gray-100 bg-gray-50/80 flex items-center justify-between sticky top-0">
                    <span className="text-xs text-gray-500 font-medium">
                      {searchMode === "linked-subform" && showLinkedParents ? "Parent templates: " : ""}
                      {suggestions.length} match{suggestions.length !== 1 ? "es" : ""} found
                    </span>
                    {(searchMode === "name" || (searchMode === "linked-subform" && showLinkedParents)) && (
                      <button
                        onClick={handleSelectAll}
                        className="text-xs font-medium text-emerald-600 hover:text-emerald-700"
                      >
                        + Add All to Results
                      </button>
                    )}
                  </div>
                  {searchMode === "component"
                    ? suggestions.map((opt, idx) => (
                        <div
                          key={`${opt.cid}-${opt.ver}-${idx}`}
                          onClick={() => handleSelectComponent(opt)}
                          className={`px-4 py-2.5 flex items-center gap-3 cursor-pointer border-b border-gray-50 last:border-0 transition-colors hover:bg-gray-50 ${
                            highlightIdx === idx ? "bg-emerald-50" : ""
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-gray-900 truncate">
                              {opt.label}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-xs text-emerald-600 font-mono font-medium">
                                {opt.lib || "no-lib"} / {opt.cid}
                              </span>
                              <span className="text-xs text-gray-400">• ver {opt.ver}</span>
                            </div>
                          </div>
                          <button
                            onClick={(e) => handlePreviewComponent(opt, e)}
                            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-50 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" /> View Templates
                          </button>
                          <ArrowRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
                        </div>
                      ))
                    : suggestions.map((tpl, idx) => {
                        const selectingSubform = searchMode === "linked-subform" && !showLinkedParents;
                        const isAlreadySelected = !selectingSubform && selectedResults.some(
                          (r) => r.template_id === tpl.template_id
                        );
                        return (
                          <div
                            key={tpl.template_id + "-" + idx}
                            onClick={() => !isAlreadySelected && (selectingSubform ? handleSelectSubform(tpl) : handleSelectTemplate(tpl))}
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
                                {searchMode === "linked-subform" && showLinkedParents ? tpl.name : highlightMatch(tpl.name)}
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
                            {tpl.template_id && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/template/${tpl.template_id}`);
                                }}
                                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-50 transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" /> View
                              </button>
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
            columns={searchMode === "linked-subform"
              ? ["template_id", "name"]
              : ["template_id", "name", "purpose", "care_type", "category", "lob", "oldFormId", "componentCount"]}
            title="Search Results"
            linkColumn="template_id"
            linkPrefix="/template/"
          />
          <GoogleSheetExport rows={selectedResults} />
        </>
      )}

      {/* Component Templates Preview Modal */}
      {previewComponent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h3 className="text-base font-semibold text-gray-900">
                  Templates for {previewComponent.label}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {previewComponent.lib || "no-lib"} / {previewComponent.cid} • ver {previewComponent.ver}
                </p>
              </div>
              <button
                onClick={handleClosePreview}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-5">
              {previewLoading && (
                <div className="flex items-center gap-2 text-sm text-gray-500 py-8">
                  <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                  Loading templates...
                </div>
              )}

              {previewError && !previewLoading && (
                <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm p-3">
                  {previewError}
                </div>
              )}

              {!previewLoading && !previewError && previewTemplates.length === 0 && (
                <p className="text-sm text-gray-500 py-8">No templates found for this component.</p>
              )}

              {!previewLoading && !previewError && previewTemplates.length > 0 && (
                <div className="space-y-2">
                  {previewTemplates.map((tpl) => {
                    const isAdded = selectedResults.some((r) => r.template_id === tpl.template_id);
                    return (
                      <div
                        key={tpl.template_id}
                        className="flex items-center justify-between px-4 py-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-gray-900 truncate">
                            {tpl.name}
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
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button
                            onClick={() => navigate(`/template/${tpl.template_id}`)}
                            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 px-2 py-1.5 rounded hover:bg-blue-50 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" /> View
                          </button>
                          <button
                            onClick={() => {
                              if (!isAdded) {
                                setSelectedResults((prev) => [...prev, tpl]);
                              }
                            }}
                            disabled={isAdded}
                            className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                              isAdded
                                ? "bg-gray-100 text-gray-400 border-gray-200 cursor-default"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            }`}
                          >
                            {isAdded ? "Added" : "Add"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-5 py-4 border-t border-gray-100 flex justify-end">
              <button
                onClick={handleClosePreview}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
