import React, { useState, useEffect, useCallback, useRef } from "react";
import { useConnection } from "../App";
import {
  explorerListDatabases,
  explorerListCollections,
  explorerFind,
  explorerUpdateDocument,
  explorerInsertDocument,
  explorerDeleteDocument,
} from "../api";
import ErrorBanner from "../components/ErrorBanner";
import {
  Database,
  FolderOpen,
  FileText,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Plus,
  Trash2,
  Save,
  X,
  Copy,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  Search,
  Download,
  Upload,
} from "lucide-react";

// ─── JSON Syntax Highlighter ─────────────────────────────────────────────────
function syntaxHighlight(json) {
  if (typeof json !== "string") json = JSON.stringify(json, null, 2);
  json = json.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return json.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
    (match) => {
      let cls = "text-amber-600"; // number
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          cls = "text-blue-600 font-medium"; // key
        } else {
          cls = "text-emerald-600"; // string
        }
      } else if (/true|false/.test(match)) {
        cls = "text-purple-600"; // boolean
      } else if (/null/.test(match)) {
        cls = "text-red-400"; // null
      }
      return `<span class="${cls}">${match}</span>`;
    }
  );
}

// ─── Tree Node ───────────────────────────────────────────────────────────────
function TreeNode({ icon: Icon, label, badge, active, depth = 0, expandable, expanded, onToggle, onClick, children }) {
  return (
    <div>
      <div
        onClick={onClick || onToggle}
        className={`flex items-center gap-1.5 px-2 py-1 cursor-pointer text-sm hover:bg-gray-100 rounded transition-colors ${
          active ? "bg-emerald-50 text-emerald-700 font-medium" : "text-gray-700"
        }`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {expandable ? (
          <button onClick={(e) => { e.stopPropagation(); onToggle?.(); }} className="w-4 h-4 flex-shrink-0">
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        ) : (
          <span className="w-4" />
        )}
        <Icon className="w-4 h-4 flex-shrink-0 text-gray-400" />
        <span className="truncate" title={label}>{label}</span>
        {badge !== undefined && (
          <span className="ml-auto text-[10px] text-gray-400 bg-gray-100 rounded px-1.5 py-0.5 flex-shrink-0">{badge}</span>
        )}
      </div>
      {expanded && children}
    </div>
  );
}

// ─── JSON Editor with line numbers ───────────────────────────────────────────
function JsonEditor({ value, onChange, readOnly = false, height = "400px" }) {
  const textareaRef = useRef();
  const lineRef = useRef();

  const lines = (value || "").split("\n");
  const lineNumbers = lines.map((_, i) => i + 1);

  function handleScroll() {
    if (lineRef.current && textareaRef.current) {
      lineRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  }

  return (
    <div className="flex border border-gray-300 rounded-lg overflow-hidden font-mono text-xs" style={{ height }}>
      <div
        ref={lineRef}
        className="bg-gray-50 text-gray-400 text-right py-2 px-2 select-none overflow-hidden border-r border-gray-200"
        style={{ minWidth: "40px" }}
      >
        {lineNumbers.map((n) => (
          <div key={n} className="leading-5">{n}</div>
        ))}
      </div>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        onScroll={handleScroll}
        readOnly={readOnly}
        spellCheck={false}
        className="flex-1 p-2 outline-none resize-none leading-5 bg-white text-gray-800"
        style={{ tabSize: 2 }}
      />
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────
export default function MongoExplorer() {
  const { connection } = useConnection();
  const uri = connection.uri;

  // Tree state
  const [databases, setDatabases] = useState([]);
  const [expandedDbs, setExpandedDbs] = useState({});
  const [dbCollections, setDbCollections] = useState({});
  const [loadingDbs, setLoadingDbs] = useState(false);

  // Active selection
  const [activeDb, setActiveDb] = useState("");
  const [activeCol, setActiveCol] = useState("");

  // Query bar
  const [queryStr, setQueryStr] = useState("{}");
  const [projectionStr, setProjectionStr] = useState("");
  const [sortStr, setSortStr] = useState('{"_id": -1}');
  const [pageSize, setPageSize] = useState(25);

  // Results
  const [documents, setDocuments] = useState([]);
  const [totalDocs, setTotalDocs] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [error, setError] = useState("");

  // Document editor
  const [editingDoc, setEditingDoc] = useState(null); // full document JSON string
  const [editingDocId, setEditingDocId] = useState(null);
  const [editorMode, setEditorMode] = useState("view"); // "view" | "edit" | "insert"
  const [editorDirty, setEditorDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  // View mode for results: "table" | "json" | "tree"
  const [viewMode, setViewMode] = useState("table");

  // Sidebar width (resizable)
  const [sidebarWidth, setSidebarWidth] = useState(256);
  const resizingRef = useRef(false);

  // Delete confirm
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // ─── Load databases ──────────────────────────────────────────────────
  const loadDatabases = useCallback(async () => {
    setLoadingDbs(true);
    setError("");
    try {
      const res = await explorerListDatabases(uri);
      setDatabases(res.databases || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDbs(false);
    }
  }, [uri]);

  useEffect(() => {
    loadDatabases();
  }, [loadDatabases]);

  // ─── Load collections for a DB ───────────────────────────────────────
  async function loadCollections(dbName) {
    try {
      const res = await explorerListCollections(uri, dbName);
      setDbCollections((prev) => ({ ...prev, [dbName]: res.collections || [] }));
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleDb(dbName) {
    const isExpanded = expandedDbs[dbName];
    setExpandedDbs((prev) => ({ ...prev, [dbName]: !isExpanded }));
    if (!isExpanded && !dbCollections[dbName]) {
      loadCollections(dbName);
    }
  }

  function selectCollection(dbName, colName) {
    setActiveDb(dbName);
    setActiveCol(colName);
    setCurrentPage(0);
    setEditingDoc(null);
    setEditorMode("view");
    setSaveMsg("");
  }

  // ─── Query documents ─────────────────────────────────────────────────
  const executeQuery = useCallback(async () => {
    if (!activeDb || !activeCol) return;
    setLoadingDocs(true);
    setError("");
    try {
      const res = await explorerFind({
        uri,
        database: activeDb,
        collection: activeCol,
        query: queryStr,
        projection: projectionStr || undefined,
        sort: sortStr || undefined,
        skip: currentPage * pageSize,
        limit: pageSize,
      });
      setDocuments(res.data || []);
      setTotalDocs(res.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDocs(false);
    }
  }, [uri, activeDb, activeCol, queryStr, projectionStr, sortStr, currentPage, pageSize]);

  useEffect(() => {
    if (activeDb && activeCol) executeQuery();
  }, [activeDb, activeCol, currentPage, executeQuery]);

  // ─── Open document in editor ──────────────────────────────────────────
  function openDocument(doc) {
    setEditingDocId(String(doc._id));
    setEditingDoc(JSON.stringify(doc, null, 2));
    setEditorMode("view");
    setEditorDirty(false);
    setSaveMsg("");
  }

  function startEdit() {
    setEditorMode("edit");
    setEditorDirty(false);
    setSaveMsg("");
  }

  function startInsert() {
    setEditingDocId(null);
    setEditingDoc("{\n  \n}");
    setEditorMode("insert");
    setEditorDirty(true);
    setSaveMsg("");
  }

  function handleEditorChange(val) {
    setEditingDoc(val);
    setEditorDirty(true);
    setSaveMsg("");
  }

  // ─── Save (update or insert) ──────────────────────────────────────────
  async function handleSave() {
    setSaving(true);
    setSaveMsg("");
    setError("");
    try {
      let parsed;
      try {
        parsed = JSON.parse(editingDoc);
      } catch {
        setSaveMsg("Invalid JSON — please fix syntax errors");
        setSaving(false);
        return;
      }

      if (editorMode === "edit" && editingDocId) {
        const res = await explorerUpdateDocument({
          uri,
          database: activeDb,
          collection: activeCol,
          documentId: editingDocId,
          update: parsed,
        });
        setSaveMsg(`Updated! (matched: ${res.matchedCount}, modified: ${res.modifiedCount})`);
        setEditorDirty(false);
        executeQuery();
      } else if (editorMode === "insert") {
        const res = await explorerInsertDocument({
          uri,
          database: activeDb,
          collection: activeCol,
          document: parsed,
        });
        setSaveMsg(`Inserted! ID: ${res.insertedId}`);
        setEditorDirty(false);
        setEditorMode("view");
        executeQuery();
      }
    } catch (err) {
      setSaveMsg(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  // ─── Delete ───────────────────────────────────────────────────────────
  async function handleDelete(docId) {
    setError("");
    try {
      await explorerDeleteDocument({
        uri,
        database: activeDb,
        collection: activeCol,
        documentId: docId,
      });
      setDeleteConfirm(null);
      if (editingDocId === docId) {
        setEditingDoc(null);
        setEditingDocId(null);
        setEditorMode("view");
      }
      executeQuery();
    } catch (err) {
      setError(err.message);
    }
  }

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text);
  }

  const totalPages = Math.ceil(totalDocs / pageSize);

  // Get flat keys from first few docs for table columns
  const tableColumns = [];
  if (documents.length > 0) {
    const keySet = new Set();
    documents.slice(0, 10).forEach((doc) => {
      Object.keys(doc).forEach((k) => keySet.add(k));
    });
    // Put _id first
    if (keySet.has("_id")) {
      tableColumns.push("_id");
      keySet.delete("_id");
    }
    [...keySet].sort().forEach((k) => tableColumns.push(k));
  }

  function formatCellValue(val) {
    if (val === null || val === undefined) return <span className="text-gray-300 italic">null</span>;
    if (typeof val === "object") {
      const s = JSON.stringify(val);
      return <span className="text-gray-500" title={s}>{s.length > 80 ? s.slice(0, 80) + "…" : s}</span>;
    }
    if (typeof val === "boolean") return <span className="text-purple-600">{String(val)}</span>;
    if (typeof val === "number") return <span className="text-amber-600">{val}</span>;
    return String(val);
  }

  useEffect(() => {
    function handleMouseMove(e) {
      if (!resizingRef.current) return;
      const newWidth = Math.max(180, Math.min(600, e.clientX));
      setSidebarWidth(newWidth);
    }
    function handleMouseUp() {
      resizingRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    }
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  return (
    <div className="flex h-[calc(100vh-1rem)] overflow-hidden">
      {/* ─── Left: Tree Panel ─────────────────────────────────────────── */}
      <div
        className="flex-shrink-0 border-r border-gray-200 bg-white flex flex-col"
        style={{ width: `${sidebarWidth}px` }}
      >
        <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between bg-gray-50">
          <h3 className="text-xs font-bold text-gray-600 uppercase tracking-wider">Explorer</h3>
          <button
            onClick={loadDatabases}
            disabled={loadingDbs}
            className="p-1 text-gray-400 hover:text-emerald-600 transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDbs ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-1">
          {databases.map((db) => (
            <TreeNode
              key={db.name}
              icon={Database}
              label={db.name}
              badge={db.sizeOnDisk ? `${(db.sizeOnDisk / 1024 / 1024).toFixed(1)}MB` : undefined}
              expandable
              expanded={expandedDbs[db.name]}
              onToggle={() => toggleDb(db.name)}
              depth={0}
            >
              {dbCollections[db.name] ? (
                dbCollections[db.name].map((col) => (
                  <TreeNode
                    key={col.name}
                    icon={FolderOpen}
                    label={col.name}
                    active={activeDb === db.name && activeCol === col.name}
                    depth={1}
                    onClick={() => selectCollection(db.name, col.name)}
                  />
                ))
              ) : (
                <div className="pl-12 py-1 text-xs text-gray-400">Loading...</div>
              )}
            </TreeNode>
          ))}
          {!loadingDbs && databases.length === 0 && (
            <div className="px-4 py-6 text-center text-xs text-gray-400">
              No databases found.<br />Check your connection URI.
            </div>
          )}
        </div>

        {/* Connection info */}
        <div className="px-3 py-2 border-t border-gray-100 bg-gray-50">
          <p className="text-[10px] text-gray-400 truncate" title={uri}>{uri}</p>
        </div>
      </div>

      {/* ─── Resize Handle ───────────────────────────────────────────── */}
      <div
        onMouseDown={() => {
          resizingRef.current = true;
          document.body.style.cursor = "col-resize";
          document.body.style.userSelect = "none";
        }}
        className="w-1 flex-shrink-0 bg-gray-200 hover:bg-emerald-400 cursor-col-resize transition-colors"
      />

      {/* ─── Right: Main Panel ────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden bg-gray-50">
        {!activeCol ? (
          <div className="flex-1 flex items-center justify-center text-gray-400">
            <div className="text-center">
              <Database className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p className="text-sm font-medium">Select a collection from the tree</p>
              <p className="text-xs mt-1">Browse databases → collections → documents</p>
            </div>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="px-4 py-2 bg-white border-b border-gray-200 flex items-center gap-2">
              <Database className="w-4 h-4 text-gray-400" />
              <span className="text-sm text-gray-500">{activeDb}</span>
              <ChevronRight className="w-3 h-3 text-gray-300" />
              <span className="text-sm font-semibold text-gray-800">{activeCol}</span>
              <span className="text-xs text-gray-400 ml-2">({totalDocs.toLocaleString()} docs)</span>
              <div className="ml-auto flex items-center gap-1">
                <button
                  onClick={startInsert}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 rounded border border-emerald-200 hover:bg-emerald-100 transition-colors"
                >
                  <Plus className="w-3 h-3" /> Insert
                </button>
                <button
                  onClick={executeQuery}
                  disabled={loadingDocs}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-blue-50 text-blue-700 rounded border border-blue-200 hover:bg-blue-100 transition-colors"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingDocs ? "animate-spin" : ""}`} /> Refresh
                </button>
              </div>
            </div>

            {/* Query bar */}
            <div className="px-4 py-2 bg-white border-b border-gray-100">
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <label className="text-[10px] font-semibold text-gray-500 uppercase">Filter</label>
                  <input
                    type="text"
                    value={queryStr}
                    onChange={(e) => setQueryStr(e.target.value)}
                    placeholder='{ "template_id": "100000017" }'
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs font-mono focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div className="w-48">
                  <label className="text-[10px] font-semibold text-gray-500 uppercase">Projection</label>
                  <input
                    type="text"
                    value={projectionStr}
                    onChange={(e) => setProjectionStr(e.target.value)}
                    placeholder='{ "name": 1, "template_id": 1 }'
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs font-mono focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div className="w-40">
                  <label className="text-[10px] font-semibold text-gray-500 uppercase">Sort</label>
                  <input
                    type="text"
                    value={sortStr}
                    onChange={(e) => setSortStr(e.target.value)}
                    placeholder='{"_id": -1}'
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs font-mono focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div className="w-20">
                  <label className="text-[10px] font-semibold text-gray-500 uppercase">Limit</label>
                  <select
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(0); }}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-emerald-500 outline-none bg-white"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
                <button
                  onClick={() => { setCurrentPage(0); executeQuery(); }}
                  disabled={loadingDocs}
                  className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                >
                  <Search className="w-3 h-3" /> Find
                </button>
              </div>
            </div>

            <ErrorBanner message={error} />

            {/* Content area: split between results and editor */}
            <div className="flex-1 flex overflow-hidden">
              {/* ─── Results panel ──────────────────────────────────── */}
              <div className={`flex flex-col overflow-hidden ${editingDoc !== null ? "w-1/2 border-r border-gray-200" : "flex-1"}`}>
                {/* View mode toggle + pagination */}
                <div className="px-3 py-1.5 bg-white border-b border-gray-100 flex items-center justify-between">
                  <div className="flex gap-1">
                    {["table", "json"].map((m) => (
                      <button
                        key={m}
                        onClick={() => setViewMode(m)}
                        className={`px-2 py-1 text-[10px] font-semibold uppercase rounded transition-colors ${
                          viewMode === m ? "bg-emerald-100 text-emerald-700" : "text-gray-400 hover:text-gray-600"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  {/* Pagination */}
                  <div className="flex items-center gap-1 text-xs text-gray-500">
                    <button onClick={() => setCurrentPage(0)} disabled={currentPage === 0} className="p-0.5 disabled:opacity-30"><ChevronsLeft className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setCurrentPage((p) => Math.max(0, p - 1))} disabled={currentPage === 0} className="p-0.5 disabled:opacity-30"><ChevronLeft className="w-3.5 h-3.5" /></button>
                    <span className="px-1">
                      {currentPage * pageSize + 1}–{Math.min((currentPage + 1) * pageSize, totalDocs)} of {totalDocs.toLocaleString()}
                    </span>
                    <button onClick={() => setCurrentPage((p) => p + 1)} disabled={currentPage >= totalPages - 1} className="p-0.5 disabled:opacity-30"><ChevronRight className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setCurrentPage(totalPages - 1)} disabled={currentPage >= totalPages - 1} className="p-0.5 disabled:opacity-30"><ChevronsRight className="w-3.5 h-3.5" /></button>
                  </div>
                </div>

                {/* Loading */}
                {loadingDocs && (
                  <div className="px-4 py-3 text-xs text-gray-400 flex items-center gap-2">
                    <div className="w-3.5 h-3.5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                    Loading documents...
                  </div>
                )}

                {/* Table view */}
                {viewMode === "table" && !loadingDocs && (
                  <div className="flex-1 overflow-auto">
                    <table className="w-full text-xs">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-gray-100">
                          <th className="px-2 py-1.5 text-left text-[10px] font-bold text-gray-500 uppercase w-8">#</th>
                          {tableColumns.map((col) => (
                            <th key={col} className="px-2 py-1.5 text-left text-[10px] font-bold text-gray-500 uppercase whitespace-nowrap max-w-[200px]">
                              {col}
                            </th>
                          ))}
                          <th className="px-2 py-1.5 text-center text-[10px] font-bold text-gray-500 uppercase w-16">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {documents.map((doc, i) => (
                          <tr
                            key={String(doc._id) + i}
                            onClick={() => openDocument(doc)}
                            className={`hover:bg-blue-50/50 cursor-pointer transition-colors ${
                              editingDocId === String(doc._id) ? "bg-blue-50" : ""
                            }`}
                          >
                            <td className="px-2 py-1.5 text-gray-300">{currentPage * pageSize + i + 1}</td>
                            {tableColumns.map((col) => (
                              <td key={col} className="px-2 py-1.5 max-w-[200px] truncate" title={typeof doc[col] === "object" ? JSON.stringify(doc[col]) : String(doc[col] ?? "")}>
                                {formatCellValue(doc[col])}
                              </td>
                            ))}
                            <td className="px-2 py-1.5 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={(e) => { e.stopPropagation(); setDeleteConfirm(String(doc._id)); }}
                                  className="p-0.5 text-gray-300 hover:text-red-500 transition-colors"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {documents.length === 0 && !loadingDocs && (
                      <div className="px-4 py-8 text-center text-xs text-gray-400">No documents found</div>
                    )}
                  </div>
                )}

                {/* JSON view */}
                {viewMode === "json" && !loadingDocs && (
                  <div className="flex-1 overflow-auto p-3">
                    {documents.map((doc, i) => (
                      <div key={String(doc._id) + i} className="mb-3">
                        <div
                          onClick={() => openDocument(doc)}
                          className={`bg-white rounded-lg border p-3 cursor-pointer hover:border-emerald-300 transition-colors ${
                            editingDocId === String(doc._id) ? "border-emerald-400 ring-1 ring-emerald-200" : "border-gray-200"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-mono text-gray-400">#{currentPage * pageSize + i + 1} — _id: {String(doc._id)}</span>
                            <div className="flex gap-1">
                              <button
                                onClick={(e) => { e.stopPropagation(); copyToClipboard(JSON.stringify(doc, null, 2)); }}
                                className="p-0.5 text-gray-300 hover:text-gray-600"
                                title="Copy JSON"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); setDeleteConfirm(String(doc._id)); }}
                                className="p-0.5 text-gray-300 hover:text-red-500"
                                title="Delete"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <pre
                            className="text-xs leading-5 overflow-x-auto"
                            dangerouslySetInnerHTML={{ __html: syntaxHighlight(doc) }}
                          />
                        </div>
                      </div>
                    ))}
                    {documents.length === 0 && (
                      <div className="px-4 py-8 text-center text-xs text-gray-400">No documents found</div>
                    )}
                  </div>
                )}
              </div>

              {/* ─── Document Editor Panel ──────────────────────────── */}
              {editingDoc !== null && (
                <div className="w-1/2 flex flex-col overflow-hidden bg-white">
                  {/* Editor header */}
                  <div className="px-3 py-2 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-gray-400" />
                      {editorMode === "insert" ? (
                        <span className="text-sm font-semibold text-emerald-700">New Document</span>
                      ) : (
                        <span className="text-xs font-mono text-gray-500 truncate max-w-[200px]" title={editingDocId}>
                          {editingDocId}
                        </span>
                      )}
                      {editorMode === "view" && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 rounded text-gray-500">READ-ONLY</span>
                      )}
                      {editorMode === "edit" && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 rounded text-amber-700">EDITING</span>
                      )}
                      {editorMode === "insert" && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-emerald-100 rounded text-emerald-700">INSERT</span>
                      )}
                      {editorDirty && <span className="w-2 h-2 bg-amber-400 rounded-full" title="Unsaved changes" />}
                    </div>
                    <div className="flex items-center gap-1">
                      {editorMode === "view" && (
                        <>
                          <button
                            onClick={startEdit}
                            className="flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-amber-50 text-amber-700 rounded border border-amber-200 hover:bg-amber-100 transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => copyToClipboard(editingDoc)}
                            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
                            title="Copy JSON"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {(editorMode === "edit" || editorMode === "insert") && (
                        <>
                          <button
                            onClick={handleSave}
                            disabled={saving || !editorDirty}
                            className="flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-emerald-50 text-emerald-700 rounded border border-emerald-200 hover:bg-emerald-100 disabled:opacity-40 transition-colors"
                          >
                            <Save className="w-3 h-3" /> {editorMode === "insert" ? "Insert" : "Save"}
                          </button>
                          {editorMode === "edit" && (
                            <button
                              onClick={() => { setEditorMode("view"); setEditorDirty(false); }}
                              className="flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-gray-50 text-gray-600 rounded border border-gray-200 hover:bg-gray-100 transition-colors"
                            >
                              Cancel
                            </button>
                          )}
                        </>
                      )}
                      <button
                        onClick={() => { setEditingDoc(null); setEditingDocId(null); setEditorMode("view"); setSaveMsg(""); }}
                        className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
                        title="Close editor"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {saveMsg && (
                    <div className={`px-3 py-1.5 text-xs ${saveMsg.startsWith("Error") ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
                      {saveMsg}
                    </div>
                  )}

                  {/* Editor body */}
                  <div className="flex-1 overflow-hidden p-3">
                    {editorMode === "view" ? (
                      <div className="h-full overflow-auto font-mono text-xs leading-5 bg-gray-50 rounded-lg border border-gray-200 p-3">
                        <pre dangerouslySetInnerHTML={{ __html: syntaxHighlight(editingDoc) }} />
                      </div>
                    ) : (
                      <JsonEditor
                        value={editingDoc}
                        onChange={handleEditorChange}
                        height="100%"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Delete confirmation modal */}
        {deleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="bg-white rounded-xl shadow-xl p-5 max-w-sm w-full mx-4">
              <h3 className="text-sm font-bold text-gray-900 mb-2">Confirm Delete</h3>
              <p className="text-xs text-gray-600 mb-1">Are you sure you want to delete this document?</p>
              <p className="text-[10px] font-mono text-gray-400 mb-4 break-all">_id: {deleteConfirm}</p>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(deleteConfirm)}
                  className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
