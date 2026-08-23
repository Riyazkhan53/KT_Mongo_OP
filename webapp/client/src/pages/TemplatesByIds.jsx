import React, { useState } from "react";
import { useConnection } from "../App";
import { fetchTemplatesByIds } from "../api";
import ResultTable from "../components/ResultTable";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import GoogleSheetExport from "../components/GoogleSheetExport";
import PresetManager from "../components/PresetManager";
import usePresets from "../hooks/usePresets";
import { LayoutGrid, Play, Save } from "lucide-react";

export default function TemplatesByIds() {
  const { connection } = useConnection();
  const [ids, setIds] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activePreset, setActivePreset] = useState(null);

  const { presets, presetNames, createPreset, deletePreset, renamePreset, overwritePreset, resetDefaults } = usePresets();

  const currentIdCount = ids.split(/[\s,]+/).filter(s => s.trim()).length;

  function getIdList() {
    return ids.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
  }

  async function handleFetch() {
    if (!ids.trim()) return;
    setLoading(true);
    setError("");
    setResults([]);
    try {
      const data = await fetchTemplatesByIds({
        ...connection,
        templateIds: getIdList(),
      });
      setResults(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleApplyPreset(name) {
    setIds(presets[name].join(", "));
    setActivePreset(name);
  }

  function handleCreatePreset(name) {
    createPreset(name, getIdList());
    setActivePreset(name);
  }

  function handleOverwritePreset(name) {
    overwritePreset(name, getIdList());
  }

  function handleDeletePreset(name) {
    deletePreset(name);
    if (activePreset === name) setActivePreset(null);
  }

  function handleRenamePreset(oldName, newName) {
    renamePreset(oldName, newName);
    if (activePreset === oldName) setActivePreset(newName);
  }

  function handleResetDefaults() {
    resetDefaults();
    setActivePreset(null);
  }

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <LayoutGrid className="w-6 h-6 text-emerald-600" /> Fetch by Template IDs
        </h2>
        <p className="text-gray-500 mt-1">Enter comma-separated template IDs or use a preset group</p>
      </div>

      <PresetManager
        presets={presets}
        presetNames={presetNames}
        activePreset={activePreset}
        currentIdCount={currentIdCount}
        onApply={handleApplyPreset}
        onCreate={handleCreatePreset}
        onOverwrite={handleOverwritePreset}
        onRename={handleRenamePreset}
        onDelete={handleDeletePreset}
        onReset={handleResetDefaults}
      />

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-1">Template IDs</label>
        <textarea
          value={ids}
          onChange={(e) => { setIds(e.target.value); setActivePreset(null); }}
          rows={4}
          placeholder="100000664, 100000666, 100000739"
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
        />
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-gray-400">
            {currentIdCount} IDs entered
            {activePreset && <span className="ml-2 text-indigo-500">· Using "{activePreset}"</span>}
          </span>
          <div className="flex gap-2">
            <button
              onClick={handleFetch}
              disabled={loading || !ids.trim()}
              className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              <Play className="w-4 h-4" /> Fetch
            </button>
          </div>
        </div>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Fetching templates..." />}
      {results.length > 0 && <ResultTable data={results} title="Templates" />}
      {results.length > 0 && <GoogleSheetExport rows={results} />}
    </div>
  );
}
