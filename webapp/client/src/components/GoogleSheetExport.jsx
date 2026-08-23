import React, { useState } from "react";
import { exportToGoogleSheet, listGoogleSheetTabs } from "../api";
import { Sheet, ExternalLink, Loader2, RefreshCw, Plus } from "lucide-react";

export default function GoogleSheetExport({ rows, mergeInstructions = [], values, rowCount }) {
  const [mode, setMode] = useState("new"); // "new" or "existing"
  const [sheetName, setSheetName] = useState("");
  const [spreadsheetId, setSpreadsheetId] = useState("1TEcrzJi3Ie5NzdcJ1KWn4xuD4c9hl1LOsa3rEpYYgKc");
  const [tabName, setTabName] = useState("");
  const [tabMode, setTabMode] = useState("existing"); // "existing" | "new"
  const [existingTabs, setExistingTabs] = useState([]);
  const [tabsLoading, setTabsLoading] = useState(false);
  const [tabsError, setTabsError] = useState("");
  const [useMerge, setUseMerge] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

  async function loadTabs(id) {
    const sid = (id || spreadsheetId).trim();
    if (!sid) return;
    setTabsLoading(true);
    setTabsError("");
    try {
      const data = await listGoogleSheetTabs(sid);
      setExistingTabs(data.sheetNames || []);
      if (data.sheetNames?.length && tabMode === "existing") {
        setTabName(prev => prev || data.sheetNames[0]);
      }
    } catch (err) {
      setTabsError(err.message);
    } finally {
      setTabsLoading(false);
    }
  }

  async function handleExport() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await exportToGoogleSheet({
        spreadsheetId: mode === "existing" ? spreadsheetId.trim() : undefined,
        sheetName: mode === "new" ? (sheetName.trim() || undefined) : tabName.trim(),
        rows,
        createNew: mode === "new",
        mergeInstructions: useMerge ? mergeInstructions : [],
        values,
        rowCount,
      });
      setResult(data);
      if (mode === "existing") loadTabs(spreadsheetId);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleModeChange(m) {
    setMode(m);
    setResult(null);
    setError("");
    if (m === "existing") loadTabs(spreadsheetId);
  }

  if (!rows || !rows.length) return null;

  return (
    <div className="mt-4">
      <button
        onClick={() => {
          setOpen(prev => !prev);
          if (!open) handleModeChange("existing");
        }}
        className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-green-50 text-green-700 rounded-lg border border-green-200 hover:bg-green-100 transition-colors"
      >
        <Sheet className="w-4 h-4" />
        Export to Google Sheet ({rows.length} rows)
      </button>

      {open && (
        <div className="mt-3 bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-4">
          {/* Mode toggle */}
          <div className="flex gap-2">
            <button
              onClick={() => handleModeChange("new")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                mode === "new"
                  ? "bg-green-50 border-green-300 text-green-700"
                  : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              Create New Sheet
            </button>
            <button
              onClick={() => handleModeChange("existing")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                mode === "existing"
                  ? "bg-green-50 border-green-300 text-green-700"
                  : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              Write to Existing Sheet
            </button>
          </div>

          {mode === "new" ? (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sheet Title <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={sheetName}
                onChange={e => setSheetName(e.target.value)}
                placeholder={`MongoOp Export ${new Date().toLocaleDateString()}`}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
              />
            </div>
          ) : (
            <div className="space-y-3">
              {/* Spreadsheet ID */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Spreadsheet ID</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={spreadsheetId}
                    onChange={e => { setSpreadsheetId(e.target.value); setExistingTabs([]); }}
                    onBlur={e => loadTabs(e.target.value)}
                    placeholder="e.g. 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                  />
                  <button
                    onClick={() => loadTabs(spreadsheetId)}
                    disabled={tabsLoading || !spreadsheetId.trim()}
                    title="Refresh tabs"
                    className="px-3 py-2 border border-gray-300 rounded-lg text-gray-500 hover:bg-gray-50 disabled:opacity-40 transition-colors"
                  >
                    {tabsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  The ID from the sheet URL: docs.google.com/spreadsheets/d/<strong>SPREADSHEET_ID</strong>/
                </p>
                {tabsError && <p className="text-[11px] text-red-500 mt-1">{tabsError}</p>}
              </div>

              {/* Tab selector */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-medium text-gray-700">Tab</label>
                  <div className="flex gap-1">
                    <button
                      onClick={() => { setTabMode("existing"); setTabName(existingTabs[0] || ""); }}
                      className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                        tabMode === "existing"
                          ? "bg-green-50 border-green-300 text-green-700"
                          : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                      Select existing
                    </button>
                    <button
                      onClick={() => { setTabMode("new"); setTabName(""); }}
                      className={`flex items-center gap-1 px-2 py-0.5 text-xs rounded border transition-colors ${
                        tabMode === "new"
                          ? "bg-green-50 border-green-300 text-green-700"
                          : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                      <Plus className="w-3 h-3" /> Create new tab
                    </button>
                  </div>
                </div>

                {tabMode === "existing" ? (
                  existingTabs.length > 0 ? (
                    <select
                      value={tabName}
                      onChange={e => setTabName(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none bg-white"
                    >
                      {existingTabs.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg">
                      <input
                        type="text"
                        value={tabName}
                        onChange={e => setTabName(e.target.value)}
                        placeholder="Sheet1"
                        className="flex-1 text-sm outline-none"
                      />
                      {tabsLoading && <Loader2 className="w-3.5 h-3.5 text-gray-400 animate-spin" />}
                    </div>
                  )
                ) : (
                  <div>
                    <input
                      type="text"
                      value={tabName}
                      onChange={e => setTabName(e.target.value)}
                      placeholder="Enter new tab name..."
                      className="w-full px-3 py-2 border border-green-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                      autoFocus
                    />
                    <p className="text-[11px] text-gray-400 mt-1">A new tab with this name will be created automatically on export.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer select-none text-sm text-gray-700">
              <input
                type="checkbox"
                checked={useMerge}
                onChange={e => setUseMerge(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
              />
              Merge cells (grouped view)
            </label>
            <button
              onClick={handleExport}
              disabled={loading || (mode === "existing" && (!spreadsheetId.trim() || !tabName.trim()))}
              className="flex items-center gap-2 px-5 py-2 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sheet className="w-4 h-4" />}
              {loading ? "Exporting..." : "Export"}
            </button>

            {error && (
              <span className="text-sm text-red-600">{error}</span>
            )}
          </div>

          {result && result.success && (
            <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg border border-green-200 text-green-800 text-sm">
              <span>Exported {result.rowCount} rows to <strong>{result.sheetName}</strong></span>
              <a
                href={result.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 px-2 py-1 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700 transition-colors"
              >
                <ExternalLink className="w-3 h-3" /> Open Sheet
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
