import React, { useState, useRef, useCallback } from "react";
import { extractRuleKeys } from "../../api";
import LoadingSpinner from "../LoadingSpinner";
import ErrorBanner from "../ErrorBanner";
import { Key, Play, Upload, Pencil, Download, Copy, Check, ChevronDown, ChevronRight, Plus, Trash2, Save } from "lucide-react";
import { copyToClipboard } from "../../utils/clipboard";

const EVAL_OPERATORS = ["EQ", "NEQ", "DEQ", "AND", "OR", "GT", "GTE", "LT", "LTE", "IN", "NIN", "REGEX"];
const LOGIC_OPERATORS = ["AND", "OR"];
const PRINT_TYPES = ["error", "warning", "info"];

function evalBadgeClass(op) {
  if (op === "AND") return "bg-blue-50 text-blue-700 border-blue-200";
  if (op === "OR") return "bg-purple-50 text-purple-700 border-purple-200";
  if (op === "EQ") return "bg-amber-50 text-amber-700 border-amber-200";
  if (op === "NEQ") return "bg-red-50 text-red-700 border-red-200";
  if (op === "DEQ") return "bg-teal-50 text-teal-700 border-teal-200";
  return "bg-gray-100 text-gray-600 border-gray-200";
}

export default function RuleKeyGenerator() {
  const [inputMode, setInputMode] = useState("manual");
  const [rawJson, setRawJson] = useState("");
  const [rules, setRules] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState("");
  const [editingKey, setEditingKey] = useState(null);
  const [view, setView] = useState("table");
  const fileRef = useRef();

  function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setRawJson(ev.target.result);
      setRules(null);
    };
    reader.readAsText(file);
  }

  function handleExtract() {
    if (!rawJson.trim()) return;
    setLoading(true);
    setError("");
    setRules(null);
    try {
      let parsed;
      if (typeof rawJson === "string") {
        parsed = JSON.parse(rawJson);
      } else {
        parsed = rawJson;
      }
      setRules(parsed);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const ruleKeys = rules ? Object.keys(rules) : [];

  const ruleDetails = ruleKeys.map(key => {
    const rule = rules[key];
    const evalArr = rule && rule.eval ? rule.eval : [];
    const evalType = evalArr[0] || "";
    const hasAction = !!(rule && rule.action);
    const message = hasAction && rule.action.print ? rule.action.print.message || "" : "";
    const printType = hasAction && rule.action.print ? rule.action.print.printType || "" : "";
    return { ruleKey: key, evalType, evalArr, hasAction, message, printType, rule };
  });

  const filtered = ruleDetails.filter(d =>
    d.ruleKey.toLowerCase().includes(filter.toLowerCase()) ||
    d.message.toLowerCase().includes(filter.toLowerCase())
  );

  // ─── Editing functions ───────────────────────────────────────────
  function updateEvalOperator(ruleKey, newOp) {
    setRules(prev => {
      const copy = { ...prev };
      const rule = { ...copy[ruleKey] };
      const evalArr = [...(rule.eval || [])];
      evalArr[0] = newOp;
      rule.eval = evalArr;
      copy[ruleKey] = rule;
      return copy;
    });
  }

  function updateEvalValue(ruleKey, index, newVal) {
    setRules(prev => {
      const copy = { ...prev };
      const rule = { ...copy[ruleKey] };
      const evalArr = [...(rule.eval || [])];
      evalArr[index] = newVal;
      rule.eval = evalArr;
      copy[ruleKey] = rule;
      return copy;
    });
  }

  function addEvalEntry(ruleKey) {
    setRules(prev => {
      const copy = { ...prev };
      const rule = { ...copy[ruleKey] };
      const evalArr = [...(rule.eval || [])];
      evalArr.push("");
      rule.eval = evalArr;
      copy[ruleKey] = rule;
      return copy;
    });
  }

  function removeEvalEntry(ruleKey, index) {
    setRules(prev => {
      const copy = { ...prev };
      const rule = { ...copy[ruleKey] };
      const evalArr = [...(rule.eval || [])];
      evalArr.splice(index, 1);
      rule.eval = evalArr;
      copy[ruleKey] = rule;
      return copy;
    });
  }

  function updateMessage(ruleKey, newMsg) {
    setRules(prev => {
      const copy = { ...prev };
      const rule = { ...copy[ruleKey] };
      if (!rule.action) rule.action = { print: { message: "", fieldInfo: "", printType: "error" } };
      if (!rule.action.print) rule.action.print = { message: "", fieldInfo: "", printType: "error" };
      rule.action = { ...rule.action, print: { ...rule.action.print, message: newMsg } };
      copy[ruleKey] = rule;
      return copy;
    });
  }

  function updatePrintType(ruleKey, newType) {
    setRules(prev => {
      const copy = { ...prev };
      const rule = { ...copy[ruleKey] };
      if (!rule.action) rule.action = { print: { message: "", fieldInfo: "", printType: newType } };
      if (!rule.action.print) rule.action.print = { message: "", fieldInfo: "", printType: newType };
      rule.action = { ...rule.action, print: { ...rule.action.print, printType: newType } };
      copy[ruleKey] = rule;
      return copy;
    });
  }

  function addAction(ruleKey) {
    setRules(prev => {
      const copy = { ...prev };
      const rule = { ...copy[ruleKey] };
      rule.action = { print: { message: "", fieldInfo: "", printType: "error" } };
      copy[ruleKey] = rule;
      return copy;
    });
  }

  function removeAction(ruleKey) {
    setRules(prev => {
      const copy = { ...prev };
      const rule = { ...copy[ruleKey] };
      delete rule.action;
      copy[ruleKey] = rule;
      return copy;
    });
  }

  function deleteRule(ruleKey) {
    setRules(prev => {
      const copy = { ...prev };
      delete copy[ruleKey];
      return copy;
    });
  }

  function addNewRule() {
    const baseName = "com#Component#rule";
    let num = ruleKeys.length + 1;
    let key = `${baseName}${num}`;
    while (rules[key]) { num++; key = `${baseName}${num}`; }
    setRules(prev => ({
      ...prev,
      [key]: {
        eval: ["EQ", "", ""],
        action: { print: { message: "", fieldInfo: "", printType: "error" } }
      }
    }));
    setEditingKey(key);
  }

  // ─── Export functions ────────────────────────────────────────────
  function handleCopyKeys() {
    if (!rules) return;
    copyToClipboard(Object.keys(rules).join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function exportCsv() {
    if (!rules) return;
    const header = "Rule Key,Eval Type,Has Action,Message,Print Type";
    const rows = ruleDetails.map(d =>
      `"${d.ruleKey}","${d.evalType}","${d.hasAction}","${(d.message || "").replace(/"/g, '""')}","${d.printType}"`
    );
    const csv = [header, ...rows].join("\n");
    downloadBlob(csv, "rule_keys.csv", "text/csv");
  }

  function exportJson() {
    if (!rules) return;
    downloadBlob(JSON.stringify(rules, null, 2), "rules.json", "application/json");
  }

  function exportModifiedJson() {
    if (!rules) return;
    downloadBlob(JSON.stringify(rules, null, 2), "rules_modified.json", "application/json");
  }

  function copyModifiedJson() {
    if (!rules) return;
    copyToClipboard(JSON.stringify(rules, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadBlob(content, fileName, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  const withActions = ruleDetails.filter(d => d.hasAction).length;
  const withoutActions = ruleDetails.filter(d => !d.hasAction).length;

  return (
    <div className="space-y-6">
      {/* Input mode toggle */}
      <div className="flex gap-3">
        <button
          onClick={() => setInputMode("manual")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
            inputMode === "manual"
              ? "bg-emerald-50 border-emerald-300 text-emerald-700"
              : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
          }`}
        >
          <Pencil className="w-4 h-4" /> Manual Entry
        </button>
        <button
          onClick={() => setInputMode("file")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
            inputMode === "file"
              ? "bg-emerald-50 border-emerald-300 text-emerald-700"
              : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
          }`}
        >
          <Upload className="w-4 h-4" /> File Upload
        </button>
      </div>

      {/* Input area */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <p className="text-sm text-gray-500 mb-3">
          Paste or upload a rules JSON object. You can then edit operators, values, and messages inline.
        </p>

        {inputMode === "file" && (
          <div className="mb-4">
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/30 transition-colors"
            >
              <Upload className="w-7 h-7 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-600">Click to upload a <strong>.json</strong> or <strong>.js</strong> file</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.js"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Rules JSON {rawJson && <span className="text-gray-400 font-normal">({rawJson.length.toLocaleString()} chars)</span>}
          </label>
          <textarea
            value={rawJson}
            onChange={e => {
              setRawJson(e.target.value);
              setRules(null);
            }}
            rows={8}
            placeholder='{ "com#Timesheet#rule1": { "eval": ["AND", "out.com#Timesheet#rule1A", "out.com#Timesheet#rule1B"], "action": { "print": { "message": "...", "printType": "error" } } } }'
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
        </div>

        <div className="mt-3">
          <button
            onClick={handleExtract}
            disabled={loading || !rawJson.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <Key className="w-4 h-4" /> Extract & Edit Rules
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Extracting rule keys..." />}

      {rules && (
        <>
          {/* Summary */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <p className="text-xs font-medium text-gray-500 uppercase">Total Rules</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{ruleKeys.length}</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <p className="text-xs font-medium text-gray-500 uppercase">With Actions</p>
              <p className="text-3xl font-bold text-emerald-600 mt-1">{withActions}</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <p className="text-xs font-medium text-gray-500 uppercase">Without Actions</p>
              <p className="text-3xl font-bold text-gray-400 mt-1">{withoutActions}</p>
            </div>
          </div>

          {/* Filter + actions bar */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3 flex-1 min-w-[200px]">
              <input
                type="text"
                value={filter}
                onChange={e => setFilter(e.target.value)}
                placeholder="Filter by key or message..."
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
              <div className="flex bg-gray-100 rounded-lg p-0.5">
                <button
                  onClick={() => setView("table")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${view === "table" ? "bg-white shadow text-gray-800" : "text-gray-500"}`}
                >
                  Table
                </button>
                <button
                  onClick={() => setView("editor")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${view === "editor" ? "bg-white shadow text-gray-800" : "text-gray-500"}`}
                >
                  Editor
                </button>
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={addNewRule}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Rule
              </button>
              <button
                onClick={handleCopyKeys}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied!" : "Copy Keys"}
              </button>
              <button
                onClick={copyModifiedJson}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" /> Copy JSON
              </button>
              <button
                onClick={exportModifiedJson}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Export JSON
              </button>
              <button
                onClick={exportCsv}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
          </div>

          {/* TABLE VIEW */}
          {view === "table" && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-gray-50">
                      <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase w-8">#</th>
                      <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Rule Key</th>
                      <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase w-28">Operator</th>
                      <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Eval Values</th>
                      <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Message</th>
                      <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase w-20">Type</th>
                      <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase w-16">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filtered.map((d, i) => (
                      <tr key={d.ruleKey} className="hover:bg-gray-50/50 align-top">
                        <td className="px-3 py-2 text-gray-400 text-xs">{i + 1}</td>
                        <td className="px-3 py-2 font-mono text-gray-900 text-xs max-w-[200px]">{d.ruleKey}</td>
                        <td className="px-3 py-2">
                          <select
                            value={d.evalType}
                            onChange={e => updateEvalOperator(d.ruleKey, e.target.value)}
                            className={`px-2 py-1 text-xs rounded-md font-semibold border cursor-pointer outline-none ${evalBadgeClass(d.evalType)}`}
                          >
                            {EVAL_OPERATORS.map(op => (
                              <option key={op} value={op}>{op}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <div className="space-y-1">
                            {d.evalArr.slice(1).map((val, vi) => (
                              <div key={vi} className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={val}
                                  onChange={e => updateEvalValue(d.ruleKey, vi + 1, e.target.value)}
                                  className="flex-1 px-2 py-1 border border-gray-200 rounded text-xs font-mono focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none min-w-[120px]"
                                  placeholder={LOGIC_OPERATORS.includes(d.evalType) ? "out.com#..." : "_.field_path"}
                                />
                                {d.evalArr.length > 2 && (
                                  <button
                                    onClick={() => removeEvalEntry(d.ruleKey, vi + 1)}
                                    className="p-0.5 text-gray-300 hover:text-red-500"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            ))}
                            <button
                              onClick={() => addEvalEntry(d.ruleKey)}
                              className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-0.5"
                            >
                              <Plus className="w-3 h-3" /> add
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          {d.hasAction ? (
                            <input
                              type="text"
                              value={d.message}
                              onChange={e => updateMessage(d.ruleKey, e.target.value)}
                              className="w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none min-w-[140px]"
                              placeholder="Validation message"
                            />
                          ) : (
                            <button
                              onClick={() => addAction(d.ruleKey)}
                              className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-0.5"
                            >
                              <Plus className="w-3 h-3" /> add action
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {d.hasAction ? (
                            <select
                              value={d.printType}
                              onChange={e => updatePrintType(d.ruleKey, e.target.value)}
                              className={`px-2 py-1 text-xs rounded-md font-medium border cursor-pointer outline-none ${
                                d.printType === "error" ? "bg-red-50 text-red-700 border-red-200" :
                                d.printType === "warning" ? "bg-amber-50 text-amber-700 border-amber-200" :
                                "bg-gray-100 text-gray-600 border-gray-200"
                              }`}
                            >
                              {PRINT_TYPES.map(t => (
                                <option key={t} value={t}>{t}</option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-gray-300">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1">
                            {d.hasAction && (
                              <button
                                onClick={() => removeAction(d.ruleKey)}
                                className="p-1 text-gray-300 hover:text-amber-600" title="Remove action"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => deleteRule(d.ruleKey)}
                              className="p-1 text-gray-300 hover:text-red-600" title="Delete rule"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filter && (
                <div className="px-5 py-2 border-t border-gray-100 bg-gray-50/50 text-xs text-gray-500">
                  Showing {filtered.length} of {ruleKeys.length} rules
                </div>
              )}
            </div>
          )}

          {/* EDITOR VIEW — expand a single rule for detailed editing */}
          {view === "editor" && (
            <div className="space-y-3">
              {filtered.map((d, i) => {
                const isExpanded = editingKey === d.ruleKey;
                return (
                  <div key={d.ruleKey} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                    <button
                      onClick={() => setEditingKey(isExpanded ? null : d.ruleKey)}
                      className="w-full px-5 py-3 flex items-center justify-between hover:bg-gray-50/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                        <span className="font-mono text-sm text-gray-900">{d.ruleKey}</span>
                        <span className={`px-2 py-0.5 text-xs rounded-full font-semibold border ${evalBadgeClass(d.evalType)}`}>
                          {d.evalType}
                        </span>
                        {d.hasAction && (
                          <span className="px-2 py-0.5 text-xs rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                            {d.printType}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={e => { e.stopPropagation(); deleteRule(d.ruleKey); }}
                        className="p-1 text-gray-300 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </button>

                    {isExpanded && (
                      <div className="px-5 pb-5 border-t border-gray-100 space-y-4 pt-4">
                        {/* Operator */}
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 uppercase mb-1.5">Operator</label>
                          <div className="flex flex-wrap gap-2">
                            {EVAL_OPERATORS.map(op => (
                              <button
                                key={op}
                                onClick={() => updateEvalOperator(d.ruleKey, op)}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                                  d.evalType === op
                                    ? evalBadgeClass(op)
                                    : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                                }`}
                              >
                                {op}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Eval entries */}
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 uppercase mb-1.5">
                            Eval Values
                            {LOGIC_OPERATORS.includes(d.evalType) && (
                              <span className="ml-2 font-normal normal-case text-gray-400">
                                (references to other rule outputs like <code className="bg-gray-100 px-1 rounded">out.com#...</code>)
                              </span>
                            )}
                          </label>
                          <div className="space-y-2">
                            {d.evalArr.slice(1).map((val, vi) => (
                              <div key={vi} className="flex items-center gap-2">
                                <span className="text-xs text-gray-400 w-6 text-right flex-shrink-0">{vi + 1}.</span>
                                <input
                                  type="text"
                                  value={val}
                                  onChange={e => updateEvalValue(d.ruleKey, vi + 1, e.target.value)}
                                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                                  placeholder={LOGIC_OPERATORS.includes(d.evalType) ? "out.com#Component#rule1A" : "_.lib_Component_ver_0.fieldPath"}
                                />
                                {d.evalArr.length > 2 && (
                                  <button
                                    onClick={() => removeEvalEntry(d.ruleKey, vi + 1)}
                                    className="p-1.5 text-gray-300 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            ))}
                            <button
                              onClick={() => addEvalEntry(d.ruleKey)}
                              className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 px-2 py-1"
                            >
                              <Plus className="w-3.5 h-3.5" /> Add eval entry
                            </button>
                          </div>
                        </div>

                        {/* Action */}
                        <div>
                          <label className="block text-xs font-semibold text-gray-600 uppercase mb-1.5">Action</label>
                          {d.hasAction ? (
                            <div className="space-y-2 bg-gray-50 rounded-lg p-4">
                              <div className="flex items-center gap-3">
                                <label className="text-xs text-gray-500 w-16">Type</label>
                                <div className="flex gap-2">
                                  {PRINT_TYPES.map(t => (
                                    <button
                                      key={t}
                                      onClick={() => updatePrintType(d.ruleKey, t)}
                                      className={`px-3 py-1 text-xs font-medium rounded-lg border transition-colors ${
                                        d.printType === t
                                          ? (t === "error" ? "bg-red-50 text-red-700 border-red-200" : t === "warning" ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-blue-50 text-blue-700 border-blue-200")
                                          : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                                      }`}
                                    >
                                      {t}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <div className="flex items-start gap-3">
                                <label className="text-xs text-gray-500 w-16 pt-2">Message</label>
                                <input
                                  type="text"
                                  value={d.message}
                                  onChange={e => updateMessage(d.ruleKey, e.target.value)}
                                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                                  placeholder="Validation message to display"
                                />
                              </div>
                              <button
                                onClick={() => removeAction(d.ruleKey)}
                                className="flex items-center gap-1.5 text-xs text-red-600 hover:text-red-800 px-2 py-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Remove action
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => addAction(d.ruleKey)}
                              className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 px-2 py-1.5 border border-dashed border-blue-300 rounded-lg hover:bg-blue-50/50 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" /> Add action (print message)
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
