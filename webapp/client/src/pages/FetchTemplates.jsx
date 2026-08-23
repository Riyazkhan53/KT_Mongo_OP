import React, { useState } from "react";
import { useConnection } from "../App";
import { fetchTemplates } from "../api";
import ResultTable from "../components/ResultTable";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import GoogleSheetExport from "../components/GoogleSheetExport";
import { Play, FileSearch } from "lucide-react";

export default function FetchTemplates() {
  const { connection } = useConnection();
  const [query, setQuery] = useState('{ "isTest": { "$ne": true } }');
  const [projection, setProjection] = useState('{ "template_id": 1, "name": 1, "purpose": 1, "category": 1, "lob": 1, "care_type": 1, "_id": 0 }');
  const [limit, setLimit] = useState("50");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stdTestsMode, setStdTestsMode] = useState(false);

  function extractStdTestId(edeps) {
    if (!Array.isArray(edeps)) return "";
    const item = edeps.find(e => e.res === "stdTests");
    return item?.data || "";
  }

  function handleStdTestsToggle(checked) {
    setStdTestsMode(checked);
    if (checked) {
      setQuery('{ "isTest": { "$ne": true }, "co.cid": "StandardizedTest", "category": 1 }');
      setProjection('{ "template_id": 1, "name": 1, "edeps": 1, "_id": 0 }');
    } else {
      setQuery('{ "isTest": { "$ne": true } }');
      setProjection('{ "template_id": 1, "name": 1, "purpose": 1, "category": 1, "lob": 1, "care_type": 1, "_id": 0 }');
    }
  }

  async function handleFetch() {
    setLoading(true);
    setError("");
    setResults([]);
    try {
      const data = await fetchTemplates({
        ...connection,
        query,
        projection,
        limit: Number(limit) || 50,
      });
      setResults(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const displayResults = stdTestsMode
    ? results.map(r => ({
        template_id: r.template_id || "",
        name: r.name || "",
        test_id: extractStdTestId(r.edeps),
      }))
    : results;

  const presets = [
    {
      label: "All Templates (cat 0)",
      query: '{ "category": 0, "isTest": { "$ne": true } }',
      projection: '{ "template_id": 1, "name": 1, "purpose": 1, "lob": 1, "_id": 0 }',
    },
    {
      label: "All Forms (cat 1)",
      query: '{ "category": 1, "isTest": { "$ne": true } }',
      projection: '{ "template_id": 1, "name": 1, "purpose": 1, "care_type": 1, "_id": 0 }',
    },
    {
      label: "Sub-Forms (cat 2)",
      query: '{ "category": 2, "isTest": { "$ne": true } }',
      projection: '{ "template_id": 1, "name": 1, "purpose": 1, "_id": 0 }',
    },
    {
      label: "Orders (cat 3)",
      query: '{ "category": 3, "isTest": { "$ne": true } }',
      projection: '{ "template_id": 1, "name": 1, "_id": 0 }',
    },
    {
      label: "Standardized Tests",
      query: '{ "isTest": { "$ne": true }, "co.cid": "StandardizedTest", "category": 1 }',
      projection: '{ "template_id": 1, "name": 1, "purpose": 1, "_id": 0 }',
    },
    {
      label: "Timesheets v6",
      query: '{ "isTest": { "$ne": true }, "co.cid": "Timesheet", "co.ver": "6.0" }',
      projection: '{ "template_id": 1, "name": 1, "care_type": 1, "_id": 0 }',
    },
  ];

  function applyPreset(preset) {
    setQuery(preset.query);
    setProjection(preset.projection);
  }

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <FileSearch className="w-6 h-6 text-emerald-600" /> Fetch Templates
        </h2>
        <p className="text-gray-500 mt-1">Run custom MongoDB queries with projection and limit</p>
      </div>

      {/* Presets */}
      <div className="mb-5">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Quick Presets</p>
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.label}
              onClick={() => applyPreset(p)}
              className="px-3 py-1.5 text-xs font-medium rounded-full bg-gray-100 text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 border border-gray-200 hover:border-emerald-300 transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Query Form */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Query (JSON)</label>
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            rows={3}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            placeholder='{ "category": 0 }'
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Projection (JSON)</label>
          <textarea
            value={projection}
            onChange={(e) => setProjection(e.target.value)}
            rows={2}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            placeholder='{ "template_id": 1, "name": 1, "_id": 0 }'
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="std-tests-mode"
            checked={stdTestsMode}
            onChange={(e) => handleStdTestsToggle(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
          />
          <label htmlFor="std-tests-mode" className="text-sm font-medium text-gray-700 cursor-pointer">
            Standardized Tests with test id
          </label>
        </div>
        <div className="flex items-end gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Limit</label>
            <input
              type="number"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="w-28 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <button
            onClick={handleFetch}
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <Play className="w-4 h-4" /> Execute Query
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Fetching templates..." />}
      {displayResults.length > 0 && <ResultTable data={displayResults} title={stdTestsMode ? "Standardized Tests" : "Query Results"} />}
      {displayResults.length > 0 && <GoogleSheetExport rows={displayResults} />}
    </div>
  );
}
