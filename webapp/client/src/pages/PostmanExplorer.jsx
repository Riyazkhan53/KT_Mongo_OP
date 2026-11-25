import React, { useEffect, useState } from "react";
import {
  Send,
  Plus,
  Trash2,
  Save,
  Folder,
  FolderOpen,
  FileText,
  MoreHorizontal,
  Check,
  X,
  Clock,
  Activity,
  Copy,
  CheckCircle,
  Globe,
  Layers,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import ErrorBanner from "../components/ErrorBanner";
import {
  executePostmanRequest,
  loadPostmanWorkspace,
  savePostmanWorkspace,
} from "../api";
import { copyToClipboard } from "../utils/clipboard";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
const BODY_MODES = ["json", "raw", "none"];

const DEFAULT_REQUEST = {
  id: "",
  name: "New Request",
  method: "GET",
  url: "",
  params: [{ key: "", value: "", enabled: true }],
  headers: [{ key: "Content-Type", value: "application/json", enabled: true }],
  bodyMode: "none",
  body: "",
};

function buildUrl(url, params) {
  try {
    const base = url.split("?")[0] || "";
    const active = params.filter((p) => p.enabled && p.key.trim());
    const qs = active.map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`).join("&");
    return qs ? `${base}?${qs}` : base;
  } catch {
    return url;
  }
}

function formatJson(body) {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

export default function PostmanExplorer() {
  const [workspace, setWorkspace] = useState({ collections: [] });
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [request, setRequest] = useState({ ...DEFAULT_REQUEST, id: uuidv4() });
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeTab, setActiveTab] = useState("params");
  const [responseTab, setResponseTab] = useState("body");
  const [expandedCollections, setExpandedCollections] = useState(new Set());
  const [renaming, setRenaming] = useState(null);
  const [copyOk, setCopyOk] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    loadWorkspace();
  }, []);

  async function loadWorkspace() {
    try {
      const data = await loadPostmanWorkspace();
      setWorkspace(data.workspace || { collections: [] });
      if (data.lastRequestId) {
        selectRequestById(data.lastRequestId);
      }
      setLoaded(true);
    } catch (err) {
      setLoaded(true);
    }
  }

  function selectRequestById(id) {
    for (const col of workspace.collections || []) {
      for (const req of col.requests || []) {
        if (req.id === id) {
          setRequest({
            ...DEFAULT_REQUEST,
            ...req,
            params: req.params?.length ? req.params : [{ key: "", value: "", enabled: true }],
            headers: req.headers?.length ? req.headers : [{ key: "Content-Type", value: "application/json", enabled: true }],
          });
          setSelectedRequestId(id);
          setResponse(null);
          return;
        }
      }
    }
  }

  async function persistWorkspace(nextWorkspace, lastRequestId) {
    try {
      await savePostmanWorkspace({ workspace: nextWorkspace, lastRequestId });
    } catch (err) {
      setError(err.message);
    }
  }

  function updateWorkspace(updater) {
    setWorkspace((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      persistWorkspace(next, selectedRequestId);
      return next;
    });
  }

  function updateRequest(patch) {
    setRequest((prev) => ({ ...prev, ...patch }));
  }

  function addCollection() {
    const name = window.prompt("Collection name?", "My Collection");
    if (!name?.trim()) return;
    const collection = { id: uuidv4(), name: name.trim(), requests: [] };
    updateWorkspace((prev) => ({ ...prev, collections: [...(prev.collections || []), collection] }));
    setExpandedCollections((prev) => new Set(prev).add(collection.id));
  }

  function addRequestTo(collectionId) {
    const req = { ...DEFAULT_REQUEST, id: uuidv4(), name: "New Request" };
    updateWorkspace((prev) => ({
      ...prev,
      collections: (prev.collections || []).map((c) =>
        c.id === collectionId ? { ...c, requests: [...(c.requests || []), req] } : c
      ),
    }));
    setRequest(req);
    setSelectedRequestId(req.id);
    setExpandedCollections((prev) => new Set(prev).add(collectionId));
    setResponse(null);
  }

  function saveCurrentRequest() {
    if (!selectedRequestId) {
      setError("Select or create a request first.");
      return;
    }
    updateWorkspace((prev) => ({
      ...prev,
      collections: (prev.collections || []).map((c) => ({
        ...c,
        requests: (c.requests || []).map((r) => (r.id === selectedRequestId ? { ...request } : r)),
      })),
    }));
    setSuccess("Request saved.");
    setTimeout(() => setSuccess(""), 1500);
  }

  function deleteRequest(collectionId, requestId) {
    if (!window.confirm("Delete this request?")) return;
    updateWorkspace((prev) => ({
      ...prev,
      collections: (prev.collections || []).map((c) =>
        c.id === collectionId ? { ...c, requests: (c.requests || []).filter((r) => r.id !== requestId) } : c
      ),
    }));
    if (selectedRequestId === requestId) {
      setSelectedRequestId(null);
      setRequest({ ...DEFAULT_REQUEST, id: uuidv4() });
      setResponse(null);
    }
  }

  function deleteCollection(collectionId) {
    if (!window.confirm("Delete this collection and all its requests?")) return;
    updateWorkspace((prev) => ({
      ...prev,
      collections: (prev.collections || []).filter((c) => c.id !== collectionId),
    }));
    setExpandedCollections((prev) => {
      const next = new Set(prev);
      next.delete(collectionId);
      return next;
    });
  }

  function renameItem(type, id, currentName) {
    const name = window.prompt(`Rename ${type}:`, currentName);
    if (!name?.trim()) return;
    updateWorkspace((prev) => ({
      ...prev,
      collections: (prev.collections || []).map((c) => {
        if (type === "collection" && c.id === id) return { ...c, name: name.trim() };
        return {
          ...c,
          requests: (c.requests || []).map((r) => (r.id === id ? { ...r, name: name.trim() } : r)),
        };
      }),
    }));
    setRenaming(null);
    if (type === "request" && selectedRequestId === id) {
      setRequest((prev) => ({ ...prev, name: name.trim() }));
    }
  }

  function toggleCollection(id) {
    setExpandedCollections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function sendRequest() {
    setLoading(true);
    setError("");
    setResponse(null);
    try {
      const finalUrl = buildUrl(request.url, request.params);
      const headers = request.headers
        .filter((h) => h.enabled && h.key.trim())
        .reduce((acc, h) => {
          acc[h.key] = h.value;
          return acc;
        }, {});

      let body = null;
      if (["POST", "PUT", "PATCH"].includes(request.method) && request.bodyMode !== "none") {
        body = request.bodyMode === "json" ? formatJson(request.body) : request.body;
      }

      const res = await executePostmanRequest({
        method: request.method,
        url: finalUrl,
        headers,
        body,
      });
      setResponse(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function updatePairs(type, index, patch) {
    const list = [...request[type]];
    list[index] = { ...list[index], ...patch };
    updateRequest({ [type]: list });
  }

  function addPair(type) {
    updateRequest({ [type]: [...request[type], { key: "", value: "", enabled: true }] });
  }

  function removePair(type, index) {
    const list = request[type].filter((_, i) => i !== index);
    updateRequest({ [type]: list.length ? list : [{ key: "", value: "", enabled: true }] });
  }

  function handleUrlChange(value) {
    updateRequest({ url: value });
  }

  async function copyResponse() {
    if (!response?.body) return;
    const text = typeof response.body === "object" ? JSON.stringify(response.body, null, 2) : String(response.body);
    try {
      await copyToClipboard(text);
      setCopyOk(true);
      setTimeout(() => setCopyOk(false), 1500);
    } catch {}
  }

  function renderSidebar() {
    return (
      <div className="w-72 border-r border-gray-200 bg-white flex flex-col h-full">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800 flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-600" /> Collections
          </h3>
          <button
            onClick={addCollection}
            className="p-1.5 rounded-md hover:bg-gray-100 text-gray-600"
            title="New collection"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-2 space-y-1">
          {!loaded ? (
            <div className="text-sm text-gray-500 p-3">Loading workspace...</div>
          ) : (workspace.collections || []).length === 0 ? (
            <div className="text-sm text-gray-500 p-3">
              No collections yet. Click + to create one.
            </div>
          ) : (
            (workspace.collections || []).map((collection) => {
              const expanded = expandedCollections.has(collection.id);
              return (
                <div key={collection.id}>
                  <div
                    className={`flex items-center gap-1 px-2 py-1.5 rounded-md group cursor-pointer ${
                      renaming?.id === collection.id && renaming?.type === "collection"
                        ? "bg-emerald-50"
                        : "hover:bg-gray-100"
                    }`}
                    onClick={() => toggleCollection(collection.id)}
                  >
                    {expanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
                    )}
                    {expanded ? (
                      <FolderOpen className="w-4 h-4 text-amber-500" />
                    ) : (
                      <Folder className="w-4 h-4 text-amber-500" />
                    )}
                    <span className="flex-1 text-sm font-medium text-gray-700 truncate">
                      {collection.name}
                    </span>
                    <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          addRequestTo(collection.id);
                        }}
                        className="p-1 rounded hover:bg-gray-200 text-gray-500"
                        title="Add request"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          renameItem("collection", collection.id, collection.name);
                        }}
                        className="p-1 rounded hover:bg-gray-200 text-gray-500"
                        title="Rename"
                      >
                        <MoreHorizontal className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteCollection(collection.id);
                        }}
                        className="p-1 rounded hover:bg-red-100 text-red-500"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  {expanded && (
                    <div className="ml-6 mt-1 space-y-0.5">
                      {(collection.requests || []).map((req) => (
                        <div
                          key={req.id}
                          onClick={() => selectRequestById(req.id)}
                          className={`flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer group ${
                            selectedRequestId === req.id
                              ? "bg-emerald-50 text-emerald-700"
                              : "hover:bg-gray-100 text-gray-700"
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5 text-gray-400" />
                          <span className="flex-1 text-sm truncate">{req.name}</span>
                          <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                renameItem("request", req.id, req.name);
                              }}
                              className="p-1 rounded hover:bg-gray-200 text-gray-500"
                              title="Rename"
                            >
                              <MoreHorizontal className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteRequest(collection.id, req.id);
                              }}
                              className="p-1 rounded hover:bg-red-100 text-red-500"
                              title="Delete"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-gray-50">
      {renderSidebar()}
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-6xl mx-auto space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <Globe className="w-6 h-6 text-emerald-600" /> Postman Explorer
              </h2>
              <p className="text-gray-500 mt-1">Build, send, and organize HTTP requests.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={saveCurrentRequest}
                disabled={!selectedRequestId}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
              >
                <Save className="w-4 h-4" /> Save
              </button>
              <button
                onClick={sendRequest}
                disabled={loading || !request.url.trim()}
                className="flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4" /> {loading ? "Sending..." : "Send"}
              </button>
            </div>
          </div>

          {success && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
              <CheckCircle className="w-5 h-5" />
              <span className="text-sm font-medium">{success}</span>
            </div>
          )}
          <ErrorBanner message={error} />

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <div className="flex gap-3">
              <select
                value={request.method}
                onChange={(e) => updateRequest({ method: e.target.value })}
                className="px-3 py-2.5 border border-gray-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={request.url}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="https://api.example.com/resource"
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div className="border-b border-gray-200">
              <div className="flex gap-6 -mb-px">
                {["params", "headers", "body"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`pb-2 px-1 text-sm font-medium capitalize border-b-2 transition-colors ${
                      activeTab === tab
                        ? "border-emerald-600 text-emerald-700"
                        : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {activeTab === "params" && (
              <div className="space-y-2">
                <div className="grid grid-cols-[auto_1fr_1fr_auto] gap-2 text-xs font-medium text-gray-500 px-1">
                  <span></span>
                  <span>Key</span>
                  <span>Value</span>
                  <span></span>
                </div>
                {request.params.map((p, i) => (
                  <div key={i} className="grid grid-cols-[auto_1fr_1fr_auto] gap-2 items-center">
                    <input
                      type="checkbox"
                      checked={p.enabled}
                      onChange={(e) => updatePairs("params", i, { enabled: e.target.checked })}
                      className="w-4 h-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500"
                    />
                    <input
                      type="text"
                      value={p.key}
                      onChange={(e) => updatePairs("params", i, { key: e.target.value })}
                      placeholder="key"
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                    <input
                      type="text"
                      value={p.value}
                      onChange={(e) => updatePairs("params", i, { value: e.target.value })}
                      placeholder="value"
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                    <button
                      onClick={() => removePair("params", i)}
                      className="p-2 text-gray-400 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => addPair("params")}
                  className="flex items-center gap-1 text-sm text-emerald-600 hover:text-emerald-700 font-medium"
                >
                  <Plus className="w-4 h-4" /> Add parameter
                </button>
              </div>
            )}

            {activeTab === "headers" && (
              <div className="space-y-2">
                <div className="grid grid-cols-[auto_1fr_1fr_auto] gap-2 text-xs font-medium text-gray-500 px-1">
                  <span></span>
                  <span>Key</span>
                  <span>Value</span>
                  <span></span>
                </div>
                {request.headers.map((h, i) => (
                  <div key={i} className="grid grid-cols-[auto_1fr_1fr_auto] gap-2 items-center">
                    <input
                      type="checkbox"
                      checked={h.enabled}
                      onChange={(e) => updatePairs("headers", i, { enabled: e.target.checked })}
                      className="w-4 h-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500"
                    />
                    <input
                      type="text"
                      value={h.key}
                      onChange={(e) => updatePairs("headers", i, { key: e.target.value })}
                      placeholder="Header"
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                    <input
                      type="text"
                      value={h.value}
                      onChange={(e) => updatePairs("headers", i, { value: e.target.value })}
                      placeholder="Value"
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                    <button
                      onClick={() => removePair("headers", i)}
                      className="p-2 text-gray-400 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => addPair("headers")}
                  className="flex items-center gap-1 text-sm text-emerald-600 hover:text-emerald-700 font-medium"
                >
                  <Plus className="w-4 h-4" /> Add header
                </button>
              </div>
            )}

            {activeTab === "body" && (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  {BODY_MODES.map((mode) => (
                    <label key={mode} className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
                      <input
                        type="radio"
                        name="bodyMode"
                        value={mode}
                        checked={request.bodyMode === mode}
                        onChange={() => updateRequest({ bodyMode: mode })}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="capitalize">{mode}</span>
                    </label>
                  ))}
                </div>
                {request.bodyMode !== "none" && (
                  <textarea
                    value={request.body}
                    onChange={(e) => updateRequest({ body: e.target.value })}
                    rows={8}
                    placeholder={request.bodyMode === "json" ? '{ "key": "value" }' : "raw body"}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                )}
              </div>
            )}
          </div>

          {response && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gray-50">
                <div className="flex items-center gap-4">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-sm font-semibold ${
                      response.status >= 200 && response.status < 300
                        ? "bg-emerald-100 text-emerald-700"
                        : response.status >= 400
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    {response.status} {response.statusText || ""}
                  </span>
                  <span className="flex items-center gap-1 text-sm text-gray-600">
                    <Clock className="w-3.5 h-3.5" /> {response.responseTimeMs || 0} ms
                  </span>
                  <span className="text-sm text-gray-600">
                    {response.size ? `${response.size} bytes` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={copyResponse}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 hover:bg-white hover:shadow-sm rounded-md border border-transparent hover:border-gray-200 transition-all"
                  >
                    {copyOk ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copyOk ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <div className="border-b border-gray-200">
                <div className="flex gap-6 px-4 -mb-px">
                  {["body", "headers", "raw"].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setResponseTab(tab)}
                      className={`pb-2 px-1 text-sm font-medium capitalize border-b-2 transition-colors ${
                        responseTab === tab
                          ? "border-emerald-600 text-emerald-700"
                          : "border-transparent text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4">
                {responseTab === "body" && (
                  <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg text-sm font-mono overflow-auto max-h-[500px]">
                    {typeof response.body === "object"
                      ? JSON.stringify(response.body, null, 2)
                      : String(response.body)}
                  </pre>
                )}
                {responseTab === "headers" && (
                  <div className="overflow-auto border border-gray-200 rounded-lg">
                    <table className="min-w-full text-sm text-left">
                      <thead className="bg-gray-50 text-gray-700 font-medium border-b border-gray-200">
                        <tr>
                          <th className="px-4 py-2">Header</th>
                          <th className="px-4 py-2">Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {Object.entries(response.headers || {}).map(([k, v]) => (
                          <tr key={k} className="hover:bg-gray-50">
                            <td className="px-4 py-2 font-medium text-gray-700 whitespace-nowrap">{k}</td>
                            <td className="px-4 py-2 text-gray-600 break-all">{String(v)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {responseTab === "raw" && (
                  <pre className="bg-gray-50 text-gray-800 p-4 rounded-lg text-sm font-mono overflow-auto max-h-[500px]">
                    {JSON.stringify(response, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
