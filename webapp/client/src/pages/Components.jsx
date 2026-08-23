import React, { useState } from "react";
import { useConnection } from "../App";
import { fetchComponents } from "../api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import GoogleSheetExport from "../components/GoogleSheetExport";
import { Box, Play, Download } from "lucide-react";

export default function Components() {
  const { connection } = useConnection();
  const [ids, setIds] = useState("");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleFetch() {
    if (!ids.trim()) return;
    setLoading(true);
    setError("");
    setResults(null);
    try {
      const data = await fetchComponents({
        ...connection,
        templateIds: ids.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setResults(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function exportJson() {
    if (!results) return;
    const blob = new Blob([JSON.stringify(results.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "components_export.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Box className="w-6 h-6 text-emerald-600" /> Component Extractor
        </h2>
        <p className="text-gray-500 mt-1">
          Extract unique components (cid, ver, lib) from templates
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-1">Template IDs</label>
        <textarea
          value={ids}
          onChange={(e) => setIds(e.target.value)}
          rows={3}
          placeholder="100000582, 100000012, 100000013"
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
        />
        <div className="mt-3">
          <button
            onClick={handleFetch}
            disabled={loading || !ids.trim()}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <Play className="w-4 h-4" /> Extract Components
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Extracting components..." />}

      {results && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <p className="text-xs font-medium text-gray-500 uppercase">Templates Found</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{results.templateCount}</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <p className="text-xs font-medium text-gray-500 uppercase">Unique Components</p>
              <p className="text-3xl font-bold text-emerald-600 mt-1">{results.componentCount}</p>
            </div>
          </div>

          {/* Export */}
          <div className="mb-4 flex justify-end">
            <button
              onClick={exportJson}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">#</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Component ID</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Version</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Library</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Used By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {results.data.map((comp, i) => (
                    <tr key={i} className="hover:bg-gray-50/50">
                      <td className="px-4 py-2.5 text-gray-400">{i + 1}</td>
                      <td className="px-4 py-2.5 font-medium text-gray-900">{comp.cid}</td>
                      <td className="px-4 py-2.5 text-gray-600">{comp.ver}</td>
                      <td className="px-4 py-2.5 text-gray-600">{comp.lib || "-"}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {comp.usedBy.map((tid) => (
                            <span
                              key={tid}
                              className="px-2 py-0.5 text-xs rounded-full bg-blue-50 text-blue-700 border border-blue-200"
                            >
                              {tid}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {results && results.data && results.data.length > 0 && <GoogleSheetExport rows={results.data.map(c => ({ cid: c.cid, ver: c.ver, lib: c.lib || "", usedBy: (c.usedBy || []).join(", ") }))} />}
    </div>
  );
}
