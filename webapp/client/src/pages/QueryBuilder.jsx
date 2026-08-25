import React, { useState } from "react";
import { useConnection } from "../App";
import { fetchTemplatesByCategory } from "../api";
import ResultTable from "../components/ResultTable";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import GoogleSheetExport from "../components/GoogleSheetExport";
import { Search, Play, Plus, X, Copy, Check, Zap, Terminal } from "lucide-react";
import { executeDefaultQuery } from "../api";

/* ─── Shared: execution result display ──────────────────────────────────────── */
function ExecResult({ result, error, loading }) {
  if (loading) return <div className="text-xs text-gray-500 animate-pulse">Executing...</div>;
  if (error) return <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-mono">{error}</div>;
  if (!result) return null;
  if (result.results) {
    return (
      <div className="space-y-1">
        {result.results.map((r, i) => (
          <div key={i} className="flex flex-wrap gap-3 px-4 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-mono text-emerald-800">
            {Object.entries(r).map(([k, v]) => <span key={k}><span className="font-semibold">{k}:</span> {String(v)}</span>)}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-4 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-mono text-emerald-800">
      {Object.entries(result).filter(([k]) => k !== "success").map(([k, v]) => (
        <span key={k}><span className="font-semibold">{k}:</span> {String(v)}</span>
      ))}
    </div>
  );
}

/* ─── Shared: format template_id value as string or $in array ───────────────── */
function formatTemplateId(tid) {
  if (!tid) return '""';
  if (String(tid).includes(",")) {
    const ids = String(tid).split(",").map(s => s.trim()).filter(Boolean);
    return `{ "$in": [ ${ids.map(id => `"${id}"`).join(", ")} ] }`;
  }
  return `"${tid}"`;
}

/* ─── Tab 1: existing query builder ─────────────────────────────────────────── */
function QueryBuilderTab() {
  const { connection } = useConnection();
  const [category, setCategory] = useState("");
  const [careType, setCareType] = useState("");
  const [isTest, setIsTest] = useState(false);
  const [purpose, setPurpose] = useState("");
  const [componentCid, setComponentCid] = useState("");
  const [componentVer, setComponentVer] = useState("");
  const [customFields, setCustomFields] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function addCustomField() {
    setCustomFields(prev => [...prev, { id: Date.now(), field: "", operator: "eq", value: "", showInResult: true }]);
  }
  function removeCustomField(id) {
    setCustomFields(prev => prev.filter(f => f.id !== id));
  }
  function updateCustomField(id, key, val) {
    setCustomFields(prev => prev.map(f => f.id === id ? { ...f, [key]: val } : f));
  }

  async function handleSearch() {
    setLoading(true); setError(""); setResults([]);
    try {
      const data = await fetchTemplatesByCategory({
        ...connection, category, careType, isTest, purpose, componentCid, componentVer,
        customFields: customFields.filter(f => f.field.trim()),
      });
      setResults(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white">
              <option value="">Any</option>
              <option value="0">0 - Templates</option>
              <option value="1">1 - Forms</option>
              <option value="2">2 - Sub-Forms</option>
              <option value="3">3 - Orders</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Care Type</label>
            <select value={careType} onChange={(e) => setCareType(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white">
              <option value="">Any</option>
              <option value="A">A - Adult</option>
              <option value="P">P - Pediatric</option>
              <option value="M">M - Maternity</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Purpose (regex)</label>
            <input type="text" value={purpose} onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. poc, fm, admit"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Component CID</label>
            <input type="text" value={componentCid} onChange={(e) => setComponentCid(e.target.value)}
              placeholder="e.g. Timesheet, Vitals"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Component Version</label>
            <input type="text" value={componentVer} onChange={(e) => setComponentVer(e.target.value)}
              placeholder="e.g. 4.0, 5.0, 6.0"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none" />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isTest} onChange={(e) => setIsTest(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500" />
              <span className="text-sm text-gray-700">Exclude test templates</span>
            </label>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-gray-100">
          <div className="flex items-center justify-between mb-3">
            <label className="text-sm font-semibold text-gray-700">Custom Field Filters</label>
            <button onClick={addCustomField}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-indigo-50 text-indigo-700 rounded-lg border border-indigo-200 hover:bg-indigo-100 transition-colors">
              <Plus className="w-3 h-3" /> Add Field
            </button>
          </div>
          {customFields.length === 0 && (
            <p className="text-xs text-gray-400 mb-2">No custom fields. Click "Add Field" to filter by any field path (e.g. <code className="bg-gray-100 px-1 rounded">co.init</code>, <code className="bg-gray-100 px-1 rounded">scope</code>, <code className="bg-gray-100 px-1 rounded">multiplicity</code>)</p>
          )}
          <div className="space-y-2">
            {customFields.map(cf => (
              <div key={cf.id} className="flex items-center gap-2 bg-gray-50 rounded-lg p-2.5 border border-gray-200">
                <input type="text" value={cf.field} onChange={e => updateCustomField(cf.id, "field", e.target.value)}
                  placeholder="Field path (e.g. co.init, scope)"
                  className="flex-1 min-w-0 px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none" />
                <select value={cf.operator} onChange={e => updateCustomField(cf.id, "operator", e.target.value)}
                  className="w-24 px-2 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none bg-white">
                  <option value="eq">= equals</option>
                  <option value="ne">≠ not equal</option>
                  <option value="regex">~ regex</option>
                  <option value="gt">&gt; greater</option>
                  <option value="gte">≥ gte</option>
                  <option value="lt">&lt; less</option>
                  <option value="lte">≤ lte</option>
                  <option value="exists">∃ exists</option>
                  <option value="in">∈ in (csv)</option>
                </select>
                <input type="text" value={cf.value} onChange={e => updateCustomField(cf.id, "value", e.target.value)}
                  placeholder={cf.operator === "exists" ? "true / false" : cf.operator === "in" ? "val1, val2, val3" : "Value"}
                  className="flex-1 min-w-0 px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none" />
                <label className="flex items-center gap-1 text-[10px] text-gray-500 whitespace-nowrap cursor-pointer" title="Show this field in results">
                  <input type="checkbox" checked={cf.showInResult} onChange={e => updateCustomField(cf.id, "showInResult", e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500" />
                  Show
                </label>
                <button onClick={() => removeCustomField(cf.id)} className="p-1 text-red-400 hover:text-red-600 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-gray-100">
          <button onClick={handleSearch} disabled={loading}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors">
            <Play className="w-4 h-4" /> Search
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Searching templates..." />}
      {results.length > 0 && (
        <ResultTable
          data={results}
          columns={["template_id", "name", "purpose", "care_type", "category", "lob", "oldFormId", "componentCount",
            ...customFields.filter(f => f.field.trim() && f.showInResult).map(f => f.field.trim())]}
          title="Search Results"
        />
      )}
      {results.length > 0 && <GoogleSheetExport rows={results} />}
    </>
  );
}

/* ─── Tab 2: Default Mongo Queries ──────────────────────────────────────────── */
function DefaultMongoQueriesTab() {
  const [activeQuery, setActiveQuery] = useState("add-edeps");

  const QUERY_LIST = [
    { id: "add-edeps", label: "Add edeps to Component" },
    { id: "add-main-edeps", label: "Add Main edeps" },
    { id: "add-chart-edeps", label: "Add Chart Edeps" },
    { id: "remove-main-edeps", label: "Remove Main edeps" },
    { id: "remove-component-edeps", label: "Remove Component edeps" },
    { id: "remove-chart-edeps", label: "Remove Chart Edeps" },
    { id: "add-disp-hide", label: "Add disp_hide to Component" },
    { id: "add-init", label: "Add init to Component" },
    { id: "add-linked-templates", label: "Add Linked Templates" },
    { id: "remove-linked-templates", label: "Remove Linked Templates" },
    { id: "add-component-linked-templates", label: "Add Component Linked Templates" },
    { id: "remove-component-linked-templates", label: "Remove Component Linked Templates" },
    { id: "add-rules", label: "Add Rules" },
    { id: "add-rule-set", label: "Add Rule Set" },
    { id: "delete-rule-set", label: "Delete from Rule Set" },
    { id: "add-chart-map", label: "Add Chart Map" },
    { id: "add-rtu", label: "Add RTU" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex gap-2 flex-wrap">
        {QUERY_LIST.map(q => (
          <button key={q.id} onClick={() => setActiveQuery(q.id)}
            className={`px-4 py-2 text-sm font-semibold rounded-lg border transition-colors ${
              activeQuery === q.id
                ? "bg-orange-50 border-orange-300 text-orange-700"
                : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}>
            {q.label}
          </button>
        ))}
      </div>

      {activeQuery === "add-edeps" && <AddEdepsQuery />}
      {activeQuery === "add-main-edeps" && <AddMainEdepsQuery />}
      {activeQuery === "add-chart-edeps" && <AddChartEdepsQuery />}
      {activeQuery === "remove-main-edeps" && <RemoveMainEdepsQuery />}
      {activeQuery === "remove-component-edeps" && <RemoveComponentEdepsQuery />}
      {activeQuery === "remove-chart-edeps" && <RemoveChartEdepsQuery />}
      {activeQuery === "add-disp-hide" && <AddDispHideQuery />}
      {activeQuery === "add-init" && <AddInitQuery />}
      {activeQuery === "add-linked-templates" && <AddLinkedTemplatesQuery />}
      {activeQuery === "remove-linked-templates" && <RemoveLinkedTemplatesQuery />}
      {activeQuery === "add-component-linked-templates" && <AddComponentLinkedTemplatesQuery />}
      {activeQuery === "remove-component-linked-templates" && <RemoveComponentLinkedTemplatesQuery />}
      {activeQuery === "add-rules" && <AddRulesQuery />}
      {activeQuery === "add-rule-set" && <AddRuleSetQuery />}
      {activeQuery === "delete-rule-set" && <DeleteRuleSetQuery />}
      {activeQuery === "add-chart-map" && <AddChartMapQuery />}
      {activeQuery === "add-rtu" && <AddRtuQuery />}
    </div>
  );
}

function AddEdepsQuery() {
  const { connection } = useConnection();
  const [lib, setLib] = useState("clskldcmn");
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("1.0");
  const [templateId, setTemplateId] = useState("");
  const [edepsRaw, setEdepsRaw] = useState("");
  const [customFilterInside, setCustomFilterInside] = useState("");
  const [customFilterOutside, setCustomFilterOutside] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const edeps = edepsRaw.split(/[\s,]+/).filter(Boolean);

  const edepsArrayStr = edeps.length === 0
    ? '["..."]'
    : "[\n    " + edeps.map(e => `"${e}"`).join(",\n    ") + "\n  ]";

  const edepsEachStr = edeps.length === 0
    ? '["..."]'
    : "[" + edeps.map(e => `"${e}"`).join(", ") + "]";

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "add-edeps", params: { lib: lib.trim(), cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), edeps } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const query = (lib.trim() && cid.trim() && ver.trim() && edeps.length > 0)
    ? `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        lib: "${lib.trim()}",
        cid: "${cid.trim()}",
        ver: "${ver.trim()}"${customFilterInside.trim() ? `,\n        ${customFilterInside.trim()}` : ""}
      }
    }${customFilterOutside.trim() ? `,\n    ${customFilterOutside.trim()}` : ""}
  },
  {
    $addToSet: {
      "co.$[x].edeps": { $each: ${edepsEachStr} }
    }
  },
  {
    arrayFilters: [
      { "x.cid": "${cid.trim()}", "x.ver": "${ver.trim()}" }
    ]
  }
);`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-orange-500" /> Add edeps to Component (co.$[x].edeps)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">lib</label>
            <input type="text" value={lib} onChange={e => setLib(e.target.value)}
              placeholder="e.g. clskldcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)}
              placeholder="e.g. ReasonforDischarge"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)}
              placeholder="e.g. 1.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)}
              placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            edeps <span className="font-normal text-gray-400">({edeps.length} {edeps.length === 1 ? "value" : "values"}) — comma or newline separated</span>
          </label>
          <textarea value={edepsRaw} onChange={e => setEdepsRaw(e.target.value)}
            placeholder="dischBillingCodes, dischReasons"
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none resize-y" />
          {edeps.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {edeps.map(e => (
                <span key={e} className="px-2 py-0.5 bg-orange-50 border border-orange-200 text-orange-700 text-[11px] font-mono rounded-full">
                  {e}
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Inside $elemMatch) <span className="font-normal text-gray-400">(optional)</span></label>
          <input type="text" value={customFilterInside} onChange={e => setCustomFilterInside(e.target.value)}
            placeholder='e.g. edeps: { "$exists": false }'
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          <p className="text-[10px] text-gray-400 mt-1">Conditions inside component matching (e.g., component status)</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Outside co) <span className="font-normal text-gray-400">(optional)</span></label>
          <input type="text" value={customFilterOutside} onChange={e => setCustomFilterOutside(e.target.value)}
            placeholder='e.g. category: 1, status: "active"'
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          <p className="text-[10px] text-gray-400 mt-1">Root-level conditions (e.g., template category, status)</p>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function AddMainEdepsQuery() {
  const { connection } = useConnection();
  const [coLib, setCoLib] = useState("clcmn");
  const [coCid, setCoCid] = useState("");
  const [coVer, setCoVer] = useState("5.0");
  const [templateId, setTemplateId] = useState("");
  const [edepResRaw, setEdepResRaw] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const resValues = edepResRaw.split(/[\s,]+/).filter(Boolean);

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "add-main-edeps", params: { coLib: coLib.trim(), coCid: coCid.trim(), coVer: coVer.trim(), templateId: templateId.trim(), resValues } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const query = (coLib.trim() && coCid.trim() && coVer.trim() && resValues.length > 0)
    ? resValues.map(res => `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      "$elemMatch": {
        "lib": "${coLib.trim()}",
        "cid": "${coCid.trim()}",
        "ver": "${coVer.trim()}",
        "edeps": "${res}"
      }
    },
    "edeps.res": { "$ne": "${res}" }
  },
  {
    "$addToSet": {
      "edeps": { "res": "${res}" }
    }
  }
);`).join("\n\n")
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-orange-500" /> Add Main edeps (root-level edeps array)
        </h3>
        <p className="text-xs text-gray-500 mb-4">
          Finds templates where a component matches <code className="bg-gray-100 px-1 rounded font-mono">lib/cid/ver/edeps</code> and the root <code className="bg-gray-100 px-1 rounded font-mono">edeps</code> array does not yet contain that <code className="bg-gray-100 px-1 rounded font-mono">res</code>, then adds it via <code className="bg-gray-100 px-1 rounded font-mono">$addToSet</code>.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">co.lib</label>
            <input type="text" value={coLib} onChange={e => setCoLib(e.target.value)}
              placeholder="e.g. clcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">co.cid</label>
            <input type="text" value={coCid} onChange={e => setCoCid(e.target.value)}
              placeholder="e.g. Timesheet"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">co.ver</label>
            <input type="text" value={coVer} onChange={e => setCoVer(e.target.value)}
              placeholder="e.g. 5.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)}
              placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            edeps.res value(s) <span className="font-normal text-gray-400">({resValues.length} {resValues.length === 1 ? "value" : "values"}) — generates one query per value</span>
          </label>
          <textarea value={edepResRaw} onChange={e => setEdepResRaw(e.target.value)}
            placeholder="serviceDetails, anotherResource&#10;thirdResource"
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none resize-y" />
          {resValues.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {resValues.map(v => (
                <span key={v} className="px-2 py-0.5 bg-orange-50 border border-orange-200 text-orange-700 text-[11px] font-mono rounded-full">
                  {v}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated {resValues.length > 1 ? `${resValues.length} Queries` : "Query"}
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy All"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function AddChartEdepsQuery() {
  const { connection } = useConnection();
  const [lib, setLib] = useState("clskldcmn");
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("2.0");
  const [templateId, setTemplateId] = useState("");
  const [resKey, setResKey] = useState("chart");
  const [dataValuesRaw, setDataValuesRaw] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const dataValues = dataValuesRaw.split(/[\s,]+/).filter(Boolean);

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "add-chart-edeps", params: { lib: lib.trim(), cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), resKey: resKey.trim(), dataValues } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const query = (lib.trim() && cid.trim() && ver.trim() && resKey.trim() && dataValues.length > 0)
    ? `db.knd_templates.find({
    "co": { $elemMatch: { lib: "${lib.trim()}", cid: "${cid.trim()}", ver: "${ver.trim()}" } }${templateId.trim() ? `,\n    "template_id": ${formatTemplateId(templateId.trim())}` : ""}
}).forEach(function (template) {
    template.co.forEach(function (component) {
        if (component.cid === '${cid.trim()}') {
            template.edeps.forEach(function (dependency) {
                if (dependency.res === '${resKey.trim()}') {${dataValues.map(v => `
                    if (!dependency.data.includes("${v}")) {
                        dependency.data += ",${v}";
                    }`).join("")}
                }
            });
        }
    });
    db.knd_templates.updateOne({ _id: template._id }, { $set: { edeps: template.edeps } });
});`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-orange-500" /> Add Chart Edeps (append to edeps.data string)
        </h3>
        <p className="text-xs text-gray-500 mb-4">
          Finds templates containing the component, iterates each root <code className="bg-gray-100 px-1 rounded font-mono">edeps</code> entry matching <code className="bg-gray-100 px-1 rounded font-mono">res</code>, and appends missing values to the <code className="bg-gray-100 px-1 rounded font-mono">data</code> string.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">lib</label>
            <input type="text" value={lib} onChange={e => setLib(e.target.value)}
              placeholder="e.g. clskldcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)}
              placeholder="e.g. ServicesProvidedDuringPatientsAdmission"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)}
              placeholder="e.g. 2.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)}
              placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">edeps.res key</label>
            <input type="text" value={resKey} onChange={e => setResKey(e.target.value)}
              placeholder="e.g. chart"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              data value(s) to append <span className="font-normal text-gray-400">({dataValues.length}) — comma or newline separated</span>
            </label>
            <textarea value={dataValuesRaw} onChange={e => setDataValuesRaw(e.target.value)}
              placeholder="encounters, anotherValue"
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none resize-y" />
            {dataValues.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {dataValues.map(v => (
                  <span key={v} className="px-2 py-0.5 bg-orange-50 border border-orange-200 text-orange-700 text-[11px] font-mono rounded-full">
                    {v}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function RemoveMainEdepsQuery() {
  const { connection } = useConnection();
  const [coLib, setCoLib] = useState("clcmn");
  const [coCid, setCoCid] = useState("");
  const [coVer, setCoVer] = useState("5.0");
  const [templateId, setTemplateId] = useState("");
  const [edepResRaw, setEdepResRaw] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const resValues = edepResRaw.split(/[\s,]+/).filter(Boolean);

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "remove-main-edeps", params: { coLib: coLib.trim(), coCid: coCid.trim(), coVer: coVer.trim(), templateId: templateId.trim(), resValues } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const query = (coLib.trim() && coCid.trim() && coVer.trim() && resValues.length > 0)
    ? resValues.map(res => `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        lib: "${coLib.trim()}",
        cid: "${coCid.trim()}",
        ver: "${coVer.trim()}",
        edeps: "${res}"
      }
    }
  },
  {
    $pull: {
      edeps: { res: "${res}" }
    }
  }
);`).join("\n\n")
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-red-500" /> Remove Main edeps (root-level edeps array)
        </h3>
        <p className="text-xs text-gray-500 mb-4">
          Finds templates containing the component with matching <code className="bg-gray-100 px-1 rounded font-mono">edeps</code> string, then pulls the matching <code className="bg-gray-100 px-1 rounded font-mono">res</code> object from the root <code className="bg-gray-100 px-1 rounded font-mono">edeps</code> array via <code className="bg-gray-100 px-1 rounded font-mono">$pull</code>.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">co.lib</label>
            <input type="text" value={coLib} onChange={e => setCoLib(e.target.value)}
              placeholder="e.g. clcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">co.cid</label>
            <input type="text" value={coCid} onChange={e => setCoCid(e.target.value)}
              placeholder="e.g. Timesheet"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">co.ver</label>
            <input type="text" value={coVer} onChange={e => setCoVer(e.target.value)}
              placeholder="e.g. 5.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)}
              placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            edeps.res value(s) to remove <span className="font-normal text-gray-400">({resValues.length} {resValues.length === 1 ? "value" : "values"}) — generates one query per value</span>
          </label>
          <textarea value={edepResRaw} onChange={e => setEdepResRaw(e.target.value)}
            placeholder="serviceDetails, anotherResource"
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none resize-y" />
          {resValues.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {resValues.map(v => (
                <span key={v} className="px-2 py-0.5 bg-red-50 border border-red-200 text-red-700 text-[11px] font-mono rounded-full">
                  {v}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated {resValues.length > 1 ? `${resValues.length} Queries` : "Query"}
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy All"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function RemoveComponentEdepsQuery() {
  const { connection } = useConnection();
  const [lib, setLib] = useState("clcmn");
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("5.0");
  const [templateId, setTemplateId] = useState("");
  const [edepsRaw, setEdepsRaw] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const edeps = edepsRaw.split(/[\s,]+/).filter(Boolean);

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "remove-component-edeps", params: { lib: lib.trim(), cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), edeps } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const query = (lib.trim() && cid.trim() && ver.trim() && edeps.length > 0)
    ? edeps.map(dep => `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        lib: "${lib.trim()}",
        cid: "${cid.trim()}",
        ver: "${ver.trim()}"
      }
    }
  },
  {
    $pull: {
      "co.$[x].edeps": "${dep}"
    }
  },
  {
    arrayFilters: [
      { "x.cid": "${cid.trim()}", "x.ver": "${ver.trim()}" }
    ]
  }
);`).join("\n\n")
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-red-500" /> Remove Component edeps (co.$[x].edeps)
        </h3>
        <p className="text-xs text-gray-500 mb-4">
          Pulls specific string values from <code className="bg-gray-100 px-1 rounded font-mono">co.$[x].edeps</code> using <code className="bg-gray-100 px-1 rounded font-mono">arrayFilters</code> — generates one query per edep value.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">lib</label>
            <input type="text" value={lib} onChange={e => setLib(e.target.value)}
              placeholder="e.g. clcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)}
              placeholder="e.g. Timesheet"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)}
              placeholder="e.g. 5.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)}
              placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            edeps value(s) to remove <span className="font-normal text-gray-400">({edeps.length} {edeps.length === 1 ? "value" : "values"}) — comma or newline separated</span>
          </label>
          <textarea value={edepsRaw} onChange={e => setEdepsRaw(e.target.value)}
            placeholder="branchSettings, anotherDep"
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none resize-y" />
          {edeps.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {edeps.map(v => (
                <span key={v} className="px-2 py-0.5 bg-red-50 border border-red-200 text-red-700 text-[11px] font-mono rounded-full">
                  {v}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated {edeps.length > 1 ? `${edeps.length} Queries` : "Query"}
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy All"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function AddDispHideQuery() {
  const { connection } = useConnection();
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("1.0");
  const [templateId, setTemplateId] = useState("");
  const [dispHideRaw, setDispHideRaw] = useState("non_billable");
  const [customFilterInside, setCustomFilterInside] = useState("");
  const [customFilterOutside, setCustomFilterOutside] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const dispHideValues = dispHideRaw.split(/[\s,]+/).filter(Boolean);

  const dispHideEachStr = dispHideValues.length === 0
    ? '["..."]'
    : "[" + dispHideValues.map(v => `"${v}"`).join(", ") + "]";

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "add-disp-hide", params: { cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), dispHideValues } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const query = (cid.trim() && ver.trim() && dispHideValues.length > 0)
    ? `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        cid: "${cid.trim()}",
        ver: "${ver.trim()}"${customFilterInside.trim() ? `,\n        ${customFilterInside.trim()}` : ""}
      }
    }${customFilterOutside.trim() ? `,\n    ${customFilterOutside.trim()}` : ""}
  },
  {
    $addToSet: {
      "co.$[x].disp_hide": { $each: ${dispHideEachStr} }
    }
  },
  {
    arrayFilters: [
      { "x.cid": "${cid.trim()}", "x.ver": "${ver.trim()}" }
    ]
  }
);`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-emerald-500" /> Add disp_hide to Component (co.$[x].disp_hide)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)}
              placeholder="e.g. Orders"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)}
              placeholder="e.g. 1.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)}
              placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">disp_hide Values (comma or space-separated)</label>
          <input type="text" value={dispHideRaw} onChange={e => setDispHideRaw(e.target.value)}
            placeholder="e.g. non_billable, hidden_field"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          <p className="text-[10px] text-gray-400 mt-1">Values to add to disp_hide array</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Inside $elemMatch) <span className="font-normal text-gray-400">(optional)</span></label>
          <input type="text" value={customFilterInside} onChange={e => setCustomFilterInside(e.target.value)}
            placeholder='e.g. edeps: { "$exists": false }'
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          <p className="text-[10px] text-gray-400 mt-1">Conditions inside component matching (e.g., component status)</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Outside co) <span className="font-normal text-gray-400">(optional)</span></label>
          <input type="text" value={customFilterOutside} onChange={e => setCustomFilterOutside(e.target.value)}
            placeholder='e.g. category: 1, status: "active"'
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          <p className="text-[10px] text-gray-400 mt-1">Root-level conditions (e.g., template category, status)</p>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors disabled:opacity-50">
                <Play className="w-3 h-3" /> {execLoading ? '...' : 'Execute'}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[400px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function AddInitQuery() {
  const { connection } = useConnection();
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("1.0");
  const [templateId, setTemplateId] = useState("");
  const [initFieldRaw, setInitFieldRaw] = useState("hideAutoFill");
  const [initValueRaw, setInitValueRaw] = useState("true");
  const [customFilterInside, setCustomFilterInside] = useState("");
  const [customFilterOutside, setCustomFilterOutside] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "add-init", params: { cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), initField: initFieldRaw.trim(), initValue: initValueRaw.trim() } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  let initValue;
  try {
    initValue = JSON.parse(initValueRaw);
  } catch {
    initValue = initValueRaw;
  }

  const query = (cid.trim() && ver.trim() && initFieldRaw.trim() && initValueRaw.trim())
    ? `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        cid: "${cid.trim()}",
        ver: "${ver.trim()}"${customFilterInside.trim() ? `,\n        ${customFilterInside.trim()}` : ""}
      }
    }${customFilterOutside.trim() ? `,\n    ${customFilterOutside.trim()}` : ""}
  },
  {
    $set: {
      "co.$[x].init.${initFieldRaw.trim()}": ${typeof initValue === 'string' ? `"${initValue}"` : JSON.stringify(initValue)}
    }
  },
  {
    arrayFilters: [
      { "x.cid": "${cid.trim()}", "x.ver": "${ver.trim()}" }
    ]
  }
);`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-blue-500" /> Add init to Component (co.$[x].init)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)}
              placeholder="e.g. OrderDescription"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)}
              placeholder="e.g. 1.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional, comma-separated)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)}
              placeholder="e.g. 100000296 or id1, id2"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">init Field</label>
            <input type="text" value={initFieldRaw} onChange={e => setInitFieldRaw(e.target.value)}
              placeholder="e.g. hideAutoFill"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none" />
            <p className="text-[10px] text-gray-400 mt-1">Field name in init object</p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">init Value</label>
            <input type="text" value={initValueRaw} onChange={e => setInitValueRaw(e.target.value)}
              placeholder="e.g. true or 123 or string"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none" />
            <p className="text-[10px] text-gray-400 mt-1">Value (boolean, number, string, or JSON)</p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Inside $elemMatch) <span className="font-normal text-gray-400">(optional)</span></label>
          <input type="text" value={customFilterInside} onChange={e => setCustomFilterInside(e.target.value)}
            placeholder='e.g. edeps: { "$exists": false }'
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none" />
          <p className="text-[10px] text-gray-400 mt-1">Conditions inside component matching</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Outside co) <span className="font-normal text-gray-400">(optional)</span></label>
          <input type="text" value={customFilterOutside} onChange={e => setCustomFilterOutside(e.target.value)}
            placeholder='e.g. category: 1, status: "active"'
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none" />
          <p className="text-[10px] text-gray-400 mt-1">Root-level conditions</p>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors disabled:opacity-50">
                <Play className="w-3 h-3" /> {execLoading ? '...' : 'Execute'}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-blue-300 text-xs overflow-auto max-h-[400px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function RemoveChartEdepsQuery() {
  const { connection } = useConnection();
  const [lib, setLib] = useState("clskldcmn");
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("2.0");
  const [templateId, setTemplateId] = useState("");
  const [resKey, setResKey] = useState("chart");
  const [dataValuesRaw, setDataValuesRaw] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const dataValues = dataValuesRaw.split(/[\s,]+/).filter(Boolean);

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "remove-chart-edeps", params: { lib: lib.trim(), cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), resKey: resKey.trim(), dataValues } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const query = (lib.trim() && cid.trim() && ver.trim() && resKey.trim() && dataValues.length > 0)
    ? `db.knd_templates.find({
  co: {
    $elemMatch: {
      lib: "${lib.trim()}",
      cid: "${cid.trim()}",
      ver: "${ver.trim()}"
    }
  }${templateId.trim() ? `,\n  "template_id": ${formatTemplateId(templateId.trim())}` : ""}
}).forEach(function (template) {

  let isUpdated = false;

  template.co.forEach(function (component) {
    if (component.cid === '${cid.trim()}') {

      template.edeps.forEach(function (dependency) {
        if (dependency.res === '${resKey.trim()}' && dependency.data) {

          const parts = dependency.data
            .split(',')
            .map(p => p.trim())
            .filter(p => p${dataValues.map(v => ` && p !== '${v}'`).join('')});

          const newData = parts.join(',');

          if (newData !== dependency.data) {
            dependency.data = newData;
            isUpdated = true;
          }
        }
      });

    }
  });

  if (isUpdated) {
    db.knd_templates.updateOne(
      { _id: template._id },
      { $set: { edeps: template.edeps } }
    );
  }
});`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-red-500" /> Remove Chart Edeps (strip values from edeps.data string)
        </h3>
        <p className="text-xs text-gray-500 mb-4">
          Finds templates containing the component, iterates each root <code className="bg-gray-100 px-1 rounded font-mono">edeps</code> entry matching <code className="bg-gray-100 px-1 rounded font-mono">res</code>, and removes specified values from the comma-separated <code className="bg-gray-100 px-1 rounded font-mono">data</code> string.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">lib</label>
            <input type="text" value={lib} onChange={e => setLib(e.target.value)}
              placeholder="e.g. clskldcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)}
              placeholder="e.g. ServicesProvidedDuringPatientsAdmission"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)}
              placeholder="e.g. 2.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)}
              placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">edeps.res key</label>
            <input type="text" value={resKey} onChange={e => setResKey(e.target.value)}
              placeholder="e.g. chart"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              data value(s) to remove <span className="font-normal text-gray-400">({dataValues.length}) — comma or newline separated</span>
            </label>
            <textarea value={dataValuesRaw} onChange={e => setDataValuesRaw(e.target.value)}
              placeholder="encounters, anotherValue"
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none resize-y" />
            {dataValues.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {dataValues.map(v => (
                  <span key={v} className="px-2 py-0.5 bg-red-50 border border-red-200 text-red-700 text-[11px] font-mono rounded-full">
                    {v}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

const EVAL_OPS = ["EQ", "NEQ", "DEQ", "AND", "OR", "GT", "GTE", "LT", "LTE", "IN", "NIN", "REGEX", "__custom__"];
const PRINT_TYPES = ["error", "warning", "info"];

function newRule(n) {
  return {
    id: Date.now() + n,
    ruleKey: "",
    evalOp: "EQ",
    evalOpCustom: "",
    evalArgs: [""],
    hasAction: true,
    message: "",
    fieldInfo: "",
    printType: "error",
    hasValueArr: false,
    valueArrOp: "LIST",
    valueArrArgs: [""],
  };
}

function parsePastedRules(text) {
  // Wrap in braces if needed, then parse as JSON
  let src = text.trim();
  if (!src.startsWith("{")) src = "{" + src + "}";
  // Remove trailing commas before } or ]
  src = src.replace(/,(\s*[}\]])/g, "$1");
  return JSON.parse(src);
}

function rulesObjToFormRules(obj) {
  return Object.entries(obj).map(([ruleKey, ruleVal], i) => {
    const evalArr = Array.isArray(ruleVal.eval) ? ruleVal.eval : [];
    const [op, ...args] = evalArr;
    const knownOp = EVAL_OPS.includes(op);
    const print = ruleVal.action?.print || null;
    const valueArr = print?.value_arr || null;
    const vaEval = Array.isArray(valueArr?.eval) ? valueArr.eval : null;
    const [vaOp, ...vaArgs] = vaEval || ["LIST"];
    return {
      id: Date.now() + i,
      ruleKey,
      evalOp: knownOp ? op : "__custom__",
      evalOpCustom: knownOp ? "" : (op || ""),
      evalArgs: args.length > 0 ? [...args] : [""],
      hasAction: !!print,
      message: print?.message || "",
      fieldInfo: print?.fieldInfo || "",
      printType: print?.printType || "error",
      hasValueArr: !!valueArr,
      valueArrOp: vaOp || "LIST",
      valueArrArgs: vaArgs.length > 0 ? [...vaArgs] : [""],
    };
  });
}

function AddLinkedTemplatesQuery() {
  const { connection } = useConnection();
  const [lib, setLib] = useState("clskldcmn");
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("1.0");
  const [templateId, setTemplateId] = useState("");
  const [linkedTemplatesRaw, setLinkedTemplatesRaw] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const linkedTemplates = linkedTemplatesRaw.split('\n').filter(Boolean).map(line => {
    const parts = line.split(',').map(p => p.trim());
    if (parts.length >= 3) {
      return {
        purpose: parts[0] || '',
        docDesc: parts[1] || '',
        templateId: parts[2] || '',
        instancemode: parts[3] ? NumberInt(1) : NumberInt(1)
      };
    }
    return null;
  }).filter(Boolean);

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "add-linked-templates", params: { lib: lib.trim(), cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), linkedTemplates } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const linkedTemplatesStr = linkedTemplates.length === 0
    ? '[\n    {\n      "purpose": "...",\n      "docDesc": "...",\n      "templateId": "...",\n      "instancemode": NumberInt(1)\n    }\n  ]'
    : '[\n    ' + linkedTemplates.map(lt => `{\n      "purpose": "${lt.purpose}",\n      "docDesc": "${lt.docDesc}",\n      "templateId": "${lt.templateId}",\n      "instancemode": NumberInt(1)\n    }`).join(',\n    ') + '\n  ]';

  const query = (lib.trim() && cid.trim() && ver.trim() && linkedTemplates.length > 0)
    ? `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        lib: "${lib.trim()}",
        cid: "${cid.trim()}",
        ver: "${ver.trim()}"
      }
    }
  },
  {
    $addToSet: {
      linkedTemplates: {
        $each: ${linkedTemplatesStr}
      }
    }
  }
);`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-emerald-500" /> Add Linked Templates ($addToSet linkedTemplates)
        </h3>
        <p className="text-xs text-gray-500 mb-4">
          Adds linked template objects to the <code className="bg-gray-100 px-1 rounded font-mono">linkedTemplates</code> array for templates matching the component filter.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">lib</label>
            <input type="text" value={lib} onChange={e => setLib(e.target.value)} placeholder="e.g. clskldcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)} placeholder="e.g. HomeboundReasons"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)} placeholder="e.g. 1.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)} placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Linked Templates (one per line: purpose, docDesc, templateId)</label>
          <textarea
            value={linkedTemplatesRaw}
            onChange={e => setLinkedTemplatesRaw(e.target.value)}
            placeholder="ord.homebound, Homebound Order, 100000309&#10;ord.careplan, Care Plan, 100000310"
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none resize-y"
          />
          <p className="text-[10px] text-gray-400 mt-1">Format: purpose, docDesc, templateId (one per line)</p>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors disabled:opacity-50">
                <Play className="w-3 h-3" /> {execLoading ? '...' : 'Execute'}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[400px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function RemoveLinkedTemplatesQuery() {
  const { connection } = useConnection();
  const [lib, setLib] = useState("clskldcmn");
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("1.0");
  const [templateId, setTemplateId] = useState("");
  const [linkedTemplateIdsRaw, setLinkedTemplateIdsRaw] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const linkedTemplateIds = linkedTemplateIdsRaw.split(/[\s,]+/).filter(Boolean);

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "remove-linked-templates", params: { lib: lib.trim(), cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), linkedTemplateIds } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const linkedTemplateIdsStr = linkedTemplateIds.length === 0
    ? '["..."]'
    : '["' + linkedTemplateIds.join('", "') + '"]';

  const query = (lib.trim() && cid.trim() && ver.trim() && linkedTemplateIds.length > 0)
    ? `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        lib: "${lib.trim()}",
        cid: "${cid.trim()}",
        ver: "${ver.trim()}"
      }
    }
  },
  {
    $pull: {
      linkedTemplates: {
        templateId: { $in: ${linkedTemplateIdsStr} }
      }
    }
  }
);`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-red-500" /> Remove Linked Templates ($pull linkedTemplates by templateId)
        </h3>
        <p className="text-xs text-gray-500 mb-4">
          Removes linked template objects from the <code className="bg-gray-100 px-1 rounded font-mono">linkedTemplates</code> array by their <code className="bg-gray-100 px-1 rounded font-mono">templateId</code> values.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">lib</label>
            <input type="text" value={lib} onChange={e => setLib(e.target.value)} placeholder="e.g. clskldcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)} placeholder="e.g. HomeboundReasons"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)} placeholder="e.g. 1.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)} placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Linked Template IDs to Remove</label>
          <textarea
            value={linkedTemplateIdsRaw}
            onChange={e => setLinkedTemplateIdsRaw(e.target.value)}
            placeholder="100000309, 100000310, 100000311"
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none resize-y"
          />
          <p className="text-[10px] text-gray-400 mt-1">Comma or space-separated template IDs</p>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors disabled:opacity-50">
                <Play className="w-3 h-3" /> {execLoading ? '...' : 'Execute'}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[400px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function AddComponentLinkedTemplatesQuery() {
  const { connection } = useConnection();
  const [cid, setCid] = useState("Orders");
  const [ver, setVer] = useState("1.0");
  const [templateId, setTemplateId] = useState("");
  const [purpose, setPurpose] = useState("");
  const [docDesc, setDocDesc] = useState("");
  const [linkedTemplateId, setLinkedTemplateId] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const linkedTemplate = {
        purpose: purpose.trim(),
        docDesc: docDesc.trim(),
        templateId: linkedTemplateId.trim(),
        instancemode: NumberInt(1)
      };
      const r = await executeDefaultQuery({ ...connection, queryType: "add-component-linked-templates", params: { cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), linkedTemplate } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const query = (cid.trim() && ver.trim() && purpose.trim() && docDesc.trim() && linkedTemplateId.trim())
    ? `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        cid: "${cid.trim()}",
        ver: "${ver.trim()}",
        "init.linkedTemplates.templateId": { $ne: "${linkedTemplateId.trim()}" }
      }
    }
  },
  {
    $addToSet: {
      "co.$.init.linkedTemplates": {
        purpose: "${purpose.trim()}",
        docDesc: "${docDesc.trim()}",
        templateId: "${linkedTemplateId.trim()}",
        instancemode: NumberInt(1)
      }
    }
  }
);`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-emerald-500" /> Add Component Linked Templates ($addToSet co.$.init.linkedTemplates)
        </h3>
        <p className="text-xs text-gray-500 mb-4">
          Adds linked template object to the <code className="bg-gray-100 px-1 rounded font-mono">co.$.init.linkedTemplates</code> array using positional operator.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)} placeholder="e.g. Orders"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)} placeholder="e.g. 1.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)} placeholder="e.g. 100000019,100000020"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">purpose</label>
            <input type="text" value={purpose} onChange={e => setPurpose(e.target.value)} placeholder="e.g. ord.relatedness"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">docDesc</label>
            <input type="text" value={docDesc} onChange={e => setDocDesc(e.target.value)} placeholder="e.g. Relatedness Change Order"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Linked Template ID</label>
            <input type="text" value={linkedTemplateId} onChange={e => setLinkedTemplateId(e.target.value)} placeholder="e.g. 100000817"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none" />
          </div>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors disabled:opacity-50">
                <Play className="w-3 h-3" /> {execLoading ? '...' : 'Execute'}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[400px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function RemoveComponentLinkedTemplatesQuery() {
  const { connection } = useConnection();
  const [cid, setCid] = useState("Orders");
  const [ver, setVer] = useState("1.0");
  const [templateId, setTemplateId] = useState("");
  const [linkedTemplateId, setLinkedTemplateId] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  async function handleExecute() {
    if (!query) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "remove-component-linked-templates", params: { cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), linkedTemplateId: linkedTemplateId.trim() } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  const query = (cid.trim() && ver.trim() && linkedTemplateId.trim())
    ? `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        cid: "${cid.trim()}",
        ver: "${ver.trim()}"
      }
    }
  },
  {
    $pull: {
      "co.$.init.linkedTemplates": {
        templateId: "${linkedTemplateId.trim()}"
      }
    }
  }
);`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-red-500" /> Remove Component Linked Templates ($pull co.$.init.linkedTemplates)
        </h3>
        <p className="text-xs text-gray-500 mb-4">
          Removes linked template object from the <code className="bg-gray-100 px-1 rounded font-mono">co.$.init.linkedTemplates</code> array by templateId.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)} placeholder="e.g. Orders"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)} placeholder="e.g. 1.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)} placeholder="e.g. 100000019,100000020"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Linked Template ID to Remove</label>
            <input type="text" value={linkedTemplateId} onChange={e => setLinkedTemplateId(e.target.value)} placeholder="e.g. 100000817"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-400 focus:border-red-400 outline-none" />
          </div>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors disabled:opacity-50">
                <Play className="w-3 h-3" /> {execLoading ? '...' : 'Execute'}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[400px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function AddRulesQuery() {
  const { connection } = useConnection();
  const [mode, setMode] = useState("builder"); // "builder" | "paste"
  const [components, setComponents] = useState([{ lib: "clskldcmn", cid: "", ver: "1.0" }]);
  const [templateId, setTemplateId] = useState("");
  const [customFilterInside, setCustomFilterInside] = useState("");
  const [customFilterOutside, setCustomFilterOutside] = useState("");
  const [rules, setRules] = useState([newRule(0)]);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  function updateComponent(index, key, val) {
    setComponents(cs => cs.map((c, i) => i === index ? { ...c, [key]: val } : c));
  }
  function addComponent() { setComponents(cs => [...cs, { lib: "clskldcmn", cid: "", ver: "1.0" }]); }
  function removeComponent(index) { setComponents(cs => cs.length > 1 ? cs.filter((_, i) => i !== index) : cs); }

  function updateRule(id, key, val) {
    setRules(rs => rs.map(r => r.id === id ? { ...r, [key]: val } : r));
  }
  function updateEvalArg(id, idx, val) {
    setRules(rs => rs.map(r => r.id === id ? { ...r, evalArgs: r.evalArgs.map((a, i) => i === idx ? val : a) } : r));
  }
  function addEvalArg(id) {
    setRules(rs => rs.map(r => r.id === id ? { ...r, evalArgs: [...r.evalArgs, ""] } : r));
  }
  function removeEvalArg(id, idx) {
    setRules(rs => rs.map(r => r.id === id ? { ...r, evalArgs: r.evalArgs.filter((_, i) => i !== idx) } : r));
  }
  function addRule() { setRules(rs => [...rs, newRule(rs.length)]); }
  function removeRule(id) { setRules(rs => rs.filter(r => r.id !== id)); }

  function handleConvertPaste() {
    setPasteError("");
    try {
      const obj = parsePastedRules(pasteText);
      const converted = rulesObjToFormRules(obj);
      if (!converted.length) { setPasteError("No rules found in pasted JSON."); return; }
      setRules(converted);
      setMode("builder");
    } catch (e) {
      setPasteError("Parse error: " + e.message);
    }
  }

  function buildRulesObj() {
    const obj = {};
    for (const r of rules) {
      if (!r.ruleKey.trim()) continue;
      const effectiveOp = r.evalOp === "__custom__" ? (r.evalOpCustom.trim() || "CUSTOM") : r.evalOp;
      const allArgs = [...r.evalArgs];
      const filteredArgs = (allArgs.length === 1 && allArgs[0].trim() === "") ? [] : allArgs;
      const entry = { eval: [effectiveOp, ...filteredArgs] };
      if (r.hasAction) {
        const print = { message: r.message, fieldInfo: r.fieldInfo, printType: r.printType };
        if (r.hasValueArr) {
          const allVaArgs = [...(r.valueArrArgs || [])];
          const filteredVaArgs = (allVaArgs.length === 1 && allVaArgs[0].trim() === "") ? [] : allVaArgs;
          print.value_arr = { eval: [r.valueArrOp || "LIST", ...filteredVaArgs] };
        }
        entry.action = { print };
      }
      obj[r.ruleKey.trim()] = entry;
    }
    return obj;
  }

  const rulesObj = buildRulesObj();
  const hasValidComponents = components.some(c => c.lib.trim() && c.cid.trim() && c.ver.trim());
  const hasValidRules = hasValidComponents && Object.keys(rulesObj).length > 0;

  const setEntries = Object.entries(rulesObj)
    .map(([k, v]) => `  "rules.${k}": ${JSON.stringify(v, null, 4).split("\n").map((l, i) => i === 0 ? l : "  " + l).join("\n")}`)
    .join(",\n");

  const coFilter = components.length === 1
    ? `{
      $elemMatch: {
        lib: "${components[0].lib.trim()}",
        cid: "${components[0].cid.trim()}",
        ver: "${components[0].ver.trim()}"${customFilterInside.trim() ? `,\n        ${customFilterInside.trim()}` : ""}
      }
    }`
    : `{
      "$all": [
${components.map(c => `        {
          "$elemMatch": {
            "lib": "${c.lib.trim()}",
            "cid": "${c.cid.trim()}",
            "ver": "${c.ver.trim()}"${customFilterInside.trim() ? `,\n            ${customFilterInside.trim()}` : ""}
          }
        }`).join(",\n")}
      ]
    }`;

  const query = hasValidRules
    ? `db.getCollection('knd_templates').updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": ${coFilter},
    "rules": { $ne: null }${customFilterOutside.trim() ? `,\n    ${customFilterOutside.trim()}` : ""}
  },
  {
    $set: {
${setEntries}
    }
  }
);`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  async function handleExecute() {
    if (!hasValidRules) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({ ...connection, queryType: "add-rules", params: { components: components.map(c => ({ lib: c.lib.trim(), cid: c.cid.trim(), ver: c.ver.trim() })), templateId: templateId.trim(), rules: rulesObj, customFilterOutside: customFilterOutside.trim() } });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  return (
    <div className="space-y-5">
      {/* Target Component */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
            <Zap className="w-4 h-4 text-orange-500" /> Add Rules ($set rules.*)
          </h3>
          <div className="flex rounded-lg border border-gray-200 overflow-hidden text-xs font-semibold">
            <button onClick={() => setMode("builder")}
              className={`px-3 py-1.5 transition-colors ${mode === "builder" ? "bg-orange-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
              Builder
            </button>
            <button onClick={() => setMode("paste")}
              className={`px-3 py-1.5 transition-colors border-l border-gray-200 ${mode === "paste" ? "bg-orange-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
              Paste &amp; Convert
            </button>
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)} placeholder="e.g. knd_tmpl_123"
              className="w-full md:w-1/4 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-gray-600">Target Components <span className="font-normal text-gray-400">(all must be present)</span></label>
              <button onClick={addComponent}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-orange-50 text-orange-700 rounded-lg border border-orange-200 hover:bg-orange-100 transition-colors">
                <Plus className="w-3 h-3" /> Add Component
              </button>
            </div>
            <div className="space-y-3">
              {components.map((c, i) => (
                <div key={i} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end border border-gray-200 rounded-lg p-3 bg-gray-50">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">lib</label>
                    <input type="text" value={c.lib} onChange={e => updateComponent(i, "lib", e.target.value)} placeholder="e.g. clskldcmn"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
                    <input type="text" value={c.cid} onChange={e => updateComponent(i, "cid", e.target.value)} placeholder="e.g. PatientInformation"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
                    <input type="text" value={c.ver} onChange={e => updateComponent(i, "ver", e.target.value)} placeholder="e.g. 1.0"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none bg-white" />
                  </div>
                  <div>
                    {components.length > 1 && (
                      <button onClick={() => removeComponent(i)}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-red-50 text-red-600 rounded-lg border border-red-200 hover:bg-red-100 transition-colors">
                        <X className="w-3 h-3" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Inside $elemMatch) <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={customFilterInside} onChange={e => setCustomFilterInside(e.target.value)}
              placeholder='e.g. status: "active"'
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
            <p className="text-[10px] text-gray-400 mt-1">Additional conditions inside component matching</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Outside co) <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={customFilterOutside} onChange={e => setCustomFilterOutside(e.target.value)}
              placeholder='e.g. category: 1, isTest: false'
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
            <p className="text-[10px] text-gray-400 mt-1">Root-level conditions on the template</p>
          </div>
        </div>
      </div>

      {/* Paste & Convert panel */}
      {mode === "paste" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-800">Paste Existing Rules JSON</h3>
            <button onClick={handleConvertPaste}
              className="flex items-center gap-1 px-4 py-1.5 text-xs font-semibold bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors">
              <Play className="w-3 h-3" /> Convert to Builder
            </button>
          </div>
          <p className="text-[10px] text-gray-400">Paste the rules object (with or without outer braces). Each top-level key becomes a rule.</p>
          <textarea
            value={pasteText}
            onChange={e => { setPasteText(e.target.value); setPasteError(""); }}
            rows={14}
            placeholder={`"com#Goals#rule1AA": {\n  "eval": ["FILTERARRAY", "NEQ", "_.lib_Goals_2_0.GoalsList", "isDeleted", "true"]\n},\n"com#Goals#rule1": {\n  "eval": ["EQ", "out.com#Goals#rule1AA", "0"],\n  "action": { "print": { "message": "...", "fieldInfo": "", "printType": "error" } }\n}`}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none resize-y"
          />
          {pasteError && <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-mono">{pasteError}</div>}
        </div>
      )}

      {/* Rule Builder */}
      {mode === "builder" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-800">Rules <span className="text-xs font-normal text-gray-400 ml-1">{rules.length} rule{rules.length !== 1 ? "s" : ""}</span></h3>
            <button onClick={addRule}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-orange-50 text-orange-700 rounded-lg border border-orange-200 hover:bg-orange-100 transition-colors">
              <Plus className="w-3 h-3" /> Add Rule
            </button>
          </div>

          {rules.map((r, ri) => (
            <div key={r.id} className="border border-gray-200 rounded-xl p-4 space-y-3 bg-gray-50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">Rule {ri + 1}</span>
                {rules.length > 1 && (
                  <button onClick={() => removeRule(r.id)} className="p-1 text-red-400 hover:text-red-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Rule Key */}
              <div>
                <label className="block text-[10px] font-semibold text-gray-500 mb-1">Rule Key <span className="font-normal text-gray-400">(e.g. com#PatientInformation#rule18)</span></label>
                <input type="text" value={r.ruleKey} onChange={e => updateRule(r.id, "ruleKey", e.target.value)}
                  placeholder="com#PatientInformation#rule18"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none bg-white" />
              </div>

              {/* Eval */}
              <div>
                <label className="block text-[10px] font-semibold text-gray-500 mb-1">eval <span className="font-normal text-gray-400">(empty args are excluded)</span></label>
                <div className="flex items-start gap-2 flex-wrap">
                  <select value={r.evalOp} onChange={e => updateRule(r.id, "evalOp", e.target.value)}
                    className="px-2 py-2 border border-gray-300 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-orange-400 outline-none bg-white text-orange-700">
                    {EVAL_OPS.map(op => <option key={op} value={op}>{op === "__custom__" ? "Custom..." : op}</option>)}
                  </select>
                  {r.evalOp === "__custom__" && (
                    <input type="text" value={r.evalOpCustom} onChange={e => updateRule(r.id, "evalOpCustom", e.target.value)}
                      placeholder="e.g. FILTERARRAY"
                      className="w-32 px-3 py-2 border border-orange-300 rounded-lg font-mono text-xs font-semibold text-orange-700 focus:ring-1 focus:ring-orange-400 outline-none bg-white" />
                  )}
                  <div className="flex-1 flex flex-wrap gap-2">
                    {r.evalArgs.map((arg, ai) => (
                      <div key={ai} className="flex items-center gap-1 min-w-[160px]">
                        <input type="text" value={arg} onChange={e => updateEvalArg(r.id, ai, e.target.value)}
                          placeholder={`arg ${ai + 1}`}
                          className={`flex-1 px-3 py-2 border rounded-lg font-mono text-xs focus:ring-1 focus:ring-orange-400 outline-none bg-white ${arg.trim() === "" ? "border-gray-200 bg-gray-50 text-gray-400" : "border-gray-300"}`} />
                        <button onClick={() => removeEvalArg(r.id, ai)} className="text-red-300 hover:text-red-600 shrink-0"><X className="w-3 h-3" /></button>
                      </div>
                    ))}
                    <button onClick={() => addEvalArg(r.id)}
                      className="px-2 py-2 text-[10px] font-semibold bg-gray-100 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-200 transition-colors whitespace-nowrap">
                      + arg
                    </button>
                  </div>
                </div>
              </div>

              {/* Action toggle */}
              <div className="flex items-center gap-2">
                <input type="checkbox" id={`act-${r.id}`} checked={r.hasAction} onChange={e => updateRule(r.id, "hasAction", e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-gray-300 text-orange-500 focus:ring-orange-400" />
                <label htmlFor={`act-${r.id}`} className="text-[10px] font-semibold text-gray-500 cursor-pointer">Has action (print)</label>
              </div>

              {r.hasAction && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pl-5 border-l-2 border-orange-200">
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">message</label>
                    <input type="text" value={r.message} onChange={e => updateRule(r.id, "message", e.target.value)}
                      placeholder="e.g. CBSA Should Not be Blank"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-orange-400 outline-none bg-white" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">printType</label>
                    <select value={r.printType} onChange={e => updateRule(r.id, "printType", e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-orange-400 outline-none bg-white">
                      {PRINT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">fieldInfo <span className="font-normal text-gray-400">(optional)</span></label>
                    <input type="text" value={r.fieldInfo} onChange={e => updateRule(r.id, "fieldInfo", e.target.value)}
                      placeholder="leave blank or field path"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-1 focus:ring-orange-400 outline-none bg-white" />
                  </div>
                  <div className="md:col-span-3 flex items-center gap-2 pt-1">
                    <input type="checkbox" id={`va-${r.id}`} checked={!!r.hasValueArr} onChange={e => updateRule(r.id, "hasValueArr", e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-gray-300 text-orange-500 focus:ring-orange-400" />
                    <label htmlFor={`va-${r.id}`} className="text-[10px] font-semibold text-gray-500 cursor-pointer">Has value_arr</label>
                  </div>
                  {r.hasValueArr && (
                    <div className="md:col-span-3 space-y-1">
                      <label className="block text-[10px] font-semibold text-gray-500">value_arr <span className="font-normal text-gray-400">(eval op + args)</span></label>
                      <div className="flex items-start gap-2 flex-wrap">
                        <input type="text" value={r.valueArrOp || "LIST"} onChange={e => updateRule(r.id, "valueArrOp", e.target.value)}
                          placeholder="LIST"
                          className="w-24 px-2 py-2 border border-orange-300 rounded-lg font-mono text-xs font-semibold text-orange-700 focus:ring-1 focus:ring-orange-400 outline-none bg-white" />
                        <div className="flex-1 flex flex-wrap gap-2">
                          {(r.valueArrArgs || [""]).map((arg, ai) => (
                            <div key={ai} className="flex items-center gap-1 min-w-[160px]">
                              <input type="text" value={arg} onChange={e => {
                                const next = [...(r.valueArrArgs || [])];
                                next[ai] = e.target.value;
                                updateRule(r.id, "valueArrArgs", next);
                              }}
                                placeholder={`val ${ai + 1}`}
                                className={`flex-1 px-3 py-2 border rounded-lg font-mono text-xs focus:ring-1 focus:ring-orange-400 outline-none bg-white ${arg.trim() === "" ? "border-gray-200 bg-gray-50 text-gray-400" : "border-gray-300"}`} />
                              <button onClick={() => {
                                const next = (r.valueArrArgs || []).filter((_, i) => i !== ai);
                                updateRule(r.id, "valueArrArgs", next.length ? next : [""]);
                              }} className="text-red-300 hover:text-red-600 shrink-0"><X className="w-3 h-3" /></button>
                            </div>
                          ))}
                          <button onClick={() => updateRule(r.id, "valueArrArgs", [...(r.valueArrArgs || []), ""])}
                            className="px-2 py-2 text-[10px] font-semibold bg-gray-100 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-200 transition-colors whitespace-nowrap">
                            + arg
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Generated query */}
      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated Query <span className="text-xs font-normal text-gray-400 ml-1">({Object.keys(rulesObj).length} rule{Object.keys(rulesObj).length !== 1 ? "s" : ""})</span>
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[600px] whitespace-pre-wrap font-mono">{query}</pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function AddRuleSetQuery() {
  const { connection } = useConnection();
  const [components, setComponents] = useState([{ cid: "", ver: "" }]);
  const [templateId, setTemplateId] = useState("");
  const [customFilterInside, setCustomFilterInside] = useState("");
  const [customFilterOutside, setCustomFilterOutside] = useState("");
  const [ruleSetName, setRuleSetName] = useState("submit");
  const [ruleKeysRaw, setRuleKeysRaw] = useState("");
  const [excludeTest, setExcludeTest] = useState(true);
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  function updateComponent(index, key, val) {
    setComponents(cs => cs.map((c, i) => i === index ? { ...c, [key]: val } : c));
  }
  function addComponent() { setComponents(cs => [...cs, { cid: "", ver: "" }]); }
  function removeComponent(index) { setComponents(cs => cs.length > 1 ? cs.filter((_, i) => i !== index) : cs); }

  const ruleKeys = ruleKeysRaw.split(/\n|,/).map(s => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
  const hasValid = components.some(c => c.cid.trim() && c.ver.trim()) && ruleKeys.length > 0;

  const coFilter = components.length === 1
    ? `{
      $elemMatch: {
        cid: "${components[0].cid.trim()}",
        ver: "${components[0].ver.trim()}"${customFilterInside.trim() ? `,\n        ${customFilterInside.trim()}` : ""}
      }
    }`
    : `{
      "$all": [
${components.map(c => `        {
          "$elemMatch": {
            "cid": "${c.cid.trim()}",
            "ver": "${c.ver.trim()}"${customFilterInside.trim() ? `,\n            ${customFilterInside.trim()}` : ""}
          }
        }`).join(",\n")}
      ]
    }`;

  const ruleKeysStr = ruleKeys.map(k => `        "${k}"`).join(",\n");

  const query = hasValid ? `db.getCollection('knd_templates').updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}${excludeTest ? `    "isTest": { "$ne": true },\n` : ""}    "co": ${coFilter},
    "ruleSets": { "$exists": true, "$ne": null }${customFilterOutside.trim() ? `,\n    ${customFilterOutside.trim()}` : ""}
  },
  {
    "$addToSet": {
      "ruleSets.${ruleSetName}": {
        "$each": [
${ruleKeysStr}
        ]
      }
    }
  }
);` : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  async function handleExecute() {
    if (!hasValid) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({
        ...connection,
        queryType: "add-rule-set",
        params: { components: components.map(c => ({ cid: c.cid.trim(), ver: c.ver.trim() })), templateId: templateId.trim(), ruleSetName, ruleKeys, excludeTest, customFilterOutside: customFilterOutside.trim() }
      });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-indigo-500" /> Add Rule Set ($addToSet ruleSets.*)
        </h3>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
              <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)} placeholder="e.g. knd_tmpl_123"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Rule Set</label>
              <div className="flex rounded-lg border border-gray-300 overflow-hidden text-sm font-semibold">
                {["submit", "44"].map(opt => (
                  <button key={opt} onClick={() => setRuleSetName(opt)}
                    className={`flex-1 py-2 transition-colors ${
                      ruleSetName === opt
                        ? "bg-indigo-600 text-white"
                        : "bg-white text-gray-600 hover:bg-gray-50"
                    } ${opt === "44" ? "border-l border-gray-300" : ""}` }>
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-gray-600">Target Components <span className="font-normal text-gray-400">(all must be present)</span></label>
              <button onClick={addComponent}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-indigo-50 text-indigo-700 rounded-lg border border-indigo-200 hover:bg-indigo-100 transition-colors">
                <Plus className="w-3 h-3" /> Add Component
              </button>
            </div>
            <div className="space-y-3">
              {components.map((c, i) => (
                <div key={i} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end border border-gray-200 rounded-lg p-3 bg-gray-50">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
                    <input type="text" value={c.cid} onChange={e => updateComponent(i, "cid", e.target.value)} placeholder="e.g. Timesheet"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
                    <input type="text" value={c.ver} onChange={e => updateComponent(i, "ver", e.target.value)} placeholder="e.g. 5.0"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none bg-white" />
                  </div>
                  <div>
                    {components.length > 1 && (
                      <button onClick={() => removeComponent(i)}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-red-50 text-red-600 rounded-lg border border-red-200 hover:bg-red-100 transition-colors">
                        <X className="w-3 h-3" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <input type="checkbox" id="exclude-test" checked={excludeTest} onChange={e => setExcludeTest(e.target.checked)}
            className="w-3.5 h-3.5 rounded border-gray-300 text-indigo-500 focus:ring-indigo-400" />
          <label htmlFor="exclude-test" className="text-xs font-semibold text-gray-500 cursor-pointer">
            Exclude test templates <span className="font-normal text-gray-400">(isTest: &#123;$ne: true&#125;)</span>
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Inside $elemMatch) <span className="font-normal text-gray-400">(optional)</span></label>
          <input type="text" value={customFilterInside} onChange={e => setCustomFilterInside(e.target.value)}
            placeholder='e.g. status: "active"'
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none" />
          <p className="text-[10px] text-gray-400 mt-1">Additional conditions inside component matching</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Outside co) <span className="font-normal text-gray-400">(optional)</span></label>
          <input type="text" value={customFilterOutside} onChange={e => setCustomFilterOutside(e.target.value)}
            placeholder='e.g. category: 1, isTest: false'
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none" />
          <p className="text-[10px] text-gray-400 mt-1">Root-level conditions on the template</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Rule Keys to add <span className="font-normal text-gray-400">(one per line, or comma-separated)</span>
          </label>
          <textarea value={ruleKeysRaw} onChange={e => setRuleKeysRaw(e.target.value)} rows={6}
            placeholder={`com#Timesheet#rule1\ncom#Timesheet#rule2\ncom#CaregiverDigitalSign#rule1`}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none resize-y" />
        </div>
        {ruleKeys.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {ruleKeys.map((k, i) => (
              <span key={i} className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[10px] font-mono">{k}</span>
            ))}
          </div>
        )}
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated Query
              <span className="ml-2 px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[10px] font-semibold">ruleSets.{ruleSetName}</span>
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">{query}</pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function DeleteRuleSetQuery() {
  const { connection } = useConnection();
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [customFilterInside, setCustomFilterInside] = useState("");
  const [customFilterOutside, setCustomFilterOutside] = useState("");
  const [ruleSetName, setRuleSetName] = useState("submit");
  const [ruleKeysRaw, setRuleKeysRaw] = useState("");
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [findLoading, setFindLoading] = useState(false);
  const [findError, setFindError] = useState("");
  const [foundTemplates, setFoundTemplates] = useState(null);
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const parsedKeys = ruleKeysRaw.split(/\n|,/).map(s => s.trim().replace(/^"|"$/g, "")).filter(Boolean);

  function toggleKey(k) {
    setSelectedKeys(prev =>
      prev.includes(k) ? prev.filter(x => x !== k) : [...prev, k]
    );
  }
  function selectAll() { setSelectedKeys([...parsedKeys]); }
  function clearAll() { setSelectedKeys([]); }

  async function handleFind() {
    if (!cid.trim() && !ver.trim() && !templateId.trim()) return;
    setFindLoading(true); setFindError(""); setFoundTemplates(null);
    try {
      const r = await executeDefaultQuery({
        ...connection,
        queryType: "find-rule-set-templates",
        params: { cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), ruleSetName }
      });
      setFoundTemplates(r.templates || []);
    } catch (e) { setFindError(e.message); }
    finally { setFindLoading(false); }
  }

  const hasValid = selectedKeys.length > 0;

  function buildFilter() {
    const parts = [];
    if (cid.trim() || ver.trim() || customFilterInside.trim()) {
      const coConditions = [];
      if (cid.trim()) coConditions.push(`        "cid": "${cid.trim()}"`);
      if (ver.trim()) coConditions.push(`        "ver": "${ver.trim()}"`);
      if (customFilterInside.trim()) coConditions.push(`        ${customFilterInside.trim()}`);
      parts.push(`    "co": { $elemMatch: {\n${coConditions.join(",\n")}\n    } }`);
    }
    if (templateId.trim()) parts.push(`    "_id": "${templateId.trim()}"`);
    parts.push(`    "ruleSets.${ruleSetName}": { $in: [${selectedKeys.map(k => `"${k}"`).join(", ")}] }`);
    if (customFilterOutside.trim()) parts.push(`    ${customFilterOutside.trim()}`);
    return parts.join(",\n");
  }

  const query = hasValid
    ? `db.knd_templates.updateMany(
  {
${buildFilter()}
  },
  {
    $pull: {
      "ruleSets.${ruleSetName}": { $in: [${selectedKeys.map(k => `"${k}"`).join(", ")}] }
    }
  }
);`
    : "";

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  async function handleExecute() {
    if (!hasValid) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({
        ...connection,
        queryType: "delete-rule-set",
        params: { cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), ruleSetName, ruleKeys: selectedKeys, customFilterOutside: customFilterOutside.trim() }
      });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-rose-500" /> Delete from Rule Set ($pull)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)} placeholder="e.g. Timesheet"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-rose-400 focus:border-rose-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)} placeholder="e.g. 5.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-rose-400 focus:border-rose-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)} placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-rose-400 focus:border-rose-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Rule Set</label>
            <div className="flex rounded-lg border border-gray-300 overflow-hidden text-sm font-semibold h-[42px]">
              {["submit", "44"].map(opt => (
                <button key={opt} onClick={() => { setRuleSetName(opt); setFoundTemplates(null); }}
                  className={`flex-1 transition-colors ${
                    ruleSetName === opt ? "bg-rose-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"
                  } ${opt === "44" ? "border-l border-gray-300" : ""}` }>
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 space-y-3">
          <button onClick={handleFind} disabled={findLoading}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-rose-50 text-rose-700 rounded-lg border border-rose-200 hover:bg-rose-100 disabled:opacity-50 transition-colors">
            <Search className="w-3.5 h-3.5" /> {findLoading ? "Searching..." : "Find Matching Templates"}
          </button>
          {findError && <div className="text-xs text-red-600 font-mono">{findError}</div>}

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Inside $elemMatch) <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={customFilterInside} onChange={e => setCustomFilterInside(e.target.value)}
              placeholder='e.g. status: "active"'
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-rose-400 focus:border-rose-400 outline-none" />
            <p className="text-[10px] text-gray-400 mt-1">Additional conditions inside component matching</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Filter (Outside co) <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={customFilterOutside} onChange={e => setCustomFilterOutside(e.target.value)}
              placeholder='e.g. category: 1, isTest: false'
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-rose-400 focus:border-rose-400 outline-none" />
            <p className="text-[10px] text-gray-400 mt-1">Root-level conditions on the template</p>
          </div>
        </div>

        {foundTemplates !== null && (
          <div className="mt-3">
            {foundTemplates.length === 0
              ? <div className="text-xs text-gray-500">No templates found matching the filter.</div>
              : (
                <div className="flex flex-wrap gap-1.5">
                  {foundTemplates.map((t, i) => (
                    <span key={i} className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded text-[10px] font-mono">
                      {t._id} {t.name ? `— ${t.name}` : ""}
                    </span>
                  ))}
                </div>
              )
            }
          </div>
        )}
      </div>

      {/* Rule keys input + multiselect */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Rule Keys <span className="font-normal text-gray-400">(one per line or comma-separated)</span>
          </label>
          <textarea value={ruleKeysRaw} onChange={e => { setRuleKeysRaw(e.target.value); setSelectedKeys([]); }} rows={4}
            placeholder={`com#Timesheet#rule1\ncom#Timesheet#rule2`}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-rose-400 focus:border-rose-400 outline-none resize-y" />
        </div>

        {parsedKeys.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Select keys to delete</span>
              <div className="flex gap-2">
                <button onClick={selectAll} className="text-[10px] font-semibold text-rose-600 hover:underline">Select All</button>
                <span className="text-gray-300">|</span>
                <button onClick={clearAll} className="text-[10px] font-semibold text-gray-500 hover:underline">Clear</button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {parsedKeys.map((k, i) => (
                <button key={i} onClick={() => toggleKey(k)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors ${
                    selectedKeys.includes(k)
                      ? "bg-rose-600 text-white border-rose-600"
                      : "bg-white text-gray-600 border-gray-300 hover:border-rose-400 hover:text-rose-600"
                  }`}>
                  {k}
                </button>
              ))}
            </div>
            <div className="mt-1.5 text-[10px] text-gray-400">
              {selectedKeys.length} of {parsedKeys.length} selected
            </div>
          </div>
        )}
      </div>

      {/* Generated query */}
      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated Query
              <span className="ml-2 px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded text-[10px] font-semibold">ruleSets.{ruleSetName}</span>
              <span className="ml-1 px-2 py-0.5 bg-gray-100 text-gray-600 border border-gray-200 rounded text-[10px]">{selectedKeys.length} key{selectedKeys.length !== 1 ? "s" : ""}</span>
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[400px] whitespace-pre-wrap font-mono">{query}</pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function AddChartMapQuery() {
  const { connection } = useConnection();
  const [lib, setLib] = useState("clskldcmn");
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("1.0");
  const [templateId, setTemplateId] = useState("");
  const [chartMapKey, setChartMapKey] = useState("");
  const [chartMapValue, setChartMapValue] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const hasValid = lib.trim() && cid.trim() && ver.trim() && chartMapKey.trim() && chartMapValue.trim();

  const query = hasValid
    ? `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        lib: "${lib.trim()}",
        cid: "${cid.trim()}",
        ver: "${ver.trim()}",
        $or: [
          { "chart_map.${chartMapKey.trim()}": { $exists: false } },
          { "chart_map.${chartMapKey.trim()}": { $ne: "${chartMapValue.trim()}" } }
        ]
      }
    }
  },
  {
    $set: {
      "co.$[elem].chart_map.${chartMapKey.trim()}": "${chartMapValue.trim()}"
    }
  },
  {
    arrayFilters: [
      {
        "elem.lib": "${lib.trim()}",
        "elem.cid": "${cid.trim()}",
        "elem.ver": "${ver.trim()}"
      }
    ]
  }
);`
    : "";

  async function handleExecute() {
    if (!hasValid) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({
        ...connection,
        queryType: "add-chart-map",
        params: { lib: lib.trim(), cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim(), chartMapKey: chartMapKey.trim(), chartMapValue: chartMapValue.trim() }
      });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-orange-500" /> Add Chart Map ($set co.$[elem].chart_map.*)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">lib</label>
            <input type="text" value={lib} onChange={e => setLib(e.target.value)} placeholder="e.g. clskldcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)} placeholder="e.g. Prognosis"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)} placeholder="e.g. 1.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)} placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">chart_map Key</label>
            <input type="text" value={chartMapKey} onChange={e => setChartMapKey(e.target.value)} placeholder="e.g. Prognosis"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">chart_map Value</label>
            <input type="text" value={chartMapValue} onChange={e => setChartMapValue(e.target.value)} placeholder="e.g. prognosis"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

function AddRtuQuery() {
  const { connection } = useConnection();
  const [lib, setLib] = useState("clskldcmn");
  const [cid, setCid] = useState("");
  const [ver, setVer] = useState("1.0");
  const [templateId, setTemplateId] = useState("");
  const [copied, setCopied] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [execError, setExecError] = useState("");
  const [execLoading, setExecLoading] = useState(false);

  const hasValid = lib.trim() && cid.trim() && ver.trim();

  const query = hasValid
    ? `db.knd_templates.updateMany(
  {
${templateId.trim() ? `    "template_id": ${formatTemplateId(templateId.trim())},\n` : ""}    "co": {
      $elemMatch: {
        lib: "${lib.trim()}",
        cid: "${cid.trim()}",
        ver: "${ver.trim()}"
      }
    }
  },
  {
    $set: {
      "co.$[elem].rtu": NumberInt(1)
    }
  },
  {
    arrayFilters: [
      {
        "elem.lib": "${lib.trim()}",
        "elem.cid": "${cid.trim()}",
        "elem.ver": "${ver.trim()}"
      }
    ]
  }
);`
    : "";

  async function handleExecute() {
    if (!hasValid) return;
    setExecLoading(true); setExecResult(null); setExecError("");
    try {
      const r = await executeDefaultQuery({
        ...connection,
        queryType: "add-rtu",
        params: { lib: lib.trim(), cid: cid.trim(), ver: ver.trim(), templateId: templateId.trim() }
      });
      setExecResult(r);
    } catch (e) { setExecError(e.message); }
    finally { setExecLoading(false); }
  }

  function handleCopy() {
    if (!query) return;
    navigator.clipboard.writeText(query);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-orange-500" /> Add RTU ($set co.$[elem].rtu to NumberInt(1))
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">lib</label>
            <input type="text" value={lib} onChange={e => setLib(e.target.value)} placeholder="e.g. clskldcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cid</label>
            <input type="text" value={cid} onChange={e => setCid(e.target.value)} placeholder="e.g. Prognosis"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">ver</label>
            <input type="text" value={ver} onChange={e => setVer(e.target.value)} placeholder="e.g. 1.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template ID <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={templateId} onChange={e => setTemplateId(e.target.value)} placeholder="e.g. knd_tmpl_123"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none" />
          </div>
        </div>
      </div>

      {query && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated Query</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy"}
              </button>
              <button onClick={handleExecute} disabled={execLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-lg border border-violet-600 hover:bg-violet-700 disabled:opacity-50 transition-colors">
                <Terminal className="w-3 h-3" /> {execLoading ? "Running..." : "Execute"}
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">
              {query}
            </pre>
          </div>
          <div className="mt-3"><ExecResult result={execResult} error={execError} loading={execLoading} /></div>
        </div>
      )}
    </div>
  );
}

/* ─── Main page ──────────────────────────────────────────────────────────────── */
const PAGE_TABS = [
  { id: "builder", label: "Query Builder" },
  { id: "default-queries", label: "Default Mongo Queries" },
];

export default function QueryBuilder() {
  const [activeTab, setActiveTab] = useState("builder");

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Search className="w-6 h-6 text-emerald-600" /> Query Builder
        </h2>
        <p className="text-gray-500 mt-1">Filter templates using structured fields, or generate common Mongo queries</p>
      </div>

      <div className="flex border-b border-gray-200 mb-6">
        {PAGE_TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}>
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "builder" && <QueryBuilderTab />}
      {activeTab === "default-queries" && <DefaultMongoQueriesTab />}
    </div>
  );
}
