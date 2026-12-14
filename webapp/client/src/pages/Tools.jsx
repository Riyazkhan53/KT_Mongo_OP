import React, { useMemo, useState } from "react";
import { Wrench, Copy, Check } from "lucide-react";
import { copyToClipboard } from "../utils/clipboard";
import JsonExcelExtractor from "../components/tools/JsonExcelExtractor";
import LinkedTemplatesGenerator from "../components/tools/LinkedTemplatesGenerator";
import RuleKeyGenerator from "../components/tools/RuleKeyGenerator";
import JsonParser from "../components/tools/JsonParser";
import RuleBuilder from "../components/tools/RuleBuilder";
import ExcelToJsonConverter from "../components/tools/ExcelToJsonConverter";
import JsonStringifier from "../components/tools/JsonStringifier";
import JiraTicketGenerator from "../components/tools/JiraTicketGenerator";
import OasisCmsValidator from "../components/tools/OasisCmsValidator";

const TABS = [
  { id: "json-excel", label: "JSON Excel Extractor" },
  { id: "linked-templates", label: "Linked Templates Generator" },
  { id: "rule-keys", label: "Rule Key Generator" },
  { id: "json-parser", label: "JSON Parser" },
  { id: "rule-builder", label: "Rule Builder" },
  { id: "excel-to-json", label: "Excel to JSON" },
  { id: "json-stringifier", label: "JSON Stringifier" },
  { id: "jira-ticket", label: "Jira Ticket Generator" },
  { id: "remove-duplicates", label: "Remove Duplicates" },
  { id: "cms-validator", label: "Mock CMS Validation" },
];

export default function Tools() {
  const [activeTab, setActiveTab] = useState("json-excel");

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Wrench className="w-6 h-6 text-emerald-600" /> Tools
        </h2>
        <p className="text-gray-500 mt-1">Utility tools for template and data operations</p>
      </div>

      {/* Tab bar */}
      <div className="flex flex-wrap border-b border-gray-200 mb-6">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "json-excel" && <JsonExcelExtractor />}
      {activeTab === "linked-templates" && <LinkedTemplatesGenerator />}
      {activeTab === "rule-keys" && <RuleKeyGenerator />}
      {activeTab === "json-parser" && <JsonParser />}
      {activeTab === "rule-builder" && <RuleBuilder />}
      {activeTab === "excel-to-json" && <ExcelToJsonConverter />}
      {activeTab === "json-stringifier" && <JsonStringifier />}
      {activeTab === "jira-ticket" && <JiraTicketGenerator />}
      {activeTab === "remove-duplicates" && <RemoveDuplicates />}
      {activeTab === "cms-validator" && <OasisCmsValidator />}
    </div>
  );
}

export function parseDuplicateValues(input) {
  const text = input.trim();
  if (!text) return [];
  if (text.startsWith("[") !== text.endsWith("]")) throw new Error("Complete the array brackets.");
  const values = [];
  const content = text.startsWith("[") ? text.slice(1, -1) : text;
  let i = 0;

  while (i < content.length) {
    while (/\s/.test(content[i]) && i < content.length) i++;
    if (i === content.length) break;
    let value;
    if (content[i] === '"' || content[i] === "'") {
      const quote = content[i++];
      const start = i - 1;
      let result = "";
      let closed = false;
      while (i < content.length) {
        const char = content[i++];
        if (char === quote) {
          closed = true;
          break;
        }
        if (char === "\\") {
          if (i === content.length) throw new Error("Unterminated quoted value.");
          const next = content[i++];
          if (quote === "'" && next !== "'" && next !== "\\") throw new Error("Invalid escape in quoted value.");
          result += quote === "'" ? next : `\\${next}`;
        } else {
          result += char;
        }
      }
      if (!closed) throw new Error("Unterminated quoted value.");
      value = quote === "'" ? result : JSON.parse(content.slice(start, i));
    } else {
      const start = i;
      while (i < content.length && !/[,\r\n]/.test(content[i])) i++;
      const token = content.slice(start, i).trim();
      if (!token || /[\[\]"']/.test(token)) throw new Error("Use only strings or integers, separated by commas or line breaks.");
      if (/^[+-]?\d+$/.test(token)) {
        value = Number(token);
        if (!Number.isSafeInteger(value)) throw new Error(`Integer is outside the safe range: ${token}`);
      } else {
        value = token;
      }
    }
    values.push(value);
    while (i < content.length && /[ \t]/.test(content[i])) i++;
    if (i === content.length) break;
    if (content[i] !== "," && !/[\r\n]/.test(content[i])) {
      throw new Error("Separate values with commas or line breaks.");
    }
    if (content[i] === ",") {
      i++;
      if (!content.slice(i).trim()) throw new Error("Remove the trailing comma.");
    } else {
      while (i < content.length && /\s/.test(content[i])) i++;
      if (content[i] === ",") {
        i++;
        if (!content.slice(i).trim()) throw new Error("Remove the trailing comma.");
      }
    }
  }

  return values;
}

export function formatUniqueValues(input, format) {
  const values = parseDuplicateValues(input);
  const integers = format === "array-integers" || format === "integers";
  const strings = format === "array-strings" || format === "strings";
  const normalized = values.map(value => {
    if (integers) {
      if (!/^[+-]?\d+$/.test(String(value)) || !Number.isSafeInteger(Number(value))) {
        throw new Error(`Not a valid integer: ${JSON.stringify(value)}`);
      }
      return Number(value);
    }
    return strings ? String(value) : value;
  });
  const unique = [...new Set(normalized)];
  let output;
  if (format.startsWith("array")) {
    output = JSON.stringify(unique, null, 2);
  } else if (integers) {
    output = unique.join(", ");
  } else {
    output = unique.map(value => /[",\r\n]|^\s|\s$/.test(value)
      ? `"${value.replace(/"/g, '""')}"`
      : value).join(", ");
  }
  return { output, count: values.length, uniqueCount: unique.length };
}

function RemoveDuplicates() {
  const [input, setInput] = useState("");
  const [format, setFormat] = useState("array");
  const [copied, setCopied] = useState(false);
  const result = useMemo(() => {
    if (!input.trim()) return null;
    try {
      return formatUniqueValues(input, format);
    } catch (err) {
      return { error: err.message };
    }
  }, [input, format]);

  async function handleCopy() {
    try {
      await copyToClipboard(result.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-1">Remove Duplicates</h3>
        <p className="text-xs text-gray-500 mb-4">Paste an array, comma-separated values, or one value per line. The first occurrence is kept in its original order.</p>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <label htmlFor="duplicate-input" className="block text-sm font-medium text-gray-700 mb-2">Input</label>
            <textarea
              id="duplicate-input"
              value={input}
              onChange={e => { setInput(e.target.value); setCopied(false); }}
              rows={10}
              spellCheck={false}
              placeholder={'["apple", "banana", "apple"]\n or apple, banana, apple\n or 110198\n    110219\n    110198'}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
            />
            {result?.error && <p role="alert" className="text-xs text-red-600 mt-2">{result.error}</p>}
          </div>
          <div>
            <label htmlFor="duplicate-format" className="block text-sm font-medium text-gray-700 mb-2">Output format</label>
            <select
              id="duplicate-format"
              value={format}
              onChange={e => { setFormat(e.target.value); setCopied(false); }}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            >
              <option value="array">Array (preserve string/integer types)</option>
              <option value="array-strings">Array of strings</option>
              <option value="array-integers">Array of integers</option>
              <option value="strings">Comma-separated strings</option>
              <option value="integers">Comma-separated integers</option>
            </select>
            <div className="flex items-center justify-between mt-4 mb-2">
              <div>
                <span className="text-sm font-medium text-gray-700">Output</span>
                {result && !result.error && (
                  <span className="text-xs text-gray-500 ml-2">{result.count} values → {result.uniqueCount} unique</span>
                )}
              </div>
              {result && !result.error && (
                <button onClick={handleCopy} className="flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800">
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied!" : "Copy"}
                </button>
              )}
            </div>
            <pre className="min-h-[12rem] max-h-[400px] overflow-auto p-3 bg-gray-900 text-gray-100 rounded-lg text-sm font-mono whitespace-pre-wrap break-all">
              {result && !result.error ? result.output : "Output will appear here..."}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
