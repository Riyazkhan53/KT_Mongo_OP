import React, { useEffect, useMemo, useState } from "react";
import { Database, FileJson, Search, Trash2, Copy, Check, Layers, Cloud, Plus, Upload, X, ListFilter } from "lucide-react";
import { useConnection } from "../App";
import { copyToClipboard } from "../utils/clipboard";
import { markDuplicatesDeleted, parseMatchFieldSets, DEFAULT_MATCH_FIELDS } from "../utils/dedupRecords";
import {
  fetchWholeKndByKeyspace,
  fetchComponentKndByKeyspace,
  fetchWholeChartByAdmit,
  fetchComponentChartByAdmit,
  fetchKndByInstance,
  fetchKndComponentByInstance,
  updateKndComponent,
  createKndTemplate,
} from "../api";

const MAIN_TABS = [
  { id: "knd", label: "Fetch KND" },
  { id: "chart", label: "Fetch Chart" },
  { id: "update", label: "Update KND" },
];

const KND_SUB_TABS = [
  { id: "whole", label: "Whole KND" },
  { id: "component", label: "Component KND" },
  { id: "instance", label: "Fetch by Instance" },
  { id: "component-instance", label: "Component by Instance" },
  { id: "create-template", label: "Create Template" },
];

const CHART_SUB_TABS = [
  { id: "whole", label: "Whole Chart" },
  { id: "component", label: "Component Chart" },
];

const PREVIEW_CHAR_LIMIT = 300000;

function ResultPanel({ title, result, error, onClear, loading }) {
  const [copied, setCopied] = useState(false);
  const [dedupOn, setDedupOn] = useState(false);
  const [dedupKeep, setDedupKeep] = useState("newest");
  const [dedupFields, setDedupFields] = useState(DEFAULT_MATCH_FIELDS);
  const [showFull, setShowFull] = useState(false);

  useEffect(() => setShowFull(false), [result]);

  const dedup = useMemo(() => {
    if (!dedupOn || !result) return null;
    return markDuplicatesDeleted(result, {
      matchFields: dedupFields,
      keep: dedupKeep,
      tsBump: 1500,
    });
  }, [dedupOn, result, dedupFields, dedupKeep]);

  const display = dedup ? dedup.data : result;

  const displayText = useMemo(
    () => (display ? JSON.stringify(display, null, 2) : ""),
    [display]
  );
  const isTruncated = !showFull && displayText.length > PREVIEW_CHAR_LIMIT;
  const previewText = isTruncated ? displayText.slice(0, PREVIEW_CHAR_LIMIT) : displayText;

  function handleCopy() {
    if (!display) return;
    copyToClipboard(JSON.stringify(display, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 mt-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
          <FileJson className="w-4 h-4 text-emerald-600" /> {title}
        </h3>
        <div className="flex items-center gap-2">
          {result && (
            <button
              onClick={() => setDedupOn((v) => !v)}
              title="Find duplicate records (diagnosis, meds, allergies, careplans) and mark them isDeleted with ts + 1500 before copying"
              className={`flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                dedupOn
                  ? "bg-amber-100 text-amber-800 border-amber-300"
                  : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" /> Dedup
            </button>
          )}
          {result && (
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy JSON"}
            </button>
          )}
          <button
            onClick={onClear}
            className="flex items-center gap-1 px-3 py-1.5 text-xs bg-red-50 text-red-700 rounded-lg border border-red-200 hover:bg-red-100 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>

      {dedupOn && result && (
        <div className="mb-4 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <span className="font-semibold text-amber-800">Dedup active</span>
            <label className="flex items-center gap-1.5 text-gray-700">
              keep
              <select
                value={dedupKeep}
                onChange={(e) => setDedupKeep(e.target.value)}
                className="px-2 py-1 border border-gray-300 rounded bg-white text-xs focus:ring-1 focus:ring-amber-500 outline-none"
              >
                <option value="newest">newest (latest ts)</option>
                <option value="oldest">oldest (first ts)</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-gray-700">
              match fields
              <input
                type="text"
                value={dedupFields}
                onChange={(e) => setDedupFields(e.target.value)}
                placeholder="code,description | name"
                className="w-52 px-2 py-1 border border-gray-300 rounded font-mono bg-white text-xs focus:ring-1 focus:ring-amber-500 outline-none"
              />
            </label>
            <span className={dedup && dedup.report.marked ? "text-amber-800 font-medium" : "text-gray-500"}>
              {dedup
                ? dedup.report.marked
                  ? `${dedup.report.marked} record(s) marked isDeleted, ts +1500`
                  : "No duplicates found"
                : ""}
            </span>
          </div>
          {dedup && dedup.report.arrays.length > 0 && (
            <details className="text-xs text-gray-600">
              <summary className="cursor-pointer text-amber-700 hover:underline">duplicate groups</summary>
              <ul className="mt-1 space-y-1 font-mono">
                {dedup.report.arrays.map((a) =>
                  a.groups.map((g, gi) => (
                    <li key={`${a.path}:${gi}`}>
                      {a.path} · match [{a.matchFields.join("+")}] · kept {g.keptId} · deleted {g.deletedIds.join(", ")}
                    </li>
                  ))
                )}
              </ul>
            </details>
          )}
        </div>
      )}

      {loading && (
        <div className="text-sm text-gray-500 flex items-center gap-2 py-4">
          <Search className="w-4 h-4 animate-spin" /> Loading...
        </div>
      )}

      {error && !loading && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm p-3 whitespace-pre-wrap">
          {error}
        </div>
      )}

      {!loading && !error && result && (
        <>
          {isTruncated && (
            <div className="mb-2 flex items-center justify-between gap-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              <span>
                Preview truncated — showing {PREVIEW_CHAR_LIMIT.toLocaleString()} of{" "}
                {displayText.length.toLocaleString()} characters to keep the page responsive. "Copy JSON" copies the full payload.
              </span>
              <button
                onClick={() => setShowFull(true)}
                className="shrink-0 px-2 py-1 bg-white border border-amber-300 rounded hover:bg-amber-100 font-medium"
              >
                Show all
              </button>
            </div>
          )}
          <pre className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-xs font-mono text-gray-700 overflow-auto max-h-[32rem]">
            {previewText}
          </pre>
        </>
      )}

      {!loading && !error && !result && (
        <p className="text-sm text-gray-500 py-4">Enter inputs and fetch to see results here.</p>
      )}
    </div>
  );
}

function FetchWholeKnd() {
  const { connection } = useConnection();
  const [keyspaceId, setKeyspaceId] = useState("");
  const [orgId, setOrgId] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleFetch(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!keyspaceId.trim()) return setError("keyspace_id is required.");
    if (!orgId.trim()) return setError("org_id is required.");

    setLoading(true);
    try {
      const data = await fetchWholeKndByKeyspace({
        uri: connection.uri,
        keyspaceId: keyspaceId.trim(),
        orgId: orgId.trim(),
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Failed to fetch whole KND.");
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setKeyspaceId("");
    setOrgId("");
    setResult(null);
    setError("");
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-600" /> Whole KND by keyspace_id + org_id
        </h3>
        <form onSubmit={handleFetch} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">keyspace_id</label>
            <input
              type="text"
              value={keyspaceId}
              onChange={(e) => setKeyspaceId(e.target.value)}
              placeholder="01KNNWDBZCY4XWNQCQJRED3BBC"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">org_id (last digits)</label>
            <input
              type="text"
              value={orgId}
              onChange={(e) => setOrgId(e.target.value)}
              placeholder="1106014"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <Search className="w-4 h-4" /> Fetch
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Trash2 className="w-4 h-4" /> Clear
            </button>
          </div>
        </form>
      </div>
      <ResultPanel title="KND Document(s)" result={result} error={error} onClear={() => { setResult(null); setError(""); }} loading={loading} />
    </div>
  );
}

function FetchComponentKnd() {
  const { connection } = useConnection();
  const [keyspaceId, setKeyspaceId] = useState("");
  const [orgId, setOrgId] = useState("");
  const [componentName, setComponentName] = useState("");
  const [componentLib, setComponentLib] = useState("clskldcmn");
  const [componentVer, setComponentVer] = useState("1_0");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleFetch(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!keyspaceId.trim()) return setError("keyspace_id is required.");
    if (!orgId.trim()) return setError("org_id is required.");
    if (!componentName.trim()) return setError("Component Name is required.");

    setLoading(true);
    try {
      const data = await fetchComponentKndByKeyspace({
        uri: connection.uri,
        keyspaceId: keyspaceId.trim(),
        orgId: orgId.trim(),
        componentName: componentName.trim(),
        componentLib: componentLib.trim() || "clskldcmn",
        componentVer: componentVer.trim() || "1_0",
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Failed to fetch component KND.");
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setKeyspaceId("");
    setOrgId("");
    setComponentName("");
    setComponentLib("clskldcmn");
    setComponentVer("1_0");
    setResult(null);
    setError("");
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-600" /> Component KND by component version + keyspace_id + org_id
        </h3>
        <form onSubmit={handleFetch} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Component Name</label>
              <input
                type="text"
                value={componentName}
                onChange={(e) => setComponentName(e.target.value)}
                placeholder="e.g. VitalSigns"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Library (lib)</label>
              <input
                type="text"
                value={componentLib}
                onChange={(e) => setComponentLib(e.target.value)}
                placeholder="clskldcmn"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Version (ver)</label>
              <input
                type="text"
                value={componentVer}
                onChange={(e) => setComponentVer(e.target.value)}
                placeholder="1_0"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">keyspace_id</label>
              <input
                type="text"
                value={keyspaceId}
                onChange={(e) => setKeyspaceId(e.target.value)}
                placeholder="01KNNWDBZCY4XWNQCQJRED3BBC"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">org_id (last digits)</label>
              <input
                type="text"
                value={orgId}
                onChange={(e) => setOrgId(e.target.value)}
                placeholder="1106014"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
              >
                <Search className="w-4 h-4" /> Fetch
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <Trash2 className="w-4 h-4" /> Clear
              </button>
            </div>
          </div>
        </form>
      </div>
      <ResultPanel title="Component Data" result={result} error={error} onClear={() => { setResult(null); setError(""); }} loading={loading} />
    </div>
  );
}

function FetchKndByInstance() {
  const { connection } = useConnection();
  const [baseUrl, setBaseUrl] = useState("https://mjhs.kantimehealth.net");
  const [admitIds, setAdmitIds] = useState("");
  const [authToken, setAuthToken] = useState("");
  const [cookie, setCookie] = useState("");
  const [orgId, setOrgId] = useState("");
  const [fetchKndDocs, setFetchKndDocs] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleFetch(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!admitIds.trim()) return setError("At least one admit_id is required.");
    if (!authToken.trim()) return setError("Authorization token is required.");
    if (fetchKndDocs && !orgId.trim()) return setError("org_id is required when fetching KND documents.");

    setLoading(true);
    try {
      const data = await fetchKndByInstance({
        uri: connection.uri,
        baseUrl: baseUrl.trim(),
        admitIds: admitIds.trim(),
        authToken: authToken.trim(),
        cookie: cookie.trim(),
        orgId: orgId.trim(),
        fetchKndDocs,
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Failed to fetch KND by instance.");
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setBaseUrl("https://mjhs.kantimehealth.net");
    setAdmitIds("");
    setAuthToken("");
    setCookie("");
    setOrgId("");
    setFetchKndDocs(false);
    setResult(null);
    setError("");
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Cloud className="w-4 h-4 text-sky-600" /> Fetch KND by Instance (sync API)
        </h3>
        <form onSubmit={handleFetch} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Instance Base URL</label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://mjhs.kantimehealth.net"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">org_id (last digits) {fetchKndDocs && <span className="text-red-500">*</span>}</label>
              <input
                type="text"
                value={orgId}
                onChange={(e) => setOrgId(e.target.value)}
                placeholder="1106014"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">admit_id(s) <span className="text-gray-400 font-normal">(comma or newline separated)</span></label>
            <textarea
              value={admitIds}
              onChange={(e) => setAdmitIds(e.target.value)}
              placeholder="1600, 1601, 1602"
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Authorization Bearer Token</label>
            <textarea
              value={authToken}
              onChange={(e) => setAuthToken(e.target.value)}
              placeholder="eyJhbGciOiJSUzI1NiIs..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Cookie</label>
            <input
              type="text"
              value={cookie}
              onChange={(e) => setCookie(e.target.value)}
              placeholder="kt_session_id=..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              id="fetchKndDocs"
              type="checkbox"
              checked={fetchKndDocs}
              onChange={(e) => setFetchKndDocs(e.target.checked)}
              className="w-4 h-4 text-sky-600 border-gray-300 rounded focus:ring-sky-500"
            />
            <label htmlFor="fetchKndDocs" className="text-sm text-gray-700">
              Also fetch matching KND documents from MongoDB using extracted keyspace_ids + org_id
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 disabled:opacity-50 transition-colors"
            >
              <Search className="w-4 h-4" /> Fetch
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Trash2 className="w-4 h-4" /> Clear
            </button>
          </div>
        </form>
      </div>
      <ResultPanel title="Instance KND Result" result={result} error={error} onClear={() => { setResult(null); setError(""); }} loading={loading} />
    </div>
  );
}

function FetchComponentKndByInstance() {
  const [baseUrl, setBaseUrl] = useState("https://mjhs.kantimehealth.net");
  const [keyspaceIds, setKeyspaceIds] = useState("");
  const [componentKey, setComponentKey] = useState("clcmn_Timesheet");
  const [authToken, setAuthToken] = useState("");
  const [cookie, setCookie] = useState("");
  const [exactMatch, setExactMatch] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleFetch(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!keyspaceIds.trim()) return setError("At least one keyspace_id is required.");
    if (!authToken.trim()) return setError("Authorization token is required.");
    if (!componentKey.trim()) return setError("Component key is required.");

    setLoading(true);
    try {
      const data = await fetchKndComponentByInstance({
        baseUrl: baseUrl.trim(),
        keyspaceIds: keyspaceIds.trim(),
        componentKey: componentKey.trim(),
        authToken: authToken.trim(),
        cookie: cookie.trim(),
        exactMatch,
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Failed to fetch component by instance.");
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setBaseUrl("https://mjhs.kantimehealth.net");
    setKeyspaceIds("");
    setComponentKey("clcmn_Timesheet");
    setAuthToken("");
    setCookie("");
    setExactMatch(false);
    setResult(null);
    setError("");
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Cloud className="w-4 h-4 text-indigo-600" /> Fetch Component from KND by Instance
        </h3>
        <form onSubmit={handleFetch} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Instance Base URL</label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://mjhs.kantimehealth.net"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Component Key</label>
              <input
                type="text"
                value={componentKey}
                onChange={(e) => setComponentKey(e.target.value)}
                placeholder="e.g. clcmn_Timesheet"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              keyspace_id(s) <span className="text-gray-400 font-normal">(comma/newline separated, or JSON array with objects)</span>
            </label>
            <textarea
              value={keyspaceIds}
              onChange={(e) => setKeyspaceIds(e.target.value)}
              placeholder={"01KNNWDBZCY4XWNQCQJRED3BBC, 01KNN...\nOR\n[{\"keyspace_id\":\"...\",\"selectedFacility\":\"...\"}]"}
              rows={5}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Authorization Bearer Token</label>
            <textarea
              value={authToken}
              onChange={(e) => setAuthToken(e.target.value)}
              placeholder="eyJhbGciOiJSUzI1NiIs..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Cookie</label>
            <input
              type="text"
              value={cookie}
              onChange={(e) => setCookie(e.target.value)}
              placeholder="kt_session_id=..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              id="exactMatch"
              type="checkbox"
              checked={exactMatch}
              onChange={(e) => setExactMatch(e.target.checked)}
              className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
            />
            <label htmlFor="exactMatch" className="text-sm text-gray-700">
              Exact match on component key (default: contains)
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              <Search className="w-4 h-4" /> Fetch
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Trash2 className="w-4 h-4" /> Clear
            </button>
          </div>
        </form>
      </div>
      <ResultPanel title="Component by Instance Result" result={result} error={error} onClear={() => { setResult(null); setError(""); }} loading={loading} />
    </div>
  );
}

function UpdateKndComponent() {
  const [baseUrl, setBaseUrl] = useState("https://smhsc.kantimehealth.net");
  const [authToken, setAuthToken] = useState("");
  const [cookie, setCookie] = useState("");
  const [componentKey, setComponentKey] = useState("clcmn_Timesheet_1_0");
  const [method, setMethod] = useState("PUT");
  const [incrementTs, setIncrementTs] = useState(true);
  const [dedup, setDedup] = useState(false);
  const [dedupKeep, setDedupKeep] = useState("newest");
  const [dedupFields, setDedupFields] = useState(DEFAULT_MATCH_FIELDS);
  const [mode, setMode] = useState("single");
  const [singleKeyspace, setSingleKeyspace] = useState("");
  const [singleD, setSingleD] = useState("{}");
  const [entries, setEntries] = useState([{ keyspace_id: "", d: "{}" }]);
  const [uploadText, setUploadText] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function parseD(text) {
    try {
      return JSON.parse(text || "{}");
    } catch (err) {
      throw new Error(`Invalid JSON in d section: ${err.message}`);
    }
  }

  async function handleFetch(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!baseUrl.trim()) return setError("Instance base URL is required.");
    if (!authToken.trim()) return setError("Authorization token is required.");
    if (!componentKey.trim()) return setError("componentKey is required.");

    let payloadEntries = [];
    try {
      if (mode === "single") {
        if (!singleKeyspace.trim()) return setError("keyspace_id is required.");
        payloadEntries = [{ keyspace_id: singleKeyspace.trim(), d: parseD(singleD) }];
      } else if (mode === "multiple") {
        payloadEntries = entries
          .filter((en) => en.keyspace_id.trim())
          .map((en) => ({ keyspace_id: en.keyspace_id.trim(), d: parseD(en.d) }));
        if (!payloadEntries.length) return setError("At least one keyspace_id is required.");
      } else if (mode === "upload") {
        let parsed = JSON.parse(uploadText || "[]");
        if (!Array.isArray(parsed)) parsed = [parsed];
        payloadEntries = parsed
          .filter((item) => item && String(item.keyspace_id || "").trim())
          .map((item) => ({
            keyspace_id: String(item.keyspace_id).trim(),
            d: item.d && typeof item.d === "object" && !Array.isArray(item.d) ? item.d : parseD(item.d),
          }));
        if (!payloadEntries.length) return setError("Upload JSON must contain at least one item with keyspace_id and d.");
      }
    } catch (err) {
      return setError(err.message);
    }

    setLoading(true);
    try {
      const data = await updateKndComponent({
        baseUrl: baseUrl.trim(),
        authToken: authToken.trim(),
        cookie: cookie.trim(),
        componentKey: componentKey.trim(),
        entries: payloadEntries,
        method,
        incrementTs,
        dedup,
        dedupMatchFields: dedupFields,
        dedupKeep,
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Failed to update KND component.");
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setBaseUrl("https://smhsc.kantimehealth.net");
    setAuthToken("");
    setCookie("");
    setComponentKey("clcmn_Timesheet_1_0");
    setMethod("PUT");
    setIncrementTs(true);
    setDedup(false);
    setDedupKeep("newest");
    setDedupFields(DEFAULT_MATCH_FIELDS);
    setMode("single");
    setSingleKeyspace("");
    setSingleD("{}");
    setEntries([{ keyspace_id: "", d: "{}" }]);
    setUploadText("");
    setResult(null);
    setError("");
  }

  function addEntry() {
    setEntries([...entries, { keyspace_id: "", d: "{}" }]);
  }

  function removeEntry(index) {
    setEntries(entries.filter((_, i) => i !== index));
  }

  function updateEntry(index, field, value) {
    const next = [...entries];
    next[index][field] = value;
    setEntries(next);
  }

  function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setUploadText(event.target.result);
    };
    reader.readAsText(file);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Database className="w-4 h-4 text-pink-600" /> Update KND Component
        </h3>
        <form onSubmit={handleFetch} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Instance Base URL</label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://smhsc.kantimehealth.net"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Component Key</label>
              <input
                type="text"
                value={componentKey}
                onChange={(e) => setComponentKey(e.target.value)}
                placeholder="clcmn_Timesheet_1_0"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Authorization Bearer Token</label>
            <textarea
              value={authToken}
              onChange={(e) => setAuthToken(e.target.value)}
              placeholder="eyJhbGciOiJSUzI1NiIs..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Cookie</label>
              <input
                type="text"
                value={cookie}
                onChange={(e) => setCookie(e.target.value)}
                placeholder="kt_session_id=..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">HTTP Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500 outline-none bg-white"
              >
                <option value="PUT">PUT</option>
                <option value="POST">POST</option>
                <option value="PATCH">PATCH</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="incrementTs"
              type="checkbox"
              checked={incrementTs}
              onChange={(e) => setIncrementTs(e.target.checked)}
              className="w-4 h-4 text-pink-600 border-gray-300 rounded focus:ring-pink-500"
            />
            <label htmlFor="incrementTs" className="text-sm text-gray-700">
              Increment <code className="bg-gray-100 px-1 rounded text-xs">ts</code> by 1500 before sending
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2">
              <input
                id="dedup"
                type="checkbox"
                checked={dedup}
                onChange={(e) => setDedup(e.target.checked)}
                className="w-4 h-4 text-pink-600 border-gray-300 rounded focus:ring-pink-500"
              />
              <label htmlFor="dedup" className="text-sm text-gray-700">
                Find duplicates in <code className="bg-gray-100 px-1 rounded text-xs">d</code> and mark them{" "}
                <code className="bg-gray-100 px-1 rounded text-xs">isDeleted</code> + ts+1500 before sending
              </label>
            </div>
            {dedup && (
              <>
                <label className="flex items-center gap-1.5 text-xs text-gray-700">
                  keep
                  <select
                    value={dedupKeep}
                    onChange={(e) => setDedupKeep(e.target.value)}
                    className="px-2 py-1 border border-gray-300 rounded bg-white text-xs focus:ring-1 focus:ring-pink-500 outline-none"
                  >
                    <option value="newest">newest (latest ts)</option>
                    <option value="oldest">oldest (first ts)</option>
                  </select>
                </label>
                <label className="flex items-center gap-1.5 text-xs text-gray-700">
                  match fields
                  <input
                    type="text"
                    value={dedupFields}
                    onChange={(e) => setDedupFields(e.target.value)}
                    placeholder="code,description | name"
                    className="w-52 px-2 py-1 border border-gray-300 rounded font-mono bg-white text-xs focus:ring-1 focus:ring-pink-500 outline-none"
                  />
                </label>
              </>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-2">Mode</label>
            <div className="flex flex-wrap gap-2">
              {[
                { id: "single", label: "Single KND" },
                { id: "multiple", label: "Multiple KNDs" },
                { id: "upload", label: "Upload JSON" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    mode === m.id
                      ? "bg-pink-50 border-pink-300 text-pink-700"
                      : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {mode === "single" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">keyspace_id</label>
                <input
                  type="text"
                  value={singleKeyspace}
                  onChange={(e) => setSingleKeyspace(e.target.value)}
                  placeholder="01KNNWDBZCY4XWNQCQJRED3BBC"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">d (JSON object)</label>
                <textarea
                  value={singleD}
                  onChange={(e) => setSingleD(e.target.value)}
                  placeholder='{ "formData": {} }'
                  rows={6}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500 outline-none"
                />
              </div>
            </div>
          )}

          {mode === "multiple" && (
            <div className="space-y-3">
              {entries.map((en, idx) => (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-start border border-gray-100 rounded-lg p-3 bg-gray-50">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">keyspace_id</label>
                    <input
                      type="text"
                      value={en.keyspace_id}
                      onChange={(e) => updateEntry(idx, "keyspace_id", e.target.value)}
                      placeholder="01KNNWDBZCY4XWNQCQJRED3BBC"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">d (JSON)</label>
                    <textarea
                      value={en.d}
                      onChange={(e) => updateEntry(idx, "d", e.target.value)}
                      placeholder='{ "formData": {} }'
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500 outline-none"
                    />
                  </div>
                  <div className="pt-6">
                    <button
                      type="button"
                      onClick={() => removeEntry(idx)}
                      className="p-2 text-red-600 bg-white border border-gray-200 rounded-lg hover:bg-red-50"
                      title="Remove"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={addEntry}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add keyspace_id
              </button>
            </div>
          )}

          {mode === "upload" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Upload JSON file or paste JSON below</label>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="block w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-pink-50 file:text-pink-700 hover:file:bg-pink-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">JSON array / object</label>
                <textarea
                  value={uploadText}
                  onChange={(e) => setUploadText(e.target.value)}
                  placeholder='[{ "keyspace_id": "...", "d": {} }]'
                  rows={8}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500 outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-pink-600 text-white rounded-lg hover:bg-pink-700 disabled:opacity-50 transition-colors"
            >
              <Search className="w-4 h-4" /> Update
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Trash2 className="w-4 h-4" /> Clear
            </button>
          </div>
        </form>
      </div>
      <ResultPanel title="Update Result" result={result} error={error} onClear={() => { setResult(null); setError(""); }} loading={loading} />
    </div>
  );
}

function CreateKndTemplate() {
  const [baseUrl, setBaseUrl] = useState("https://cd.working.kantimehealth.net");
  const [authToken, setAuthToken] = useState("");
  const [cookie, setCookie] = useState("");
  const [payloadText, setPayloadText] = useState(JSON.stringify({
    orgId: null,
    name: "COMPLIMENTARY THERAPY ASSESSMENT WITH CAREPLAN - RECERT",
    version: "1.0",
    docPurpose: "pal.therapyrecertassessment",
    docCategory: "0",
    docScope: "0",
    lob: ["homehealth.pc.ad", "homehealth.pc.ped"],
    viewHeight: null,
    viewWidth: null,
    instanceControlMode: 1,
    subCategory: 4,
    isTest: false,
    status: "Development",
    renderLayout: { menu: "1" },
  }, null, 2));
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!baseUrl.trim()) return setError("Instance base URL is required.");
    if (!authToken.trim()) return setError("Authorization token is required.");

    let payload;
    try {
      payload = JSON.parse(payloadText || "{}");
    } catch (err) {
      return setError(`Invalid payload JSON: ${err.message}`);
    }
    if (!payload.name || !String(payload.name).trim()) {
      return setError("payload.name is required.");
    }

    setLoading(true);
    try {
      const data = await createKndTemplate({
        baseUrl: baseUrl.trim(),
        authToken: authToken.trim(),
        cookie: cookie.trim(),
        payload,
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Failed to create KND template.");
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setBaseUrl("https://cd.working.kantimehealth.net");
    setAuthToken("");
    setCookie("");
    setPayloadText(JSON.stringify({
      orgId: null,
      name: "",
      version: "1.0",
      docPurpose: "",
      docCategory: "0",
      docScope: "0",
      lob: [],
      viewHeight: null,
      viewWidth: null,
      instanceControlMode: 1,
      subCategory: 4,
      isTest: false,
      status: "Development",
      renderLayout: { menu: "1" },
    }, null, 2));
    setResult(null);
    setError("");
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Plus className="w-4 h-4 text-emerald-600" /> Create KND Template
        </h3>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Instance Base URL</label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://cd.working.kantimehealth.net"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Cookie</label>
              <input
                type="text"
                value={cookie}
                onChange={(e) => setCookie(e.target.value)}
                placeholder="kt_session_id=..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Authorization Bearer Token</label>
            <textarea
              value={authToken}
              onChange={(e) => setAuthToken(e.target.value)}
              placeholder="eyJhbGciOiJSUzI1NiIs..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Template Payload (JSON)</label>
            <textarea
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              rows={14}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              <Plus className="w-4 h-4" /> Create
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Trash2 className="w-4 h-4" /> Clear
            </button>
          </div>
        </form>
      </div>
      <ResultPanel title="Create Template Result" result={result} error={error} onClear={() => { setResult(null); setError(""); }} loading={loading} />
    </div>
  );
}

function FetchWholeChart() {
  const { connection } = useConnection();
  const [admitId, setAdmitId] = useState("");
  const [orgId, setOrgId] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleFetch(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!admitId.trim()) return setError("admit_id is required.");
    if (!orgId.trim()) return setError("org_id is required.");

    setLoading(true);
    try {
      const data = await fetchWholeChartByAdmit({
        uri: connection.uri,
        admitId: admitId.trim(),
        orgId: orgId.trim(),
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Failed to fetch whole chart.");
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setAdmitId("");
    setOrgId("");
    setResult(null);
    setError("");
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Database className="w-4 h-4 text-purple-600" /> Whole Chart by admit_id + org_id
        </h3>
        <form onSubmit={handleFetch} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">admit_id</label>
            <input
              type="text"
              value={admitId}
              onChange={(e) => setAdmitId(e.target.value)}
              placeholder="1600"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">org_id (last digits)</label>
            <input
              type="text"
              value={orgId}
              onChange={(e) => setOrgId(e.target.value)}
              placeholder="1106003"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors"
            >
              <Search className="w-4 h-4" /> Fetch
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Trash2 className="w-4 h-4" /> Clear
            </button>
          </div>
        </form>
      </div>
      <ResultPanel title="Chart Document(s)" result={result} error={error} onClear={() => { setResult(null); setError(""); }} loading={loading} />
    </div>
  );
}

function FetchComponentChart() {
  const { connection } = useConnection();
  const [admitId, setAdmitId] = useState("");
  const [orgId, setOrgId] = useState("");
  const [sectionKey, setSectionKey] = useState("profile");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleFetch(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!admitId.trim()) return setError("admit_id is required.");
    if (!orgId.trim()) return setError("org_id is required.");
    if (!sectionKey.trim()) return setError("Section / component key is required.");

    setLoading(true);
    try {
      const data = await fetchComponentChartByAdmit({
        uri: connection.uri,
        admitId: admitId.trim(),
        orgId: orgId.trim(),
        sectionKey: sectionKey.trim(),
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Failed to fetch component chart.");
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setAdmitId("");
    setOrgId("");
    setSectionKey("profile");
    setResult(null);
    setError("");
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Layers className="w-4 h-4 text-orange-600" /> Component Chart by section key + admit_id + org_id
        </h3>
        <form onSubmit={handleFetch} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">admit_id</label>
            <input
              type="text"
              value={admitId}
              onChange={(e) => setAdmitId(e.target.value)}
              placeholder="1600"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">org_id (last digits)</label>
            <input
              type="text"
              value={orgId}
              onChange={(e) => setOrgId(e.target.value)}
              placeholder="1106003"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Section / Component Key</label>
            <input
              type="text"
              value={sectionKey}
              onChange={(e) => setSectionKey(e.target.value)}
              placeholder="profile, diagnosis, contacts, payers, careTeam"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
            />
          </div>
          <div className="flex gap-2 md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50 transition-colors"
            >
              <Search className="w-4 h-4" /> Fetch
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Trash2 className="w-4 h-4" /> Clear
            </button>
          </div>
        </form>
      </div>
      <ResultPanel title="Chart Section" result={result} error={error} onClear={() => { setResult(null); setError(""); }} loading={loading} />
    </div>
  );
}

export default function KndChartActions() {
  const [activeMainTab, setActiveMainTab] = useState("knd");
  const [activeKndTab, setActiveKndTab] = useState("whole");
  const [activeChartTab, setActiveChartTab] = useState("whole");

  const subTabs = activeMainTab === "knd" ? KND_SUB_TABS : activeMainTab === "chart" ? CHART_SUB_TABS : [];
  const activeSubTab = activeMainTab === "knd" ? activeKndTab : activeMainTab === "chart" ? activeChartTab : "";
  const setActiveSubTab = activeMainTab === "knd" ? setActiveKndTab : activeMainTab === "chart" ? setActiveChartTab : () => {};

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Layers className="w-6 h-6 text-emerald-600" /> KND & Chart Actions
        </h2>
        <p className="text-gray-500 mt-1">Fetch KND form data and chart data by keyspace or admit identifiers.</p>
      </div>

      <div className="flex flex-wrap border-b border-gray-200 mb-6">
        {MAIN_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveMainTab(tab.id);
              setActiveSubTab("whole");
            }}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeMainTab === tab.id
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTabs.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-6">
          {subTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-4 py-2 text-sm font-semibold rounded-lg border transition-colors ${
                activeSubTab === tab.id
                  ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                  : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {activeMainTab === "knd" && activeSubTab === "whole" && <FetchWholeKnd />}
      {activeMainTab === "knd" && activeSubTab === "component" && <FetchComponentKnd />}
      {activeMainTab === "knd" && activeSubTab === "instance" && <FetchKndByInstance />}
      {activeMainTab === "knd" && activeSubTab === "component-instance" && <FetchComponentKndByInstance />}
      {activeMainTab === "knd" && activeSubTab === "create-template" && <CreateKndTemplate />}
      {activeMainTab === "chart" && activeSubTab === "whole" && <FetchWholeChart />}
      {activeMainTab === "chart" && activeSubTab === "component" && <FetchComponentChart />}
      {activeMainTab === "update" && <UpdateKndComponent />}
    </div>
  );
}
