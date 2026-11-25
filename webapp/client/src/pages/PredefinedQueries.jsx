import React, { useState, useMemo, useCallback } from "react";
import { useConnection } from "../App";
import { executePredefined } from "../api";
import PREDEFINED_QUERIES, { groupByCategory } from "../data/predefinedQueries";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import {
  Bookmark,
  Play,
  Eye,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Search,
  Copy,
  Check,
  AlertTriangle,
  Plus,
  Trash2,
  Hammer,
  Download,
} from "lucide-react";
import { copyToClipboard } from "../utils/clipboard";

// ─── Parameter input form ────────────────────────────────────────────────────
function ParamForm({ params, values, onChange }) {
  return (
    <div className="space-y-3">
      {params.map(p => (
        <div key={p.key}>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            {p.label}
          </label>
          {p.multiline ? (
            <textarea
              value={values[p.key] ?? p.default}
              onChange={e => onChange(p.key, e.target.value)}
              rows={5}
              placeholder={p.placeholder}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          ) : (
            <input
              type="text"
              value={values[p.key] ?? p.default}
              onChange={e => onChange(p.key, e.target.value)}
              placeholder={p.placeholder}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Single Query Card ───────────────────────────────────────────────────────
function QueryCard({ query }) {
  const { connection } = useConnection();
  const [expanded, setExpanded] = useState(false);
  const [paramValues, setParamValues] = useState(() => {
    const init = {};
    query.params.forEach(p => { init[p.key] = p.default; });
    return init;
  });
  const [previewJson, setPreviewJson] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  function handleParamChange(key, value) {
    setParamValues(prev => ({ ...prev, [key]: value }));
    setPreviewJson(null);
    setResult(null);
  }

  function handlePreview() {
    setError("");
    try {
      const ops = query.buildOperations(paramValues);
      setPreviewJson(ops);
    } catch (err) {
      setError("Build error: " + err.message);
    }
  }

  async function handleExecute() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const ops = query.buildOperations(paramValues);
      // Determine collection: query may override, or param may specify targetCollection
      const col = paramValues.targetCollection || query.collection || connection.collection;
      const data = await executePredefined({
        ...connection,
        collection: col,
        operations: ops,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    if (!previewJson) return;
    copyToClipboard(JSON.stringify(previewJson, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const typeBadge = {
    updateMany: "bg-amber-50 text-amber-700 border-amber-200",
    updateOne: "bg-amber-50 text-amber-700 border-amber-200",
    find: "bg-blue-50 text-blue-700 border-blue-200",
    findOne: "bg-blue-50 text-blue-700 border-blue-200",
    aggregate: "bg-purple-50 text-purple-700 border-purple-200",
    insertOne: "bg-emerald-50 text-emerald-700 border-emerald-200",
    insertMany: "bg-emerald-50 text-emerald-700 border-emerald-200",
    deleteOne: "bg-red-50 text-red-700 border-red-200",
    deleteMany: "bg-red-50 text-red-700 border-red-200",
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-5 py-4 flex items-center gap-3 hover:bg-gray-50/50 transition-colors text-left"
      >
        {expanded
          ? <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
          : <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
        }
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-gray-900 text-sm">{query.name}</h3>
            <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-full border ${typeBadge[query.type] || "bg-gray-50 text-gray-600 border-gray-200"}`}>
              {query.type}
            </span>
            {query.collection && query.collection !== "knd_templates" && (
              <span className="px-2 py-0.5 text-[10px] font-mono bg-gray-100 text-gray-600 rounded-full">
                {query.collection}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-0.5 truncate">{query.description}</p>
        </div>
      </button>

      {/* Expanded body */}
      {expanded && (
        <div className="border-t border-gray-100 px-5 py-5 space-y-4">
          {/* Params */}
          <ParamForm
            params={query.params}
            values={paramValues}
            onChange={handleParamChange}
          />

          {/* Actions */}
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={handlePreview}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" /> Preview Query
            </button>
            <button
              onClick={handleExecute}
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              <Play className="w-3.5 h-3.5" /> Execute
            </button>
          </div>

          <ErrorBanner message={error} />
          {loading && <LoadingSpinner text="Executing..." />}

          {/* Preview */}
          {previewJson && (
            <div className="rounded-lg overflow-hidden border border-gray-200">
              <div className="px-4 py-2 bg-gray-50 flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-600">Generated Operation(s)</span>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="p-4 bg-gray-900 text-emerald-300 text-[11px] overflow-auto max-h-[300px] whitespace-pre-wrap">
                {JSON.stringify(previewJson, null, 2)}
              </pre>
            </div>
          )}

          {/* Result */}
          {result && (
            <div className="space-y-3">
              {result.results && result.results.map((r, i) => (
                <div key={i} className="rounded-lg border border-gray-200 overflow-hidden">
                  <div className="px-4 py-2.5 bg-gray-50 flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-semibold text-gray-700 uppercase">{r.type}</span>
                    {r.matchedCount !== undefined && (
                      <span className="text-xs text-gray-500">
                        matched: {r.matchedCount} · modified: {r.modifiedCount}
                      </span>
                    )}
                    {r.deletedCount !== undefined && (
                      <span className="text-xs text-gray-500">deleted: {r.deletedCount}</span>
                    )}
                    {r.insertedId && (
                      <span className="text-xs text-gray-500">id: {r.insertedId}</span>
                    )}
                    {r.insertedCount !== undefined && (
                      <span className="text-xs text-gray-500">inserted: {r.insertedCount}</span>
                    )}
                    {r.count !== undefined && (
                      <span className="text-xs text-gray-500">{r.count} docs</span>
                    )}
                  </div>
                  {r.data && (
                    <pre className="p-4 bg-gray-900 text-emerald-300 text-[11px] overflow-auto max-h-[300px] whitespace-pre-wrap">
                      {JSON.stringify(r.data, null, 2)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Interactive Find Query Builder ──────────────────────────────────────────
const FILTER_TYPES = [
  { id: "template_id", label: "Template ID", field: "template_id", type: "text", placeholder: "100000017", multi: true },
  { id: "category", label: "Category", field: "category", type: "select", options: [
    { value: "0", label: "0 — Template" },
    { value: "1", label: "1 — Form" },
    { value: "2", label: "2 — Sub-Form" },
    { value: "3", label: "3 — Order" },
  ] },
  { id: "purpose", label: "Purpose", field: "purpose", type: "text", placeholder: "ord.changeorder" },
  { id: "status", label: "Status", field: "status", type: "text", placeholder: "approved" },
  { id: "name_regex", label: "Name (regex)", field: "name", type: "regex", placeholder: "Visit Note" },
  { id: "co_component", label: "Component (co)", type: "component", fields: [
    { key: "lib", label: "Library", placeholder: "clcmn" },
    { key: "cid", label: "CID", placeholder: "Timesheet" },
    { key: "ver", label: "Version", placeholder: "5.0" },
  ] },
  { id: "co_edeps", label: "Component edeps contains", type: "component_edeps", fields: [
    { key: "lib", label: "Library", placeholder: "clcmn" },
    { key: "cid", label: "CID", placeholder: "Timesheet" },
    { key: "ver", label: "Version", placeholder: "5.0" },
    { key: "edeps", label: "edeps value", placeholder: "serviceDetails" },
  ] },
  { id: "co_init", label: "Component init field", type: "component_init", fields: [
    { key: "cid", label: "CID", placeholder: "Timesheet" },
    { key: "ver", label: "Version", placeholder: "5.0" },
    { key: "initKey", label: "init field", placeholder: "FormType" },
    { key: "initValue", label: "init value", placeholder: "eChart" },
  ] },
  { id: "edeps_res", label: "Template edeps.res", field: "edeps.res", type: "text", placeholder: "chart" },
  { id: "edeps_res_ne", label: "Template edeps.res NOT contains", field: "edeps.res", type: "text_ne", placeholder: "serviceDetails" },
  { id: "has_rules", label: "Has rules", field: "rules", type: "exists" },
  { id: "has_rulesets", label: "Has ruleSets", field: "ruleSets", type: "exists" },
  { id: "ruleset_submit", label: "ruleSets.submit contains", field: "ruleSets.submit", type: "text", placeholder: "com#Timesheet#rule1" },
  { id: "isTest", label: "Is Test", field: "isTest", type: "select", options: [
    { value: "true", label: "true" },
    { value: "false", label: "false" },
    { value: "ne_true", label: "Not true ($ne)" },
  ] },
  { id: "custom", label: "Custom JSON filter", type: "json", placeholder: '{ "scope": 0 }' },
];

function FindQueryBuilder() {
  const { connection } = useConnection();
  const [filters, setFilters] = useState([]);
  const [projection, setProjection] = useState("template_id,name,purpose,category");
  const [sortField, setSortField] = useState("_id");
  const [sortDir, setSortDir] = useState("-1");
  const [limitVal, setLimitVal] = useState(50);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  function addFilter(typeId) {
    const ft = FILTER_TYPES.find(f => f.id === typeId);
    if (!ft) return;
    setFilters(prev => [...prev, { typeId, values: {} }]);
  }

  function removeFilter(idx) {
    setFilters(prev => prev.filter((_, i) => i !== idx));
  }

  function setFilterValue(idx, key, val) {
    setFilters(prev => prev.map((f, i) => i === idx ? { ...f, values: { ...f.values, [key]: val } } : f));
  }

  // Build the MongoDB query from filters
  const buildQuery = useCallback(() => {
    const query = {};
    const andClauses = [];

    filters.forEach(f => {
      const ft = FILTER_TYPES.find(t => t.id === f.typeId);
      if (!ft) return;
      const v = f.values;

      switch (ft.type) {
        case "text":
          if (v.value) {
            if (ft.multi) {
              const items = v.value.split(",").map(s => s.trim()).filter(Boolean);
              if (items.length === 1) query[ft.field] = items[0];
              else if (items.length > 1) query[ft.field] = { $in: items };
            } else {
              query[ft.field] = v.value;
            }
          }
          break;
        case "text_ne":
          if (v.value) query[ft.field] = { $ne: v.value };
          break;
        case "regex":
          if (v.value) query[ft.field] = { $regex: v.value, $options: "i" };
          break;
        case "select":
          if (v.value) {
            if (ft.field === "category") query[ft.field] = Number(v.value);
            else if (v.value === "ne_true") query[ft.field] = { $ne: true };
            else if (v.value === "true") query[ft.field] = true;
            else if (v.value === "false") query[ft.field] = false;
          }
          break;
        case "exists":
          query[ft.field] = { $exists: true, $ne: null };
          break;
        case "component": {
          const elem = {};
          if (v.lib) elem.lib = v.lib;
          if (v.cid) elem.cid = v.cid;
          if (v.ver) elem.ver = v.ver;
          if (Object.keys(elem).length) andClauses.push({ co: { $elemMatch: elem } });
          break;
        }
        case "component_edeps": {
          const elem = {};
          if (v.lib) elem.lib = v.lib;
          if (v.cid) elem.cid = v.cid;
          if (v.ver) elem.ver = v.ver;
          if (v.edeps) elem.edeps = v.edeps;
          if (Object.keys(elem).length) andClauses.push({ co: { $elemMatch: elem } });
          break;
        }
        case "component_init": {
          const elem = {};
          if (v.cid) elem.cid = v.cid;
          if (v.ver) elem.ver = v.ver;
          if (v.initKey && v.initValue) elem[`init.${v.initKey}`] = v.initValue;
          if (Object.keys(elem).length) andClauses.push({ co: { $elemMatch: elem } });
          break;
        }
        case "json":
          if (v.value) {
            try {
              const parsed = JSON.parse(v.value);
              Object.assign(query, parsed);
            } catch {}
          }
          break;
      }
    });

    // Merge andClauses
    if (andClauses.length === 1 && !query.co) {
      query.co = andClauses[0].co;
    } else if (andClauses.length > 0) {
      query.$and = [...(query.$and || []), ...andClauses];
    }

    return query;
  }, [filters]);

  const generatedQuery = useMemo(() => buildQuery(), [buildQuery]);

  // Build projection
  const projObj = useMemo(() => {
    if (!projection.trim()) return undefined;
    const p = {};
    projection.split(",").map(s => s.trim()).filter(Boolean).forEach(k => { p[k] = 1; });
    return Object.keys(p).length ? p : undefined;
  }, [projection]);

  const sortObj = useMemo(() => {
    if (!sortField.trim()) return undefined;
    return { [sortField]: Number(sortDir) || -1 };
  }, [sortField, sortDir]);

  async function handleExecute() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const ops = [{
        type: "find",
        filter: generatedQuery,
        options: { limit: limitVal },
      }];
      // Add projection and sort via the find options
      if (projObj) ops[0].options.projection = projObj;
      if (sortObj) ops[0].options.sort = sortObj;

      const data = await executePredefined({
        ...connection,
        operations: ops,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  
  function exportJson() {
    if (!result?.results?.[0]?.data) return;
    const blob = new Blob([JSON.stringify(result.results[0].data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "query_results.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Filter builder */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
            <Hammer className="w-4 h-4 text-indigo-600" /> Build Find Query
          </h3>
          <select
            onChange={e => { if (e.target.value) { addFilter(e.target.value); e.target.value = ""; } }}
            defaultValue=""
            className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none bg-white"
          >
            <option value="" disabled>+ Add Filter...</option>
            {FILTER_TYPES.map(ft => (
              <option key={ft.id} value={ft.id}>{ft.label}</option>
            ))}
          </select>
        </div>

        {filters.length === 0 && (
          <p className="text-xs text-gray-400 text-center py-4">No filters added yet. Use the dropdown above to add filters step-by-step.</p>
        )}

        <div className="space-y-3">
          {filters.map((f, idx) => {
            const ft = FILTER_TYPES.find(t => t.id === f.typeId);
            if (!ft) return null;
            return (
              <div key={idx} className="flex items-start gap-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                <div className="flex-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">{ft.label}</label>
                  {ft.type === "text" || ft.type === "text_ne" || ft.type === "regex" ? (
                    <input
                      type="text"
                      value={f.values.value || ""}
                      onChange={e => setFilterValue(idx, "value", e.target.value)}
                      placeholder={ft.placeholder}
                      className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none"
                    />
                  ) : ft.type === "select" ? (
                    <select
                      value={f.values.value || ""}
                      onChange={e => setFilterValue(idx, "value", e.target.value)}
                      className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none bg-white"
                    >
                      <option value="">Select...</option>
                      {ft.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : ft.type === "exists" ? (
                    <span className="text-xs text-gray-500 italic">Checks field exists and is not null</span>
                  ) : ft.type === "component" || ft.type === "component_edeps" || ft.type === "component_init" ? (
                    <div className="flex gap-2 flex-wrap">
                      {ft.fields.map(field => (
                        <input
                          key={field.key}
                          type="text"
                          value={f.values[field.key] || ""}
                          onChange={e => setFilterValue(idx, field.key, e.target.value)}
                          placeholder={field.placeholder}
                          className="flex-1 min-w-[100px] px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none"
                          title={field.label}
                        />
                      ))}
                    </div>
                  ) : ft.type === "json" ? (
                    <textarea
                      value={f.values.value || ""}
                      onChange={e => setFilterValue(idx, "value", e.target.value)}
                      placeholder={ft.placeholder}
                      rows={3}
                      className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none"
                    />
                  ) : null}
                  {ft.multi && <span className="text-[9px] text-gray-400 mt-0.5 block">Comma-separated for multiple values</span>}
                </div>
                <button onClick={() => removeFilter(idx)} className="p-1 text-gray-300 hover:text-red-500 transition-colors mt-4">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Options row */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
        <div className="flex gap-3 flex-wrap items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Projection (fields)</label>
            <input
              type="text"
              value={projection}
              onChange={e => setProjection(e.target.value)}
              placeholder="template_id,name,purpose"
              className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none"
            />
            <span className="text-[9px] text-gray-400">Comma-separated field names. Leave empty for all fields.</span>
          </div>
          <div className="w-36">
            <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Sort field</label>
            <input
              type="text"
              value={sortField}
              onChange={e => setSortField(e.target.value)}
              className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div className="w-20">
            <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Direction</label>
            <select
              value={sortDir}
              onChange={e => setSortDir(e.target.value)}
              className="w-full px-2 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none bg-white"
            >
              <option value="-1">Desc</option>
              <option value="1">Asc</option>
            </select>
          </div>
          <div className="w-20">
            <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Limit</label>
            <select
              value={limitVal}
              onChange={e => setLimitVal(Number(e.target.value))}
              className="w-full px-2 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none bg-white"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={500}>500</option>
            </select>
          </div>
        </div>
      </div>

      {/* Generated query preview + actions */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
          <span className="text-xs font-bold text-gray-600">Generated Query</span>
          <div className="flex gap-2">
            <button onClick={handleCopyQuery} className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800">
              {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              {copied ? "Copied" : "Copy Shell"}
            </button>
          </div>
        </div>
        <pre className="px-4 py-3 bg-gray-900 text-emerald-300 text-[11px] overflow-auto max-h-[200px] whitespace-pre-wrap">
{`db.${connection.collection || "knd_templates"}.find(
${JSON.stringify(generatedQuery, null, 2)}${projObj ? ",\n" + JSON.stringify(projObj, null, 2) : ""}
)${sortObj ? ".sort(" + JSON.stringify(sortObj) + ")" : ""}.limit(${limitVal})`}
        </pre>
      </div>

      {/* Execute */}
      <div className="flex gap-3">
        <button
          onClick={handleExecute}
          disabled={loading}
          className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          <Play className="w-4 h-4" /> Execute Query
        </button>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Executing query..." />}

      {/* Results */}
      {result?.results?.[0] && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span className="text-sm font-semibold text-gray-800">
                {result.results[0].count ?? 0} document{(result.results[0].count ?? 0) !== 1 ? "s" : ""} found
              </span>
            </div>
            {result.results[0].data && (
              <button onClick={exportJson} className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                <Download className="w-3 h-3" /> Export JSON
              </button>
            )}
          </div>
          {result.results[0].data && (
            <div className="overflow-auto max-h-[500px]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-gray-100">
                    <th className="px-3 py-2 text-left text-[10px] font-bold text-gray-500 uppercase w-8">#</th>
                    {result.results[0].data.length > 0 && Object.keys(result.results[0].data[0]).map(col => (
                      <th key={col} className="px-3 py-2 text-left text-[10px] font-bold text-gray-500 uppercase whitespace-nowrap">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {result.results[0].data.map((doc, i) => (
                    <tr key={i} className="hover:bg-blue-50/50">
                      <td className="px-3 py-1.5 text-gray-300">{i + 1}</td>
                      {Object.values(doc).map((val, j) => (
                        <td key={j} className="px-3 py-1.5 max-w-[200px] truncate font-mono" title={typeof val === "object" ? JSON.stringify(val) : String(val ?? "")}>
                          {val === null || val === undefined
                            ? <span className="text-gray-300 italic">null</span>
                            : typeof val === "object"
                            ? <span className="text-gray-500">{JSON.stringify(val).slice(0, 80)}</span>
                            : typeof val === "boolean"
                            ? <span className="text-purple-600">{String(val)}</span>
                            : typeof val === "number"
                            ? <span className="text-amber-600">{val}</span>
                            : String(val)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function PredefinedQueries() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [activeTab, setActiveTab] = useState("predefined"); // "predefined" | "builder"

  const grouped = useMemo(() => groupByCategory(PREDEFINED_QUERIES), []);
  const categories = Object.keys(grouped);

  const filtered = useMemo(() => {
    let list = PREDEFINED_QUERIES;
    if (activeCategory !== "all") {
      list = list.filter(q => q.category === activeCategory);
    }
    if (search.trim()) {
      const s = search.toLowerCase();
      list = list.filter(q =>
        q.name.toLowerCase().includes(s) ||
        q.description.toLowerCase().includes(s) ||
        q.type.toLowerCase().includes(s) ||
        q.category.toLowerCase().includes(s)
      );
    }
    return list;
  }, [search, activeCategory]);

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Bookmark className="w-6 h-6 text-indigo-600" /> Predefined Queries
        </h2>
        <p className="text-gray-500 mt-1">
          Common MongoDB operations with editable parameters — preview before you execute
        </p>
      </div>

      {/* Tab toggle */}
      <div className="flex border-b border-gray-200 mb-6">
        <button
          onClick={() => setActiveTab("predefined")}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "predefined" ? "border-indigo-600 text-indigo-700" : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <Bookmark className="w-4 h-4" /> Predefined Queries ({PREDEFINED_QUERIES.length})
        </button>
        <button
          onClick={() => setActiveTab("builder")}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "builder" ? "border-indigo-600 text-indigo-700" : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <Hammer className="w-4 h-4" /> Find Query Builder
        </button>
      </div>

      {activeTab === "builder" && <FindQueryBuilder />}

      {activeTab === "predefined" && (
        <>
          <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 mb-6">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <p className="text-xs">
              <strong>Tip:</strong> Always use <strong>Preview Query</strong> to inspect the generated operation before executing.
              Write operations are run directly against your database.
            </p>
          </div>

          {/* Search + filter */}
          <div className="flex gap-3 mb-6">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search queries..."
                className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </div>
          </div>

          {/* Category pills */}
          <div className="flex flex-wrap gap-2 mb-6">
            <button
              onClick={() => setActiveCategory("all")}
              className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
                activeCategory === "all"
                  ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                  : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              All ({PREDEFINED_QUERIES.length})
            </button>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
                  activeCategory === cat
                    ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {cat} ({grouped[cat].length})
              </button>
            ))}
          </div>

          {/* Query cards */}
          <div className="space-y-3">
            {filtered.length === 0 && (
              <div className="text-center py-12 text-gray-400 text-sm">
                No queries match your search.
              </div>
            )}
            {filtered.map(q => (
              <QueryCard key={q.id} query={q} />
            ))}
          </div>
        </>)
      }
    </div>
  );
}
