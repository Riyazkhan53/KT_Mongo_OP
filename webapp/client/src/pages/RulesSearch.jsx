import React, { useState } from "react";
import { useConnection } from "../App";
import { searchRules } from "../api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import GoogleSheetExport from "../components/GoogleSheetExport";
import { Search, ChevronDown, ChevronRight, Copy, Download, FileText } from "lucide-react";
import { copyToClipboard } from "../utils/clipboard";

function syntaxHighlight(json) {
  if (typeof json !== "string") json = JSON.stringify(json, null, 2);
  json = json.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return json.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
    (match) => {
      let cls = "text-amber-600";
      if (/^"/.test(match)) {
        cls = /:$/.test(match) ? "text-blue-600 font-medium" : "text-emerald-600";
      } else if (/true|false/.test(match)) {
        cls = "text-purple-600";
      } else if (/null/.test(match)) {
        cls = "text-red-400";
      }
      return `<span class="${cls}">${match}</span>`;
    }
  );
}

function highlightKey(ruleKey, searchText) {
  if (!searchText.trim()) return ruleKey;
  try {
    const escaped = searchText.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = escaped.replace(/\s+/g, ".*");
    const regex = new RegExp(`(${pattern})`, "ig");
    const parts = ruleKey.split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark key={i} className="bg-yellow-200 text-yellow-900 rounded px-0.5">{part}</mark>
      ) : (
        part
      )
    );
  } catch {
    return ruleKey;
  }
}

function RuleCard({ ruleKey, ruleData, searchText }) {
  const [expanded, setExpanded] = useState(false);

  const evalExpr = ruleData.eval || [];
  const action = ruleData.action || {};
  const printAction = action.print || {};

  return (
    <div className="border border-gray-200 rounded-lg bg-white overflow-hidden">
      <div
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-50 transition-colors"
      >
        {expanded ? (
          <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
        )}
        <span className="font-mono text-xs font-medium text-gray-800 flex-1">
          {highlightKey(ruleKey, searchText)}
        </span>
        {printAction.printType && (
          <span
            className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
              printAction.printType === "error"
                ? "bg-red-100 text-red-700"
                : printAction.printType === "warning"
                ? "bg-amber-100 text-amber-700"
                : "bg-blue-100 text-blue-700"
            }`}
          >
            {printAction.printType}
          </span>
        )}
        {evalExpr.length > 0 && (
          <span className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
            {evalExpr[0]}
          </span>
        )}
      </div>
      {expanded && (
        <div className="border-t border-gray-100 px-3 py-2 bg-gray-50/50">
          {/* Eval expression */}
          {evalExpr.length > 0 && (
            <div className="mb-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase mb-0.5 block">Eval</label>
              <div className="flex flex-wrap gap-1">
                {evalExpr.map((e, i) => (
                  <span
                    key={i}
                    className={`inline-block px-2 py-0.5 rounded text-xs font-mono ${
                      i === 0
                        ? "bg-indigo-100 text-indigo-700 font-bold"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {e === "" ? <span className="text-gray-300 italic">""</span> : String(e)}
                  </span>
                ))}
              </div>
            </div>
          )}
          {/* Action */}
          {printAction.message && (
            <div className="mb-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase mb-0.5 block">Message</label>
              <p className={`text-xs px-2 py-1 rounded ${
                printAction.printType === "error"
                  ? "bg-red-50 text-red-800 border border-red-200"
                  : printAction.printType === "warning"
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : "bg-blue-50 text-blue-800 border border-blue-200"
              }`}>
                {printAction.message}
              </p>
            </div>
          )}
          {/* Full JSON */}
          <div>
            <label className="text-[10px] font-bold text-gray-500 uppercase mb-0.5 block">Full Rule JSON</label>
            <pre
              className="text-[11px] leading-4 bg-white border border-gray-200 rounded p-2 overflow-x-auto max-h-48 overflow-y-auto"
              dangerouslySetInnerHTML={{ __html: syntaxHighlight(ruleData) }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function DocumentRulesCard({ item, searchText }) {
  const [expanded, setExpanded] = useState(true);
  const ruleKeys = Object.keys(item.matchedRules || {});
  const categoryLabels = { 0: "Template", 1: "Form", 2: "Sub-Form", 3: "Order" };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Document header */}
      <div
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors"
      >
        {expanded ? (
          <ChevronDown className="w-5 h-5 text-gray-400 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-5 h-5 text-gray-400 flex-shrink-0" />
        )}
        <FileText className="w-4 h-4 text-emerald-500 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-gray-900">{item.name}</span>
            {item.category !== undefined && (
              <span className="text-[10px] font-medium bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded">
                {categoryLabels[item.category] || `Cat ${item.category}`}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
            <span className="font-mono text-emerald-600">#{item.template_id}</span>
            {item.purpose && <span>• {item.purpose}</span>}
            {item.care_type && <span>• {item.care_type}</span>}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
            {item.matchedRuleCount} matched
          </span>
          <span className="text-xs text-gray-400">/ {item.totalRuleCount} total rules</span>
        </div>
      </div>

      {/* Rules list */}
      {expanded && (
        <div className="border-t border-gray-100 px-4 py-3 bg-gray-50/30 space-y-2">
          {ruleKeys.map((key) => (
            <RuleCard
              key={key}
              ruleKey={key}
              ruleData={item.matchedRules[key]}
              searchText={searchText}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function RulesSearch() {
  const { connection } = useConnection();
  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function handleSearch() {
    if (!searchText.trim()) return;
    setLoading(true);
    setError("");
    setResults([]);
    setSearched(true);
    try {
      const data = await searchRules({
        ...connection,
        ruleKey: searchText,
      });
      setResults(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter") handleSearch();
  }

  // Total matched rules across all documents
  const totalMatched = results.reduce((sum, r) => sum + r.matchedRuleCount, 0);

  // Flatten rules for export
  function flattenForExport() {
    const rows = [];
    results.forEach((doc) => {
      Object.entries(doc.matchedRules).forEach(([ruleKey, rule]) => {
        const evalExpr = rule.eval || [];
        const print = rule.action?.print || {};
        rows.push({
          template_id: doc.template_id,
          name: doc.name,
          purpose: doc.purpose,
          care_type: doc.care_type,
          category: doc.category,
          rule_key: ruleKey,
          eval_operator: evalExpr[0] || "",
          eval_field: evalExpr[1] || "",
          eval_value: evalExpr.length > 2 ? String(evalExpr[2]) : "",
          message: print.message || "",
          print_type: print.printType || "",
          field_info: print.fieldInfo || "",
        });
      });
    });
    return rows;
  }

  function exportJson() {
    const rows = flattenForExport();
    if (!rows.length) return;
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rules_${searchText.replace(/\s+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function copyAllRuleKeys() {
    const keys = [];
    results.forEach((doc) => {
      Object.keys(doc.matchedRules).forEach((k) => keys.push(k));
    });
    copyToClipboard(keys.join("\n"));
  }

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Search className="w-6 h-6 text-indigo-600" /> Rules Search
        </h2>
        <p className="text-gray-500 mt-1">
          Search documents by rule key pattern — returns matching documents and their rules
        </p>
      </div>

      {/* Search bar */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Rule Key Search
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder='e.g. "Timesheet" or "com#Vitals" or "rule1"'
              className="w-full pl-11 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={loading || !searchText.trim()}
            className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            <Search className="w-4 h-4" /> Search
          </button>
        </div>
        <p className="text-xs text-gray-400 mt-2">
          Matches rule keys like <code className="bg-gray-100 px-1 rounded">com#Timesheet#rule1</code>.
          Spaces act as wildcards — "Timesheet rule1" matches "com#Timesheet#rule1".
          Case-insensitive.
        </p>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Searching rules across documents..." />}

      {/* Results summary */}
      {searched && !loading && (
        <div className="flex items-center justify-between mb-4">
          <div className="text-sm text-gray-600">
            Found <strong className="text-indigo-600">{totalMatched}</strong> matched rule{totalMatched !== 1 ? "s" : ""}{" "}
            across <strong>{results.length}</strong> document{results.length !== 1 ? "s" : ""}
          </div>
          {results.length > 0 && (
            <div className="flex gap-2">
              <button
                onClick={copyAllRuleKeys}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
              >
                <Copy className="w-3 h-3" /> Copy Rule Keys
              </button>
              <button
                onClick={exportJson}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-indigo-50 text-indigo-700 rounded-lg border border-indigo-200 hover:bg-indigo-100 transition-colors"
              >
                <Download className="w-3 h-3" /> Export JSON
              </button>
            </div>
          )}
        </div>
      )}

      {/* Results */}
      <div className="space-y-4">
        {results.map((item, i) => (
          <DocumentRulesCard key={String(item._id) + i} item={item} searchText={searchText} />
        ))}
      </div>

      {searched && !loading && results.length === 0 && (
        <div className="text-center py-12 text-gray-400 text-sm">
          No documents with matching rule keys found.
        </div>
      )}

      {/* Google Sheet export */}
      {results.length > 0 && <GoogleSheetExport rows={flattenForExport()} />}
    </div>
  );
}
