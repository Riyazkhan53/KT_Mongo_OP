import React, { useState, useMemo } from "react";
import { Copy, Check, ArrowRight, AlertCircle, CheckCircle, RotateCcw } from "lucide-react";

export default function JsonStringifier() {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState(4);
  const [lineEnding, setLineEnding] = useState("\\r\\n"); // "\\r\\n" | "\\n"
  const [wrapKey, setWrapKey] = useState("");
  const [useCollectionKey, setUseCollectionKey] = useState(false);
  const [collectionKey, setCollectionKey] = useState("");
  const [useSubDocPath, setUseSubDocPath] = useState(false);
  const [subDocPathKey, setSubDocPathKey] = useState("EpisodeId");
  const [subDocPathValue, setSubDocPathValue] = useState("");
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);

  const parseResult = useMemo(() => {
    if (!input.trim()) return { valid: false, data: null, error: null, empty: true };
    try {
      const data = JSON.parse(input.trim());
      return { valid: true, data, error: null, empty: false };
    } catch (err) {
      return { valid: false, data: null, error: err.message, empty: false };
    }
  }, [input]);

  // Detect if input is an array
  const isArray = parseResult.valid && Array.isArray(parseResult.data);
  const items = useMemo(() => {
    if (!parseResult.valid) return [];
    return isArray ? parseResult.data : [parseResult.data];
  }, [parseResult, isArray]);

  // Auto-prefill collectionKey from first item's "id" or "CollectionKey" field
  const autoId = useMemo(() => {
    if (!items.length) return "";
    const first = items[0];
    if (!first || typeof first !== "object" || Array.isArray(first)) return "";
    return String(first.id || first.CollectionKey || first.collectionKey || "");
  }, [items]);

  function escapeItem(item) {
    const pretty = JSON.stringify(item, null, indent);
    const eol = lineEnding === "\\r\\n" ? "\r\n" : "\n";
    const lines = pretty.split("\n");
    const rejoined = lines.join(eol === "\r\n" ? "\r\n" : "\n");
    const escaped = JSON.stringify(rejoined);
    return escaped.slice(1, -1);
  }

  const escapedString = useMemo(() => {
    if (!parseResult.valid) return "";
    if (items.length === 1) return escapeItem(items[0]);
    return items.map(it => escapeItem(it)).join("\n");
  }, [parseResult, indent, lineEnding, items]);

  function buildWrapperForItem(item, escaped) {
    const key = wrapKey.trim();
    const hasWrapper = key || useCollectionKey || useSubDocPath;
    if (!hasWrapper) return `"${escaped}"`;

    const obj = {};
    if (useCollectionKey) {
      const itemId = (item && typeof item === "object" && !Array.isArray(item)) ? String(item.id || item.CollectionKey || item.collectionKey || "") : "";
      // Use the manual collectionKey only if user typed something different from autoId
      const manualKey = collectionKey.trim();
      const isManualOverride = manualKey && manualKey !== autoId;
      obj.collectionKey = isManualOverride ? manualKey : (itemId || "");
    }
    if (key) {
      obj[key] = "__ESCAPED_JSON_PLACEHOLDER__";
    } else {
      obj.jsonData = "__ESCAPED_JSON_PLACEHOLDER__";
    }
    if (useSubDocPath && subDocPathKey.trim()) {
      obj.subDocPathParams = { [subDocPathKey.trim()]: subDocPathValue.trim() };
    }
    const raw = JSON.stringify(obj, null, indent);
    return raw.replace('"__ESCAPED_JSON_PLACEHOLDER__"', `"${escaped}"`);
  }

  const fullOutput = useMemo(() => {
    if (!escapedString || !items.length) return "";
    if (items.length === 1) {
      return buildWrapperForItem(items[0], escapeItem(items[0]));
    }
    // Multiple items → array of wrapper objects
    const wrappers = items.map(item => buildWrapperForItem(item, escapeItem(item)));
    // Format as JSON array
    return `[\n${wrappers.map(w => w.split("\n").map(l => `  ${l}`).join("\n")).join(",\n")}\n]`;
  }, [escapedString, wrapKey, useCollectionKey, collectionKey, autoId, useSubDocPath, subDocPathKey, subDocPathValue, indent, items]);

  function copy(text, setter) {
    navigator.clipboard.writeText(text);
    setter(true);
    setTimeout(() => setter(false), 2000);
  }

  function handlePrettify() {
    if (!parseResult.valid) return;
    setInput(JSON.stringify(parseResult.data, null, indent));
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Input */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold text-gray-700">Input JSON</label>
            <div className="flex items-center gap-2">
              {parseResult.valid && (
                <button
                  onClick={handlePrettify}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" /> Prettify
                </button>
              )}
              {input && (
                <button onClick={() => setInput("")} className="text-xs text-red-400 hover:text-red-600">
                  Clear
                </button>
              )}
            </div>
          </div>
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            rows={16}
            spellCheck={false}
            placeholder={'Paste a JSON object here...\n{\n  "id": "abc",\n  "status": "active"\n}'}
            className="w-full px-3 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
          />
          {!parseResult.empty && (
            <div className="flex items-center gap-1.5 text-xs">
              {parseResult.valid ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 font-medium">Valid JSON</span>
                  {isArray && <span className="text-gray-400 ml-1">({items.length} items → array output)</span>}
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                  <span className="text-red-500 font-medium">Invalid JSON —</span>
                  <span className="text-red-400 font-mono">{parseResult.error}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Output */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold text-gray-700">Escaped JSON String</label>
            {escapedString && (
              <div className="flex gap-2">
                <button
                  onClick={() => copy(escapedString, setCopiedOutput)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors"
                >
                  {copiedOutput ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedOutput ? "Copied!" : "Copy value"}
                </button>
                {fullOutput && (
                  <button
                    onClick={() => copy(fullOutput, setCopiedFull)}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors"
                  >
                    {copiedFull ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedFull ? "Copied!" : "Copy full"}
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="relative">
            <pre className={`w-full min-h-[14rem] max-h-[400px] overflow-auto px-3 py-2.5 border rounded-lg font-mono text-xs leading-5 whitespace-pre-wrap break-all ${
              escapedString ? "bg-gray-900 text-gray-100 border-gray-700" : "bg-gray-50 text-gray-400 border-gray-200"
            }`}>
              {escapedString
                ? fullOutput
                : "Output will appear here…"}
            </pre>
          </div>
        </div>
      </div>

      {/* Options bar */}
      <div className="flex flex-wrap items-end gap-5 bg-gray-50 rounded-xl border border-gray-200 p-4">
        {/* Indent */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Indent (spaces)</label>
          <div className="flex gap-1">
            {[2, 4, 8].map(n => (
              <button
                key={n}
                onClick={() => setIndent(n)}
                className={`w-9 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  indent === n
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Line ending */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Line Ending</label>
          <div className="flex gap-1">
            {[{ val: "\\r\\n", label: "\\r\\n (CRLF)" }, { val: "\\n", label: "\\n (LF)" }].map(({ val, label }) => (
              <button
                key={val}
                onClick={() => setLineEnding(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  lineEnding === val
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Wrap key */}
        <div className="min-w-[150px]">
          <label className="block text-xs font-medium text-gray-600 mb-1">
            Wrap in key <span className="text-gray-400 font-normal">(optional)</span>
          </label>
          <input
            type="text"
            value={wrapKey}
            onChange={e => setWrapKey(e.target.value)}
            placeholder='e.g. jsonData'
            className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
        </div>
      </div>

      {/* Extra fields bar */}
      <div className="flex flex-wrap items-end gap-5 bg-white rounded-xl border border-gray-200 p-4">
        {/* collectionKey */}
        <div className="space-y-1.5">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useCollectionKey}
              onChange={e => {
                setUseCollectionKey(e.target.checked);
                if (e.target.checked && !collectionKey.trim()) setCollectionKey(autoId);
              }}
              className="w-3.5 h-3.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-xs font-medium text-gray-700">collectionKey</span>
          </label>
          {useCollectionKey && (
            <input
              type="text"
              value={collectionKey}
              onChange={e => setCollectionKey(e.target.value)}
              placeholder="Auto-filled from id"
              className="w-full px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          )}
        </div>

        {/* subDocPathParams */}
        <div className="space-y-1.5">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useSubDocPath}
              onChange={e => setUseSubDocPath(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-xs font-medium text-gray-700">subDocPathParams</span>
          </label>
          {useSubDocPath && (
            <div className="flex gap-2">
              <input
                type="text"
                value={subDocPathKey}
                onChange={e => setSubDocPathKey(e.target.value)}
                placeholder="Key (e.g. EpisodeId)"
                className="w-32 px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
              <input
                type="text"
                value={subDocPathValue}
                onChange={e => setSubDocPathValue(e.target.value)}
                placeholder="Value"
                className="w-64 px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
