import React, { useState } from "react";
import { useConnection } from "../../App";
import { generateLinkedTemplates, getTemplateDetail, mongoUpdateFields } from "../../api";
import LoadingSpinner from "../LoadingSpinner";
import ErrorBanner from "../ErrorBanner";
import { Link, Play, Download, Copy, Check, AlertTriangle, ChevronDown, ChevronRight } from "lucide-react";
import { copyToClipboard } from "../../utils/clipboard";

const FILTER_MODES = [
  { id: "category", label: "By Category" },
  { id: "templateIds", label: "By Template IDs" },
  { id: "query", label: "Custom Query" },
];

export default function LinkedTemplatesGenerator() {
  const { connection } = useConnection();
  const [filterMode, setFilterMode] = useState("category");
  const [category, setCategory] = useState("0");
  const [templateIds, setTemplateIds] = useState("");
  const [customQuery, setCustomQuery] = useState("{}");
  const [includeOldFormId, setIncludeOldFormId] = useState(true);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [updateTemplateId, setUpdateTemplateId] = useState("");
  const [updatePreview, setUpdatePreview] = useState(null);
  const [updateError, setUpdateError] = useState("");
  const [updateSuccess, setUpdateSuccess] = useState("");
  const [updateWarnings, setUpdateWarnings] = useState([]);
  const [isPreviewingUpdate, setIsPreviewingUpdate] = useState(false);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);
  const [updatePayload, setUpdatePayload] = useState(null);

  async function handleGenerate() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const params = { ...connection, includeOldFormId };
      if (filterMode === "category") {
        params.category = category;
      } else if (filterMode === "templateIds") {
        params.templateIds = templateIds;
      } else if (filterMode === "query") {
        params.customQuery = customQuery;
      }
      const data = await generateLinkedTemplates(params);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    if (!result) return;
    copyToClipboard(result.mongoShellOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload() {
    if (!result) return;
    const blob = new Blob([result.mongoShellOutput], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "linked_templates.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportJson() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "linked_templates.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handlePreviewUpdate() {
    if (!result || !result.data.length) {
      setUpdateError("Generate linked templates first.");
      return;
    }
    if (!updateTemplateId.trim()) {
      setUpdateError("Template ID is required.");
      return;
    }

    setUpdateError("");
    setUpdateSuccess("");
    setUpdateWarnings([]);
    setUpdatePreview(null);
    setUpdatePayload(null);
    setIsPreviewingUpdate(true);
    try {
      const template = await getTemplateDetail(
        updateTemplateId.trim(),
        connection.uri,
        connection.database,
        connection.collection
      );

      const existingLinked = Array.isArray(template.linkedTemplates) ? template.linkedTemplates : [];
      const existingPurposes = new Set(existingLinked.map(lt => lt.purpose));

      const toAdd = [];
      const skipped = [];

      for (const entry of result.data) {
        if (existingPurposes.has(entry.purpose)) {
          skipped.push(entry);
        } else {
          // Build clean entry without VN_ID
          const clean = {
            purpose: entry.purpose,
            docDesc: entry.docDesc,
            templateId: entry.templateId,
            instancemode: entry.instancemode || 1,
          };
          toAdd.push(clean);
        }
      }

      if (toAdd.length === 0 && skipped.length > 0) {
        throw new Error(`All ${skipped.length} entries already exist in linkedTemplates (matched by purpose). Nothing to update.`);
      }

      const warnings = skipped.map(s => `Skipped: purpose "${s.purpose}" already exists`);
      const mergedLinked = [...existingLinked, ...toAdd];

      setUpdateWarnings(warnings);
      setUpdatePayload({ linkedTemplates: mergedLinked });
      setUpdatePreview({
        templateId: updateTemplateId.trim(),
        templateName: template.name || template.template_id || updateTemplateId.trim(),
        existingCount: existingLinked.length,
        addingCount: toAdd.length,
        skippedCount: skipped.length,
        toAdd,
        skipped,
        mergedLinked,
      });
    } catch (err) {
      setUpdatePreview(null);
      setUpdatePayload(null);
      setUpdateError(err.message || "Failed to preview update.");
    } finally {
      setIsPreviewingUpdate(false);
    }
  }

  async function handleApplyUpdate() {
    if (!updatePayload || !updateTemplateId.trim()) {
      setUpdateError("Preview update first before applying.");
      return;
    }

    setUpdateError("");
    setUpdateSuccess("");
    setIsApplyingUpdate(true);
    try {
      const res = await mongoUpdateFields({
        uri: connection.uri,
        database: connection.database,
        collection: connection.collection,
        filter: { template_id: updateTemplateId.trim() },
        updateFields: updatePayload,
        upsert: false,
      });

      if (!res.matchedCount) {
        throw new Error(`No template matched template_id "${updateTemplateId.trim()}".`);
      }

      const addedCount = updatePreview?.addingCount || 0;
      const skippedCount = updatePreview?.skippedCount || 0;
      let msg = `Template "${updateTemplateId.trim()}" updated successfully — ${addedCount} entries added.`;
      if (skippedCount > 0) msg += ` ${skippedCount} skipped (already existed).`;
      setUpdateSuccess(msg);
    } catch (err) {
      setUpdateError(err.message || "Failed to update template.");
    } finally {
      setIsApplyingUpdate(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <p className="text-sm text-gray-500 mb-4">
          Fetches templates from MongoDB and generates a linked templates array in Mongo shell format
          (with <code className="bg-gray-100 px-1 rounded text-xs">purpose</code>, <code className="bg-gray-100 px-1 rounded text-xs">docDesc</code>, <code className="bg-gray-100 px-1 rounded text-xs">templateId</code>, <code className="bg-gray-100 px-1 rounded text-xs">instancemode</code>).
        </p>

        {/* Filter mode selector */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">Filter Mode</label>
          <div className="flex gap-2">
            {FILTER_MODES.map(mode => (
              <button
                key={mode.id}
                onClick={() => setFilterMode(mode.id)}
                className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  filterMode === mode.id
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Category filter */}
          {filterMode === "category" && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
              >
                <option value="">All</option>
                <option value="0">0 - Templates</option>
                <option value="1">1 - Forms</option>
                <option value="2">2 - Sub-Forms</option>
                <option value="3">3 - Orders</option>
              </select>
            </div>
          )}

          {/* Template IDs filter */}
          {filterMode === "templateIds" && (
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Template IDs</label>
              <textarea
                value={templateIds}
                onChange={e => setTemplateIds(e.target.value)}
                rows={3}
                placeholder="Enter template IDs separated by commas or newlines, e.g.&#10;100000006, 100000026, 100000052&#10;or one per line"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
              <p className="text-xs text-gray-400 mt-1">Comma-separated or one per line</p>
            </div>
          )}

          {/* Custom query filter */}
          {filterMode === "query" && (
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Custom MongoDB Query</label>
              <textarea
                value={customQuery}
                onChange={e => setCustomQuery(e.target.value)}
                rows={4}
                placeholder='{ "isTest": { "$ne": true }, "category": 0, "scope": 0 }'
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
              <p className="text-xs text-gray-400 mt-1">Standard MongoDB filter JSON</p>
            </div>
          )}

          <div className="flex items-end">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeOldFormId}
                onChange={e => setIncludeOldFormId(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-sm text-gray-700">Include VN_ID (oldFormId)</span>
            </label>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-gray-100">
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <Play className="w-4 h-4" /> Generate
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Generating linked templates..." />}

      {result && (
        <>
          {/* Stats */}
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
            <p className="text-sm text-gray-600">
              Generated <span className="font-bold text-gray-900">{result.count}</span> linked template entries
            </p>
          </div>

          {/* Table preview */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">Data Preview</h3>
              <button
                onClick={exportJson}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> JSON
              </button>
            </div>
            <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0">
                  <tr className="bg-gray-50">
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">#</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Purpose</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Doc Desc</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Template ID</th>
                    {includeOldFormId && (
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">VN_ID</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {result.data.slice(0, 100).map((row, i) => (
                    <tr key={i} className="hover:bg-gray-50/50">
                      <td className="px-4 py-2 text-gray-400 text-xs">{i + 1}</td>
                      <td className="px-4 py-2 text-gray-700 text-xs">{row.purpose}</td>
                      <td className="px-4 py-2 text-gray-700 text-xs max-w-xs truncate">{row.docDesc}</td>
                      <td className="px-4 py-2 font-mono text-gray-900 text-xs">{row.templateId}</td>
                      {includeOldFormId && (
                        <td className="px-4 py-2 text-gray-600 text-xs">{row.VN_ID}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mongo shell output */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">Mongo Shell Output</h3>
              <div className="flex gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied!" : "Copy"}
                </button>
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" /> .txt
                </button>
              </div>
            </div>
            <pre className="p-5 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[400px] whitespace-pre-wrap">
              {result.mongoShellOutput}
            </pre>
          </div>

          {/* Advanced: Update to Template */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <button
              onClick={() => setShowAdvanced(prev => !prev)}
              className="w-full px-5 py-3 flex items-center justify-between bg-gray-50/50 hover:bg-gray-100/50 transition-colors"
            >
              <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                {showAdvanced ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                Advanced: Update linkedTemplates on a Template
              </h3>
              <span className="text-xs text-gray-400">Click to {showAdvanced ? "collapse" : "expand"}</span>
            </button>

            {showAdvanced && (
              <div className="p-5 border-t border-gray-100 space-y-4">
                <p className="text-xs text-gray-500">
                  Update the <code className="bg-gray-100 px-1 rounded">linkedTemplates</code> array on a target template.
                  Entries with a <code className="bg-gray-100 px-1 rounded">purpose</code> that already exists will be skipped with a warning.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={updateTemplateId}
                    onChange={e => {
                      setUpdateTemplateId(e.target.value);
                      setUpdatePreview(null);
                      setUpdatePayload(null);
                      setUpdateError("");
                      setUpdateSuccess("");
                      setUpdateWarnings([]);
                    }}
                    placeholder="Enter target template_id (e.g. 100000017)"
                    className="md:col-span-2 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handlePreviewUpdate}
                      disabled={isPreviewingUpdate || !updateTemplateId.trim()}
                      className="flex-1 px-3 py-2 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
                    >
                      {isPreviewingUpdate ? "Previewing..." : "Preview"}
                    </button>
                    <button
                      onClick={handleApplyUpdate}
                      disabled={isApplyingUpdate || !updatePayload}
                      className="flex-1 px-3 py-2 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                    >
                      {isApplyingUpdate ? "Updating..." : "Update"}
                    </button>
                  </div>
                </div>

                {updateError && <ErrorBanner message={updateError} />}

                {updateSuccess && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-sm px-4 py-3 flex items-center gap-2">
                    <Check className="w-4 h-4 flex-shrink-0" />
                    {updateSuccess}
                  </div>
                )}

                {updateWarnings.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      <span className="text-sm font-semibold text-amber-800">
                        {updateWarnings.length} {updateWarnings.length === 1 ? "entry" : "entries"} skipped (purpose already exists)
                      </span>
                    </div>
                    <ul className="text-xs text-amber-700 space-y-0.5 ml-6 list-disc">
                      {updateWarnings.map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                )}

                {updatePreview && (
                  <div className="space-y-3">
                    {/* Summary */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-center">
                        <div className="text-2xl font-bold text-gray-800">{updatePreview.existingCount}</div>
                        <div className="text-xs text-gray-500 mt-1">Existing entries</div>
                      </div>
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-center">
                        <div className="text-2xl font-bold text-emerald-700">+{updatePreview.addingCount}</div>
                        <div className="text-xs text-emerald-600 mt-1">Will be added</div>
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-center">
                        <div className="text-2xl font-bold text-amber-700">{updatePreview.skippedCount}</div>
                        <div className="text-xs text-amber-600 mt-1">Skipped (duplicate)</div>
                      </div>
                    </div>

                    {/* Entries to be added */}
                    {updatePreview.toAdd.length > 0 && (
                      <div className="rounded-lg border border-emerald-200 overflow-hidden">
                        <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-xs font-semibold text-emerald-800 uppercase">
                          Entries to be added ({updatePreview.toAdd.length})
                        </div>
                        <div className="overflow-x-auto max-h-[200px] overflow-y-auto">
                          <table className="w-full text-sm">
                            <thead className="sticky top-0">
                              <tr className="bg-emerald-50/50">
                                <th className="px-3 py-2 text-left text-xs font-semibold text-emerald-700">#</th>
                                <th className="px-3 py-2 text-left text-xs font-semibold text-emerald-700">Purpose</th>
                                <th className="px-3 py-2 text-left text-xs font-semibold text-emerald-700">Doc Desc</th>
                                <th className="px-3 py-2 text-left text-xs font-semibold text-emerald-700">Template ID</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-emerald-100">
                              {updatePreview.toAdd.map((row, i) => (
                                <tr key={i} className="hover:bg-emerald-50/30">
                                  <td className="px-3 py-1.5 text-gray-400 text-xs">{i + 1}</td>
                                  <td className="px-3 py-1.5 text-gray-700 text-xs">{row.purpose}</td>
                                  <td className="px-3 py-1.5 text-gray-700 text-xs max-w-xs truncate">{row.docDesc}</td>
                                  <td className="px-3 py-1.5 font-mono text-gray-900 text-xs">{row.templateId}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Skipped entries */}
                    {updatePreview.skipped.length > 0 && (
                      <div className="rounded-lg border border-amber-200 overflow-hidden">
                        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-xs font-semibold text-amber-800 uppercase">
                          Skipped — Already exist ({updatePreview.skipped.length})
                        </div>
                        <div className="overflow-x-auto max-h-[200px] overflow-y-auto">
                          <table className="w-full text-sm">
                            <thead className="sticky top-0">
                              <tr className="bg-amber-50/50">
                                <th className="px-3 py-2 text-left text-xs font-semibold text-amber-700">#</th>
                                <th className="px-3 py-2 text-left text-xs font-semibold text-amber-700">Purpose</th>
                                <th className="px-3 py-2 text-left text-xs font-semibold text-amber-700">Doc Desc</th>
                                <th className="px-3 py-2 text-left text-xs font-semibold text-amber-700">Template ID</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-amber-100">
                              {updatePreview.skipped.map((row, i) => (
                                <tr key={i} className="hover:bg-amber-50/30">
                                  <td className="px-3 py-1.5 text-gray-400 text-xs">{i + 1}</td>
                                  <td className="px-3 py-1.5 text-gray-700 text-xs">{row.purpose}</td>
                                  <td className="px-3 py-1.5 text-gray-700 text-xs max-w-xs truncate">{row.docDesc}</td>
                                  <td className="px-3 py-1.5 font-mono text-gray-900 text-xs">{row.templateId}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Full merged preview */}
                    <details className="rounded-lg overflow-hidden border border-gray-200">
                      <summary className="px-4 py-2.5 bg-gray-50 text-xs font-semibold text-gray-600 cursor-pointer hover:bg-gray-100 transition-colors select-none">
                        Full Merged linkedTemplates Preview ({updatePreview.mergedLinked.length} entries)
                      </summary>
                      <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-80 whitespace-pre-wrap">
                        {JSON.stringify(updatePreview.mergedLinked, null, 2)}
                      </pre>
                    </details>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
