import React, { useState, useMemo } from "react";
import { useConnection } from "../App";
import { exportToFiles, previewExportScript } from "../api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import PresetManager from "../components/PresetManager";
import usePresets from "../hooks/usePresets";
import { FolderOutput, Play, Eye, CheckCircle, FileText, GitBranch, Copy, Check, ExternalLink } from "lucide-react";
import { copyToClipboard } from "../utils/clipboard";

const DEFAULT_OUTPUT_DIR =
  "C:\\Users\\riyaz.khan\\Documents\\phx-deployable-assets\\cdp\\database\\mongo\\DataCorrection\\HH_Forms";

const DEFAULT_BB_BASE =
  "https://bitbucket.org/kantime/phx-deployable-assets/src/production/cdp/database/mongo/DataCorrection/HH_Forms";

function deriveBitbucketBase(outputDir) {
  const marker = "phx-deployable-assets";
  const idx = outputDir.toLowerCase().indexOf(marker.toLowerCase());
  if (idx === -1) return DEFAULT_BB_BASE;
  const relativePath = outputDir
    .slice(idx + marker.length)
    .replace(/^[\\/]+/, "")
    .replace(/\\/g, "/");
  return `https://bitbucket.org/kantime/${marker}/src/production/${relativePath}`.replace(/\/+$/, "");
}

export default function ExportFiles() {
  const { connection } = useConnection();
  const [ids, setIds] = useState("");
  const [outputDir, setOutputDir] = useState(DEFAULT_OUTPUT_DIR);
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [error, setError] = useState("");
  const [activePreset, setActivePreset] = useState(null);
  const [showBbPaths, setShowBbPaths] = useState(false);
  const [bbCopied, setBbCopied] = useState(false);

  const bbBase = useMemo(() => deriveBitbucketBase(outputDir), [outputDir]);

  const { presets, presetNames, createPreset, deletePreset, renamePreset, overwritePreset, resetDefaults } = usePresets();

  const currentIdCount = ids.split(/[\s,]+/).filter(s => s.trim()).length;

  function getIdList() {
    return ids.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
  }

  async function handleExport() {
    if (!ids.trim() || !outputDir.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await exportToFiles({
        ...connection,
        templateIds: getIdList(),
        outputDir,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handlePreview(templateId) {
    setPreviewLoading(true);
    setPreview(null);
    try {
      const data = await previewExportScript({ ...connection, templateId });
      setPreview(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setPreviewLoading(false);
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
          <FolderOutput className="w-6 h-6 text-emerald-600" /> Export to Files
        </h2>
        <p className="text-gray-500 mt-1">
          Export templates as mongo-shell <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">db.update()</code> scripts — one <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">.txt</code> file per template
        </p>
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

      {/* Form */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Template IDs</label>
          <textarea
            value={ids}
            onChange={e => { setIds(e.target.value); setActivePreset(null); }}
            rows={4}
            placeholder="100000664, 100000666, 100000739"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
          <p className="text-xs text-gray-400 mt-1">
            {currentIdCount} IDs entered
            {activePreset && <span className="ml-2 text-indigo-500">· Using "{activePreset}"</span>}
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Output Directory</label>
          <input
            type="text"
            value={outputDir}
            onChange={e => setOutputDir(e.target.value)}
            placeholder="D:\Riyaz\Deployable_Assest_phx\cdp\database\mongo\DataCorrection\HH_Forms"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
          <p className="text-xs text-gray-400 mt-1">
            Folder will be created automatically if it doesn't exist
          </p>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            onClick={handleExport}
            disabled={loading || !ids.trim() || !outputDir.trim()}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <FolderOutput className="w-4 h-4" /> Export to Files
          </button>
        </div>
      </div>

      {/* Bitbucket Path Generator */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 mb-6">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <GitBranch className="w-4 h-4 text-blue-600" /> Bitbucket Repo Path Generator
          </label>
          <button
            onClick={() => setShowBbPaths(prev => !prev)}
            disabled={!ids.trim()}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 disabled:opacity-50 transition-colors"
          >
            <GitBranch className="w-3.5 h-3.5" /> {showBbPaths ? "Hide Paths" : "Generate Paths"}
          </button>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Base URL</label>
          <input
            type="text"
            value={bbBase}
            readOnly
            className="w-full px-4 py-2 border border-gray-200 rounded-lg font-mono text-xs bg-gray-100 text-gray-600 outline-none cursor-default"
          />
        </div>

        {showBbPaths && ids.trim() && (() => {
          const idList = getIdList();
          const base = bbBase.replace(/\/+$/, "");
          const paths = idList.map(id => `${base}/${id}.txt`);
          return (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">{paths.length} paths generated</span>
                <button
                  onClick={() => {
                    copyToClipboard(paths.join("\n"));
                    setBbCopied(true);
                    setTimeout(() => setBbCopied(false), 2000);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  {bbCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {bbCopied ? "Copied!" : "Copy All"}
                </button>
              </div>
              <div className="bg-gray-900 rounded-lg p-4 overflow-auto max-h-[300px]">
                {paths.map((p, i) => (
                  <div key={i} className="flex items-center gap-2 py-0.5">
                    <a
                      href={p}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-blue-400 hover:text-blue-300 hover:underline break-all"
                    >
                      {p}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Exporting templates to files..." />}

      {/* Result */}
      {result && (
        <div className="space-y-4">
          {result.success ? (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800">
              <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  Exported {result.exported} template{result.exported !== 1 ? "s" : ""} successfully!
                </p>
                <p className="text-sm text-emerald-600 mt-1 font-mono">{result.outputDir}</p>
              </div>
            </div>
          ) : (
            <ErrorBanner message={result.message || "No templates found"} />
          )}

          {result.files && result.files.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50">
                <h3 className="font-semibold text-gray-800">
                  Exported Files ({result.files.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">#</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Template ID</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Name</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">File</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Bitbucket</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {result.files.map((f, i) => (
                      <tr key={i} className="hover:bg-gray-50/50">
                        <td className="px-4 py-2.5 text-gray-400">{i + 1}</td>
                        <td className="px-4 py-2.5 font-medium text-gray-900">{f.templateId}</td>
                        <td className="px-4 py-2.5 text-gray-600 max-w-xs truncate">{f.name}</td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-1 text-xs font-mono bg-gray-100 text-gray-700 px-2 py-1 rounded">
                            <FileText className="w-3 h-3" /> {f.file}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <a
                            href={`${bbBase.replace(/\/+$/, "")}/${f.templateId}.txt`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
                          >
                            <ExternalLink className="w-3 h-3" /> Open
                          </a>
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            onClick={() => handlePreview(f.templateId)}
                            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
                          >
                            <Eye className="w-3.5 h-3.5" /> Preview
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Preview modal */}
      {previewLoading && <LoadingSpinner text="Loading preview..." />}
      {preview && (
        <div className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">
              Preview: {preview.templateId} — {preview.name}
            </h3>
            <button
              onClick={() => setPreview(null)}
              className="text-xs text-gray-500 hover:text-gray-800"
            >
              Close
            </button>
          </div>
          <pre className="p-5 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap">
            {preview.script}
          </pre>
        </div>
      )}
    </div>
  );
}
