import React, { useState, useRef, useMemo } from "react";
import {
  Upload,
  FileText,
  Copy,
  Download,
  Minimize2,
  Maximize2,
  ChevronRight,
  ChevronDown,
  AlertCircle,
  CheckCircle,
  Braces,
  List,
  TreePine,
} from "lucide-react";
import { copyToClipboard } from "../../utils/clipboard";

// ─── JSON Tree Node ──────────────────────────────────────────────────────────
function JsonTreeNode({ keyName, value, path, depth = 0, defaultExpanded, onPathClick }) {
  const [expanded, setExpanded] = useState(depth < 2 || defaultExpanded);

  const isObject = value !== null && typeof value === "object" && !Array.isArray(value);
  const isArray = Array.isArray(value);
  const isExpandable = isObject || isArray;
  const entries = isObject ? Object.entries(value) : isArray ? value.map((v, i) => [i, v]) : [];

  function handleCopyPath() {
    copyToClipboard(path);
    onPathClick?.(path);
  }

  function renderValue(val) {
    if (val === null) return <span className="text-red-400 italic">null</span>;
    if (val === undefined) return <span className="text-gray-300 italic">undefined</span>;
    if (typeof val === "boolean") return <span className="text-purple-600">{String(val)}</span>;
    if (typeof val === "number") return <span className="text-amber-600">{val}</span>;
    if (typeof val === "string") {
      const display = val.length > 120 ? val.slice(0, 120) + "…" : val;
      return <span className="text-emerald-600" title={val}>"{display}"</span>;
    }
    return String(val);
  }

  if (!isExpandable) {
    return (
      <div
        className="flex items-start gap-1 py-0.5 hover:bg-blue-50/50 rounded px-1 group cursor-pointer"
        style={{ paddingLeft: `${depth * 18}px` }}
        onClick={handleCopyPath}
        title={`Click to copy path: ${path}`}
      >
        <span className="w-4" />
        {keyName !== undefined && (
          <span className="text-blue-600 font-medium text-xs">
            {typeof keyName === "number" ? `[${keyName}]` : `"${keyName}"`}
            <span className="text-gray-400">: </span>
          </span>
        )}
        <span className="text-xs">{renderValue(value)}</span>
        <span className="text-[9px] text-gray-300 ml-auto opacity-0 group-hover:opacity-100 transition-opacity font-mono">
          {path}
        </span>
      </div>
    );
  }

  const bracket = isArray ? ["[", "]"] : ["{", "}"];
  const count = entries.length;

  return (
    <div>
      <div
        className="flex items-center gap-1 py-0.5 hover:bg-blue-50/50 rounded px-1 group cursor-pointer"
        style={{ paddingLeft: `${depth * 18}px` }}
        onClick={() => setExpanded(!expanded)}
      >
        <button className="w-4 h-4 flex items-center justify-center flex-shrink-0">
          {expanded ? (
            <ChevronDown className="w-3 h-3 text-gray-400" />
          ) : (
            <ChevronRight className="w-3 h-3 text-gray-400" />
          )}
        </button>
        {keyName !== undefined && (
          <span className="text-blue-600 font-medium text-xs">
            {typeof keyName === "number" ? `[${keyName}]` : `"${keyName}"`}
            <span className="text-gray-400">: </span>
          </span>
        )}
        <span className="text-xs text-gray-500">
          {bracket[0]}
          {!expanded && (
            <span className="text-gray-400">
              {" "}…{count} {isArray ? "items" : "keys"} {bracket[1]}
            </span>
          )}
        </span>
        <span
          className="text-[9px] text-gray-300 ml-auto opacity-0 group-hover:opacity-100 transition-opacity font-mono cursor-copy"
          onClick={(e) => { e.stopPropagation(); handleCopyPath(); }}
          title={`Copy: ${path}`}
        >
          {path}
        </span>
      </div>
      {expanded && (
        <>
          {entries.map(([k, v]) => (
            <JsonTreeNode
              key={String(k)}
              keyName={k}
              value={v}
              path={isArray ? `${path}[${k}]` : `${path}.${k}`}
              depth={depth + 1}
              onPathClick={onPathClick}
            />
          ))}
          <div className="text-xs text-gray-500 py-0.5 px-1" style={{ paddingLeft: `${depth * 18}px` }}>
            <span className="w-4 inline-block" />{bracket[1]}
          </div>
        </>
      )}
    </div>
  );
}

// ─── JSON Stats ──────────────────────────────────────────────────────────────
function computeStats(value, depth = 0) {
  const stats = { keys: 0, depth: depth, arrays: 0, objects: 0, strings: 0, numbers: 0, booleans: 0, nulls: 0, maxArrayLen: 0 };

  if (value === null) { stats.nulls = 1; return stats; }
  if (typeof value === "string") { stats.strings = 1; return stats; }
  if (typeof value === "number") { stats.numbers = 1; return stats; }
  if (typeof value === "boolean") { stats.booleans = 1; return stats; }

  if (Array.isArray(value)) {
    stats.arrays = 1;
    stats.maxArrayLen = value.length;
    value.forEach((v) => {
      const s = computeStats(v, depth + 1);
      stats.keys += s.keys;
      stats.depth = Math.max(stats.depth, s.depth);
      stats.arrays += s.arrays;
      stats.objects += s.objects;
      stats.strings += s.strings;
      stats.numbers += s.numbers;
      stats.booleans += s.booleans;
      stats.nulls += s.nulls;
      stats.maxArrayLen = Math.max(stats.maxArrayLen, s.maxArrayLen);
    });
    return stats;
  }

  if (typeof value === "object") {
    stats.objects = 1;
    const entries = Object.entries(value);
    stats.keys = entries.length;
    entries.forEach(([, v]) => {
      const s = computeStats(v, depth + 1);
      stats.keys += s.keys;
      stats.depth = Math.max(stats.depth, s.depth);
      stats.arrays += s.arrays;
      stats.objects += s.objects;
      stats.strings += s.strings;
      stats.numbers += s.numbers;
      stats.booleans += s.booleans;
      stats.nulls += s.nulls;
      stats.maxArrayLen = Math.max(stats.maxArrayLen, s.maxArrayLen);
    });
    return stats;
  }

  return stats;
}

// ─── Main Component ──────────────────────────────────────────────────────────
export default function JsonParser() {
  const [rawInput, setRawInput] = useState("");
  const [viewMode, setViewMode] = useState("pretty"); // "pretty" | "tree" | "stats"
  const [copiedPath, setCopiedPath] = useState("");
  const [filterPath, setFilterPath] = useState("");
  const fileRef = useRef();

  // Parse attempt — recursively unwrap stringified JSON
  const parseResult = useMemo(() => {
    if (!rawInput.trim()) return { valid: false, data: null, error: null, empty: true };
    try {
      let data = JSON.parse(rawInput);
      // Recursively parse if result is still a string (double/triple encoded)
      let depth = 0;
      while (typeof data === "string" && depth < 5) {
        try {
          data = JSON.parse(data);
          depth++;
        } catch {
          break;
        }
      }
      return { valid: true, data, error: null, empty: false, unwrapDepth: depth };
    } catch (err) {
      // Extract line/col from error message
      const match = err.message.match(/position (\d+)/);
      return { valid: false, data: null, error: err.message, position: match ? Number(match[1]) : null, empty: false };
    }
  }, [rawInput]);

  const stats = useMemo(() => {
    if (!parseResult.valid) return null;
    return computeStats(parseResult.data);
  }, [parseResult]);

  // Resolve a dot-path filter
  const filteredData = useMemo(() => {
    if (!filterPath.trim() || !parseResult.valid) return parseResult.data;
    try {
      const parts = filterPath.trim().replace(/^\$\.?/, "").split(/\.|\[(\d+)\]/).filter(Boolean);
      let result = parseResult.data;
      for (const p of parts) {
        if (result === null || result === undefined) return undefined;
        if (Array.isArray(result) && /^\d+$/.test(p)) {
          result = result[Number(p)];
        } else {
          result = result[p];
        }
      }
      return result;
    } catch {
      return parseResult.data;
    }
  }, [parseResult, filterPath]);

  function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setRawInput(ev.target.result);
    reader.readAsText(file);
  }

  function prettify() {
    if (!parseResult.valid) return;
    setRawInput(JSON.stringify(parseResult.data, null, 2));
  }

  function minify() {
    if (!parseResult.valid) return;
    setRawInput(JSON.stringify(parseResult.data));
  }

  function copyOutput() {
    if (!parseResult.valid) return;
    const output = viewMode === "pretty" ? JSON.stringify(filteredData, null, 2) : JSON.stringify(filteredData);
    copyToClipboard(output);
  }

  function downloadJson() {
    if (!parseResult.valid) return;
    const output = JSON.stringify(filteredData, null, 2);
    const blob = new Blob([output], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "parsed_data.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handlePathClick(path) {
    setCopiedPath(path);
    setTimeout(() => setCopiedPath(""), 2000);
  }

  // Syntax highlighted JSON
  function syntaxHighlight(json) {
    if (typeof json !== "string") json = JSON.stringify(json, null, 2);
    json = json.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return json.replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
      (match) => {
        let cls = "text-amber-600";
        if (/^"/.test(match)) {
          cls = /:$/.test(match) ? "text-blue-600 font-medium" : "text-emerald-600";
        } else if (/true|false/.test(match)) {
          cls = "text-purple-600";
        } else if (/null/.test(match)) {
          cls = "text-red-400";
        }
        return `<span class="${cls}">${match}</span>`;
      }
    );
  }

  const prettyJson = useMemo(() => {
    if (!parseResult.valid || filteredData === undefined) return "";
    try {
      return syntaxHighlight(JSON.stringify(filteredData, null, 2));
    } catch {
      return "";
    }
  }, [parseResult, filteredData]);

  return (
    <div className="space-y-5">
      {/* Input section */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-semibold text-gray-700">Input JSON</label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
            >
              <Upload className="w-3 h-3" /> Upload File
            </button>
            <input ref={fileRef} type="file" accept=".json,.txt" onChange={handleFileUpload} className="hidden" />
            {rawInput && (
              <button
                onClick={() => { setRawInput(""); setFilterPath(""); }}
                className="text-xs text-red-400 hover:text-red-600"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <textarea
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          rows={8}
          placeholder='Paste JSON here... e.g. {"name": "test", "items": [1, 2, 3]}'
          spellCheck={false}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
        />

        {/* Validation status */}
        {!parseResult.empty && (
          <div className="mt-2 flex items-center gap-2">
            {parseResult.valid ? (
              <div className="flex items-center gap-1.5 text-xs text-emerald-600 flex-wrap">
                <CheckCircle className="w-4 h-4" />
                <span className="font-medium">Valid JSON</span>
                <span className="text-gray-400 ml-1">
                  ({rawInput.length.toLocaleString()} chars)
                </span>
                {parseResult.unwrapDepth > 0 && (
                  <span className="text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 font-medium">
                    ⚠ Stringified JSON detected — auto-unwrapped {parseResult.unwrapDepth}x
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-red-600">
                <AlertCircle className="w-4 h-4" />
                <span className="font-medium">Invalid JSON</span>
                <span className="text-red-400 ml-1 font-mono">{parseResult.error}</span>
              </div>
            )}
          </div>
        )}

        {/* Action buttons */}
        {parseResult.valid && (
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <button
              onClick={prettify}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors"
            >
              <Maximize2 className="w-3 h-3" /> Prettify
            </button>
            <button
              onClick={minify}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors"
            >
              <Minimize2 className="w-3 h-3" /> Minify
            </button>
            <button
              onClick={copyOutput}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
            >
              <Copy className="w-3 h-3" /> Copy
            </button>
            <button
              onClick={downloadJson}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
            >
              <Download className="w-3 h-3" /> Download
            </button>

            {/* Path filter */}
            <div className="ml-auto flex items-center gap-2">
              <label className="text-[10px] text-gray-400 font-medium">PATH FILTER</label>
              <input
                type="text"
                value={filterPath}
                onChange={(e) => setFilterPath(e.target.value)}
                placeholder="e.g. co[0].cid or rules"
                className="w-48 px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Output section */}
      {parseResult.valid && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {/* View mode tabs */}
          <div className="flex items-center border-b border-gray-100 bg-gray-50/50 px-4">
            {[
              { id: "pretty", label: "Formatted", icon: Braces },
              { id: "tree", label: "Tree View", icon: TreePine },
              { id: "stats", label: "Stats", icon: List },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setViewMode(id)}
                className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  viewMode === id
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}

            {copiedPath && (
              <span className="ml-auto text-[10px] text-emerald-600 bg-emerald-50 px-2 py-1 rounded animate-pulse">
                Copied: {copiedPath}
              </span>
            )}
          </div>

          {/* Pretty view */}
          {viewMode === "pretty" && (
            <div className="overflow-auto max-h-[500px] p-4">
              {filteredData === undefined ? (
                <p className="text-xs text-gray-400 italic">Path not found in data</p>
              ) : (
                <pre
                  className="text-xs leading-5 font-mono"
                  dangerouslySetInnerHTML={{ __html: prettyJson }}
                />
              )}
            </div>
          )}

          {/* Tree view */}
          {viewMode === "tree" && (
            <div className="overflow-auto max-h-[500px] p-3 font-mono">
              {filteredData === undefined ? (
                <p className="text-xs text-gray-400 italic">Path not found in data</p>
              ) : (
                <JsonTreeNode
                  value={filteredData}
                  path="$"
                  depth={0}
                  defaultExpanded
                  onPathClick={handlePathClick}
                />
              )}
            </div>
          )}

          {/* Stats view */}
          {viewMode === "stats" && stats && (
            <div className="p-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "Total Keys", value: stats.keys, color: "blue" },
                  { label: "Max Depth", value: stats.depth, color: "indigo" },
                  { label: "Objects", value: stats.objects, color: "emerald" },
                  { label: "Arrays", value: stats.arrays, color: "amber" },
                  { label: "Strings", value: stats.strings, color: "green" },
                  { label: "Numbers", value: stats.numbers, color: "orange" },
                  { label: "Booleans", value: stats.booleans, color: "purple" },
                  { label: "Nulls", value: stats.nulls, color: "red" },
                  { label: "Max Array Length", value: stats.maxArrayLen, color: "cyan" },
                  { label: "JSON Size", value: `${(rawInput.length / 1024).toFixed(1)} KB`, color: "gray" },
                ].map(({ label, value, color }) => (
                  <div
                    key={label}
                    className={`bg-${color}-50 border border-${color}-200 rounded-lg px-3 py-2.5`}
                  >
                    <p className={`text-[10px] font-bold text-${color}-500 uppercase`}>{label}</p>
                    <p className={`text-lg font-bold text-${color}-700 mt-0.5`}>{value}</p>
                  </div>
                ))}
              </div>

              {/* Top-level keys */}
              {parseResult.data && typeof parseResult.data === "object" && !Array.isArray(parseResult.data) && (
                <div className="mt-4">
                  <h4 className="text-xs font-bold text-gray-600 uppercase mb-2">Top-Level Keys ({Object.keys(parseResult.data).length})</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.keys(parseResult.data).map((key) => {
                      const val = parseResult.data[key];
                      const type = val === null ? "null" : Array.isArray(val) ? "array" : typeof val;
                      const typeColors = {
                        string: "bg-emerald-50 text-emerald-700 border-emerald-200",
                        number: "bg-amber-50 text-amber-700 border-amber-200",
                        boolean: "bg-purple-50 text-purple-700 border-purple-200",
                        object: "bg-blue-50 text-blue-700 border-blue-200",
                        array: "bg-indigo-50 text-indigo-700 border-indigo-200",
                        null: "bg-red-50 text-red-600 border-red-200",
                      };
                      return (
                        <span
                          key={key}
                          onClick={() => setFilterPath(key)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs font-mono cursor-pointer hover:opacity-80 ${
                            typeColors[type] || "bg-gray-50 text-gray-600 border-gray-200"
                          }`}
                          title={`Click to filter by "${key}" (${type})`}
                        >
                          {key}
                          <span className="text-[9px] opacity-60">{type}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Array info */}
              {Array.isArray(parseResult.data) && (
                <div className="mt-4">
                  <h4 className="text-xs font-bold text-gray-600 uppercase mb-2">Array Info</h4>
                  <p className="text-sm text-gray-700">
                    Root is an array with <strong>{parseResult.data.length}</strong> items.
                    {parseResult.data.length > 0 && typeof parseResult.data[0] === "object" && parseResult.data[0] !== null && (
                      <span>
                        {" "}First item has <strong>{Object.keys(parseResult.data[0]).length}</strong> keys:
                        <span className="font-mono text-xs text-gray-500 ml-1">
                          {Object.keys(parseResult.data[0]).slice(0, 15).join(", ")}
                          {Object.keys(parseResult.data[0]).length > 15 && "…"}
                        </span>
                      </span>
                    )}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
