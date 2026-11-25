import React, { useState, useMemo } from "react";
import { Upload, Play, Copy, Check, Trash2, Plus, FileText, AlertTriangle, ChevronDown, ChevronRight, Pencil } from "lucide-react";
import { copyToClipboard } from "../../utils/clipboard";
import ErrorBanner from "../ErrorBanner";
import { useConnection } from "../../App";
import { fetchComponentDataByKeyspace, executePredefined } from "../../api";
import PREDEFINED_QUERIES from "../../data/predefinedQueries";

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

function flattenObjectEntries(obj, prefix = "") {
  const items = [];

  function walk(value, currentPrefix) {
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      Object.entries(value).forEach(([key, child]) => {
        const nextKey = currentPrefix ? `${currentPrefix}.${key}` : key;
        walk(child, nextKey);
      });
      return;
    }
    items.push([currentPrefix, value]);
  }

  walk(obj, prefix);
  return items.filter(([key]) => key);
}

function toTitleWords(value) {
  return String(value || "")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, ch => ch.toUpperCase());
}

function getDefaultSectionMessage(componentName) {
  const normalized = toTitleWords(componentName) || "Component";
  return `${normalized} Section Should not be blank.`;
}

function getAlphabetSuffix(index) {
  // Converts 0->A, 1->B, ..., 25->Z, 26->AA, 27->AB, ..., 51->AZ, 52->BA, ..., 701->ZZ, 702->AAA, etc.
  let result = "";
  let num = index;
  const base = 26;
  
  // Determine how many letters we need
  let length = 1;
  let totalUpToLength = 0;
  while (totalUpToLength + Math.pow(base, length) <= num) {
    totalUpToLength += Math.pow(base, length);
    length++;
  }
  
  // Position within this length group
  num -= totalUpToLength;
  
  // Convert to base-26
  for (let i = 0; i < length; i++) {
    result = String.fromCharCode(65 + (num % base)) + result;
    num = Math.floor(num / base);
  }
  
  return result;
}

function formatRulesWithoutOuterBraces(rules) {
  if (!rules || typeof rules !== "object") return "";
  const entries = Object.entries(rules);
  return entries
    .map(([ruleKey, ruleValue]) => `"${ruleKey}": ${JSON.stringify(ruleValue, null, 2)}`)
    .join(",\n");
}

function buildRuleSetFromRules(rules) {
  if (!rules || typeof rules !== "object") return { ruleSets: { submit: [] } };
  const actionableRuleKeys = Object.entries(rules)
    .filter(([, rule]) => rule && typeof rule === "object" && rule.action)
    .map(([ruleKey]) => ruleKey);
  return {
    ruleSets: {
      submit: actionableRuleKeys
    }
  };
}

export function buildRuleBuilderOperations(rules, { componentLib, componentName, componentVer, templateId, customFilter }) {
  if (!rules || !Object.keys(rules).length) throw new Error("Generate at least one rule first.");
  if (!componentLib.trim() || !componentName.trim() || !componentVer.trim()) {
    throw new Error("Component library, name and version are required for the bulk filter.");
  }

  const scope = [];
  if (templateId.trim()) {
    const ids = templateId.split(/[,\n]+/).map(id => id.trim()).filter(Boolean);
    if (!ids.length) throw new Error("Enter valid template IDs or leave the field empty for bulk matching.");
    scope.push({ template_id: ids.length === 1 ? ids[0] : { $in: ids } });
  }
  if (customFilter.trim()) {
    let parsed;
    try {
      parsed = JSON.parse(customFilter);
    } catch (err) {
      throw new Error(`Invalid custom filter JSON: ${err.message}`);
    }
    if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
      throw new Error("Custom filter must be a JSON object.");
    }
    scope.push(parsed);
  }

  const lib = componentLib.trim();
  const cid = componentName.trim();
  const ver = componentVer.trim().replace(/_/g, ".");
  const ruleQuery = PREDEFINED_QUERIES.find(query => query.id === "add-rules");
  const ruleSetQuery = PREDEFINED_QUERIES.find(query => query.id === "add-ruleset-submit");
  const narrow = op => ({ ...op, filter: scope.length ? { $and: [op.filter, ...scope] } : op.filter });
  const ruleOps = Object.entries(rules).map(([key, value]) => {
    if (!key || key.includes(".") || key.includes(",") || key.startsWith("$")) throw new Error(`Invalid rule key: ${key}`);
    return narrow(ruleQuery.buildOperations({ lib, cid, ver, rules: JSON.stringify({ [key]: value }) })[0]);
  });
  const submitKeys = buildRuleSetFromRules(rules).ruleSets.submit;
  const ruleSetOps = submitKeys.length
    ? ruleSetQuery.buildOperations({ cid, ver, initField: "", ruleKeys: submitKeys.join(",") })
        .map(op => narrow({ ...op, filter: { $and: [op.filter, { co: { $elemMatch: { lib, cid, ver } } }] } }))
    : [];
  return { ruleOps, ruleSetOps, submitKeys };
}

function formatRuleBuilderQuery(operations, collection) {
  return operations.map(op => `db.getCollection(${JSON.stringify(collection)}).updateMany(\n${JSON.stringify(op.filter, null, 2)},\n${JSON.stringify(op.update, null, 2)}\n);`).join("\n\n");
}

export default function RuleBuilder() {
  const { connection } = useConnection();
  const [inputJson, setInputJson] = useState("{}");
  const [parsedJson, setParsedJson] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedRuleSet, setCopiedRuleSet] = useState(false);
  const [componentName, setComponentName] = useState("");
  const [componentLib, setComponentLib] = useState("clskldcmn");
  const [componentVer, setComponentVer] = useState("1_0");
  const [ruleNumber, setRuleNumber] = useState(1);
  const [keyspaceId, setKeyspaceId] = useState("");
  const [orgId, setOrgId] = useState("");
  const [isLoadingByKeyspace, setIsLoadingByKeyspace] = useState(false);
  const [generatedRules, setGeneratedRules] = useState(null);
  const [templateId, setTemplateId] = useState("");
  const [customFilter, setCustomFilter] = useState("");
  const [templateError, setTemplateError] = useState("");
  const [templateSuccess, setTemplateSuccess] = useState("");
  const [applyingOperation, setApplyingOperation] = useState("");
  const [copiedQuery, setCopiedQuery] = useState("");
  const [ruleAction, setRuleAction] = useState({
    print: { message: getDefaultSectionMessage(""), fieldInfo: "", printType: "error" }
  });
  const [editingRuleKey, setEditingRuleKey] = useState(null);
  const [editRuleKeyDraft, setEditRuleKeyDraft] = useState("");
  const [ruleKeyError, setRuleKeyError] = useState("");

  // Parse input - accepts both JSON and JS object notation
  function handleParse() {
    setError("");
    let parsed;
    try {
      // First try standard JSON.parse
      parsed = JSON.parse(inputJson);
    } catch {
      // If that fails, try to convert JS object notation to JSON
      // Handle patterns like {a:""}, {a:''}, {a:value}
      try {
        let fixed = inputJson.trim();
        // Remove trailing semicolons
        fixed = fixed.replace(/;+$/, '');
        // Wrap unquoted keys in double quotes
        // Match keys that are not already quoted: word characters followed by colon
        fixed = fixed.replace(/([{,]\s*)([a-zA-Z_$][a-zA-Z0-9_$]*)\s*:/g, '$1"$2":');
        // Convert single quotes to double quotes (simple cases)
        fixed = fixed.replace(/'([^']*)'/g, '"$1"');
        // Handle unquoted string values (simplistic approach)
        // This is a basic conversion - may not handle all edge cases
        parsed = JSON.parse(fixed);
      } catch (err2) {
        throw new Error("Invalid JSON or JS object. Please check syntax.");
      }
    }
    try {
      if (typeof parsed !== "object" || parsed === null) {
        throw new Error("Input must be an object");
      }
      setParsedJson(parsed);
      const comp = componentName.trim() || "Component";
      const lib = componentLib.trim() || "clskldcmn";
      const ver = componentVer.trim() || "1_0";
      const fields = flattenObjectEntries(parsed);
      const defaultMessage = getDefaultSectionMessage(comp);
      
      // Helper to get operator and value based on type
      function getOperatorAndValue(val) {
        if (typeof val === "boolean") {
          return { op: "NEQ", value: "true" };
        }
        return { op: "EQ", value: "" };
      }
      
      // Generate rules based on field count
      const rules = {};
      const ruleNum = ruleNumber;
      const masterKey = `com#${comp}#rule${ruleNum}`;
      
      if (fields.length === 1) {
        // Single field - single rule
        const [key, value] = fields[0];
        const { op, value: ruleValue } = getOperatorAndValue(value);
        rules[masterKey] = {
          eval: [op, `_.${lib}_${comp}_${ver}.${key}`, ruleValue],
          action: {
            print: {
              message: defaultMessage,
              fieldInfo: "",
              printType: "error"
            }
          }
        };
      } else {
        // Multiple fields - master rule with AND + sub-rules
        const subRuleKeys = [];
        fields.forEach(([key, value], index) => {
          const suffix = getAlphabetSuffix(index); // A, B, ..., Z, AA, AB, ..., ZZ, AAA, ...
          const subKey = `com#${comp}#rule${ruleNum}${suffix}`;
          subRuleKeys.push(`out.${subKey}`);
          const { op, value: ruleValue } = getOperatorAndValue(value);
          rules[subKey] = {
            eval: [op, `_.${lib}_${comp}_${ver}.${key}`, ruleValue]
          };
        });
        
        // Master rule
        rules[masterKey] = {
          eval: ["AND", ...subRuleKeys],
          action: {
            print: {
              message: defaultMessage,
              fieldInfo: "",
              printType: "error"
            }
          }
        };
      }
      
      setGeneratedRules(rules);
      setRuleAction({
        print: {
          message: defaultMessage,
          fieldInfo: "",
          printType: "error"
        }
      });
    } catch (err) {
      setError("Invalid JSON: " + err.message);
      setParsedJson(null);
    }
  }

  // Flatten object to list of key-value pairs for display
  const flattenedItems = useMemo(() => {
    if (!parsedJson) return [];
    return flattenObjectEntries(parsedJson).map(([key, value]) => ({ key, value, path: key }));
  }, [parsedJson]);


  // Copy generated rules
  function handleCopyRule() {
    if (!generatedRules) return;
    copyToClipboard(formatRulesWithoutOuterBraces(generatedRules));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleCopyRuleSet() {
    if (!generatedRules) return;
    const generatedRuleSet = buildRuleSetFromRules(generatedRules);
    copyToClipboard(JSON.stringify(generatedRuleSet, null, 2));
    setCopiedRuleSet(true);
    setTimeout(() => setCopiedRuleSet(false), 2000);
  }

  const generatedOperations = useMemo(() => {
    if (!generatedRules) return null;
    try {
      return buildRuleBuilderOperations(generatedRules, { componentLib, componentName, componentVer, templateId, customFilter });
    } catch (err) {
      return { error: err.message };
    }
  }, [generatedRules, componentLib, componentName, componentVer, templateId, customFilter]);

  async function handleCopyQuery(kind, operations) {
    try {
      await copyToClipboard(formatRuleBuilderQuery(operations, connection.collection || "knd_templates"));
      setCopiedQuery(kind);
      setTimeout(() => setCopiedQuery(""), 2000);
    } catch (err) {
      setTemplateError(err.message || "Failed to copy query.");
    }
  }

  async function handleExecuteOperations(kind) {
    if (!generatedOperations || generatedOperations.error || applyingOperation) return;
    const { ruleOps, ruleSetOps } = generatedOperations;
    const operations = kind === "rules" ? ruleOps : kind === "ruleset" ? ruleSetOps : [...ruleOps, ...ruleSetOps];
    if (!operations.length) return;
    const target = templateId.trim() || "all matching templates";
    if (!window.confirm(`Execute ${kind === "both" ? "Add Rules and Add RuleSet" : kind === "rules" ? "Add Rules" : "Add RuleSet"} for ${target}? This will run ${operations.length} updateMany operation(s).`)) return;

    setTemplateError("");
    setTemplateSuccess("");
    setApplyingOperation(kind);
    try {
      const result = await executePredefined({ ...connection, operations });
      const matched = result.results.reduce((sum, item) => sum + (item.matchedCount || 0), 0);
      const modified = result.results.reduce((sum, item) => sum + (item.modifiedCount || 0), 0);
      setTemplateSuccess(`${operations.length} operation(s) completed. Matched: ${matched}, modified: ${modified}. Counts are per operation and may include the same template more than once.`);
    } catch (err) {
      setTemplateError(`${err.message || "Failed to execute query."} Earlier operations may already have been applied.`);
    } finally {
      setApplyingOperation("");
    }
  }

  async function handleLoadFromKeyspace() {
    if (!keyspaceId.trim()) {
      setError("keyspace_id is required.");
      return;
    }
    if (!orgId.trim()) {
      setError("org_id is required.");
      return;
    }
    if (!componentName.trim()) {
      setError("Component Name is required to load component data.");
      return;
    }

    setError("");
    setIsLoadingByKeyspace(true);
    try {
      const result = await fetchComponentDataByKeyspace({
        uri: connection.uri,
        keyspaceId: keyspaceId.trim(),
        orgId: orgId.trim(),
        componentName: componentName.trim(),
        componentLib: componentLib.trim() || "clskldcmn",
        componentVer: componentVer.trim() || "1_0",
      });

      const payload = result.data && typeof result.data === "object" ? result.data : {};
      setInputJson(JSON.stringify(payload, null, 2));
      setParsedJson(null);
      setGeneratedRules(null);
    } catch (err) {
      setError(err.message || "Failed to load data by keyspace/org.");
    } finally {
      setIsLoadingByKeyspace(false);
    }
  }
  
  // Update rule action
  function updateRuleAction(field, value) {
    setRuleAction(prev => ({
      ...prev,
      print: { ...prev.print, [field]: value }
    }));
  }

  function renameRule(oldKey, newKey) {
    setRuleKeyError("");
    const trimmed = newKey.trim();
    if (!trimmed) {
      setRuleKeyError("Rule key cannot be empty.");
      return;
    }
    if (trimmed === oldKey) {
      setEditingRuleKey(null);
      setEditRuleKeyDraft("");
      return;
    }
    setGeneratedRules(prev => {
      if (!prev || !prev[oldKey]) return prev;
      if (prev[trimmed]) {
        setRuleKeyError(`Rule key "${trimmed}" already exists.`);
        return prev;
      }
      const updated = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (k === oldKey) {
          updated[trimmed] = v;
        } else {
          const ruleCopy = { ...v };
          if (Array.isArray(ruleCopy.eval)) {
            ruleCopy.eval = ruleCopy.eval.map(arg =>
              typeof arg === "string" && arg === `out.${oldKey}`
                ? `out.${trimmed}`
                : arg
            );
          }
          updated[k] = ruleCopy;
        }
      });
      return updated;
    });
    setEditingRuleKey(null);
    setEditRuleKeyDraft("");
  }
  
  // Regenerate rules when action changes
  useMemo(() => {
    if (!parsedJson || !generatedRules) return;
    const comp = componentName.trim() || "Component";
    const ruleNum = ruleNumber;
    const masterKey = `com#${comp}#rule${ruleNum}`;
    
    // Update master rule action only
    setGeneratedRules(prev => {
      if (!prev) return null;
      const updated = { ...prev };
      if (updated[masterKey]) {
        updated[masterKey] = {
          ...updated[masterKey],
          action: ruleAction
        };
      }
      return updated;
    });
  }, [ruleAction, parsedJson, componentName, ruleNumber]);

  // Clear all
  function handleClear() {
    setInputJson("{}");
    setParsedJson(null);
    setError("");
    setComponentName("");
    setComponentLib("clskldcmn");
    setComponentVer("1_0");
    setRuleNumber(1);
    setGeneratedRules(null);
    setTemplateId("");
    setCustomFilter("");
    setTemplateError("");
    setTemplateSuccess("");
    setCopiedQuery("");
    setRuleAction({ print: { message: "", fieldInfo: "", printType: "error" } });
    setEditingRuleKey(null);
    setEditRuleKeyDraft("");
    setRuleKeyError("");
    setCopied(false);
    setCopiedRuleSet(false);
  }

  return (
    <div className="space-y-6">
      {/* Input Section */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" /> Input JSON
          </h3>
          <button
            onClick={handleClear}
            className="flex items-center gap-1 px-3 py-1.5 text-xs bg-red-50 text-red-700 rounded-lg border border-red-200 hover:bg-red-100 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
        {/* Component Configuration */}
        <div className="grid grid-cols-4 gap-3 mb-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Component Name</label>
            <input
              type="text"
              value={componentName}
              onChange={e => setComponentName(e.target.value)}
              placeholder="e.g., VitalSigns"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Library (lib)</label>
            <input
              type="text"
              value={componentLib}
              onChange={e => setComponentLib(e.target.value)}
              placeholder="clskldcmn"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Version (ver)</label>
            <input
              type="text"
              value={componentVer}
              onChange={e => setComponentVer(e.target.value)}
              placeholder="1_0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Rule Number</label>
            <input
              type="number"
              min="1"
              value={ruleNumber}
              onChange={e => setRuleNumber(parseInt(e.target.value) || 1)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
        </div>
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-semibold text-blue-900 mb-2">keyspace_id</label>
              <input
                type="text"
                value={keyspaceId}
                onChange={e => setKeyspaceId(e.target.value)}
                placeholder="01KNNWDBZCY4XWNQCQJRED3BBC"
                className="w-full px-3 py-2 border border-blue-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-blue-900 mb-2">org_id (last digits)</label>
              <input
                type="text"
                value={orgId}
                onChange={e => setOrgId(e.target.value)}
                placeholder="1106014"
                className="w-full px-3 py-2 border border-blue-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </div>
            <div className="flex items-end">
              <button
                onClick={handleLoadFromKeyspace}
                disabled={isLoadingByKeyspace}
                className="w-full px-4 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {isLoadingByKeyspace ? "Loading..." : "Add Through keyspace_id + org_id"}
              </button>
            </div>
          </div>
          <p className="text-xs text-blue-800 mt-2">
            Loads component data from <code>wrk-cdp_docs_ds-&lt;org_id&gt;.knd_form</code> by
            <code> keyspace_id</code> and current component path (<code>lib_name_ver</code>), then fills Input JSON with <code>d</code> (excluding <code>ts</code> and <code>CollectionKey</code>).
          </p>
        </div>
        <div className="text-xs text-gray-500 mb-4">
          Path: <code className="bg-gray-100 px-1 rounded">_.{componentLib || "clskldcmn"}_{componentName || "Component"}_{componentVer || "1_0"}.field</code>
        </div>
        <textarea
          value={inputJson}
          onChange={e => setInputJson(e.target.value)}
          placeholder='Paste JSON or JS object here, e.g.:\nJSON: { "patientName": "John Doe", "age": 45 }\nJS:   { patientName: "", age: 45, active: true }'
          rows={8}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-none"
        />
        <div className="mt-3 flex gap-3">
          <button
            onClick={handleParse}
            disabled={!inputJson.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <Plus className="w-4 h-4" /> Parse JSON
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      {/* Parsed Items Display */}
      {parsedJson && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Parsed Items (Row-wise)</h3>
          <div className="overflow-auto max-h-96">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10">
                <tr className="bg-gray-100">
                  <th className="px-4 py-2 text-left text-xs font-bold text-gray-600 uppercase w-12">#</th>
                  <th className="px-4 py-2 text-left text-xs font-bold text-gray-600 uppercase">Key/Path</th>
                  <th className="px-4 py-2 text-left text-xs font-bold text-gray-600 uppercase">Value</th>
                  <th className="px-4 py-2 text-left text-xs font-bold text-gray-600 uppercase w-32">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {flattenedItems.map((item, index) => (
                  <tr key={index} className="hover:bg-emerald-50/50">
                    <td className="px-4 py-2 text-gray-400">{index + 1}</td>
                    <td className="px-4 py-2 font-mono text-xs text-gray-800">{item.key}</td>
                    <td className="px-4 py-2 font-mono text-xs text-gray-600 max-w-xs truncate" title={typeof item.value === "object" ? JSON.stringify(item.value) : String(item.value)}>
                      {item.value === null ? (
                        <span className="text-gray-400 italic">null</span>
                      ) : typeof item.value === "object" ? (
                        <span className="text-blue-600">{JSON.stringify(item.value).slice(0, 50)}...</span>
                      ) : typeof item.value === "boolean" ? (
                        <span className="text-purple-600">{String(item.value)}</span>
                      ) : typeof item.value === "number" ? (
                        <span className="text-amber-600">{item.value}</span>
                      ) : (
                        String(item.value)
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <span className="inline-flex px-2 py-0.5 text-[10px] font-medium rounded-full bg-gray-100 text-gray-700">
                        {item.value === null ? "null" : Array.isArray(item.value) ? "array" : typeof item.value}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Rule Configuration */}
      {parsedJson && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Rule Configuration</h3>
          
          <div className="mb-4 p-3 bg-emerald-50 rounded-lg border border-emerald-200">
            <p className="text-xs text-emerald-800">
              <strong>Auto-generated rules:</strong><br/>
              {Object.keys(parsedJson).length === 1 ? (
                <>Single field → 1 rule with <code>["EQ", "path", "value"]</code></>
              ) : (
                <>{Object.keys(parsedJson).length} fields → Master rule with <code>["AND", "out.com#...#rule1A", ...]</code> + sub-rules</>
              )}
            </p>
          </div>

          {/* Action Configuration */}
          <div className="mb-4">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Action Configuration</label>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Message</label>
                <input
                  type="text"
                  value={ruleAction.print?.message || ""}
                  onChange={e => setRuleAction(prev => ({
                    ...prev,
                    print: { ...prev.print, message: e.target.value }
                  }))}
                  placeholder="Validation failed message"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Field Info</label>
                  <input
                    type="text"
                    value={ruleAction.print?.fieldInfo || ""}
                    onChange={e => setRuleAction(prev => ({
                      ...prev,
                      print: { ...prev.print, fieldInfo: e.target.value }
                    }))}
                    placeholder="Field reference"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Print Type</label>
                  <select
                    value={ruleAction.print?.printType || "error"}
                    onChange={e => setRuleAction(prev => ({
                      ...prev,
                      print: { ...prev.print, printType: e.target.value }
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
                  >
                    <option value="error">Error</option>
                    <option value="warning">Warning</option>
                    <option value="info">Info</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Generated Rules — Inline Editor */}
          {generatedRules && (
            <div className="mt-6">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-semibold text-gray-700">
                  Generated Rules ({Object.keys(generatedRules).length}) — Edit Below
                </h4>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const baseName = `com#${componentName.trim() || "Component"}#rule`;
                      let num = Object.keys(generatedRules).length + 1;
                      let key = `${baseName}${num}`;
                      while (generatedRules[key]) { num++; key = `${baseName}${num}`; }
                      setGeneratedRules(prev => ({
                        ...prev,
                        [key]: { eval: ["EQ", "", ""] }
                      }));
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors"
                  >
                    <Plus className="w-3 h-3" /> Add Rule
                  </button>
                  <button
                    onClick={handleCopyRule}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copied ? "Copied!" : "Copy All Rules"}
                  </button>
                </div>
              </div>

              {ruleKeyError && (
                <div className="mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">
                  {ruleKeyError}
                </div>
              )}

              {/* Interactive Rule Editor */}
              <div className="space-y-3 mb-4">
                {Object.entries(generatedRules).map(([ruleKey, rule]) => {
                  const evalArr = rule.eval || [];
                  const evalOp = evalArr[0] || "EQ";
                  const hasAction = !!(rule.action);
                  const isLogic = LOGIC_OPERATORS.includes(evalOp);

                  function updateOp(newOp) {
                    setGeneratedRules(prev => {
                      const copy = { ...prev };
                      const r = { ...copy[ruleKey] };
                      const arr = [...(r.eval || [])];
                      arr[0] = newOp;
                      r.eval = arr;
                      copy[ruleKey] = r;
                      return copy;
                    });
                  }

                  function updateVal(idx, val) {
                    setGeneratedRules(prev => {
                      const copy = { ...prev };
                      const r = { ...copy[ruleKey] };
                      const arr = [...(r.eval || [])];
                      arr[idx] = val;
                      r.eval = arr;
                      copy[ruleKey] = r;
                      return copy;
                    });
                  }

                  function addEntry() {
                    setGeneratedRules(prev => {
                      const copy = { ...prev };
                      const r = { ...copy[ruleKey] };
                      r.eval = [...(r.eval || []), ""];
                      copy[ruleKey] = r;
                      return copy;
                    });
                  }

                  function removeEntry(idx) {
                    setGeneratedRules(prev => {
                      const copy = { ...prev };
                      const r = { ...copy[ruleKey] };
                      const arr = [...(r.eval || [])];
                      arr.splice(idx, 1);
                      r.eval = arr;
                      copy[ruleKey] = r;
                      return copy;
                    });
                  }

                  function toggleAction() {
                    setGeneratedRules(prev => {
                      const copy = { ...prev };
                      const r = { ...copy[ruleKey] };
                      if (r.action) {
                        delete r.action;
                      } else {
                        r.action = { print: { message: "", fieldInfo: "", printType: "error" } };
                      }
                      copy[ruleKey] = r;
                      return copy;
                    });
                  }

                  function updateActionField(field, val) {
                    setGeneratedRules(prev => {
                      const copy = { ...prev };
                      const r = { ...copy[ruleKey] };
                      if (!r.action) r.action = { print: { message: "", fieldInfo: "", printType: "error" } };
                      r.action = { ...r.action, print: { ...r.action.print, [field]: val } };
                      copy[ruleKey] = r;
                      return copy;
                    });
                  }

                  function deleteThisRule() {
                    setGeneratedRules(prev => {
                      const copy = { ...prev };
                      delete copy[ruleKey];
                      return copy;
                    });
                  }

                  const isEditingKey = editingRuleKey === ruleKey;

                  return (
                    <div key={ruleKey} className="rounded-lg border border-gray-200 bg-gray-50/50 overflow-hidden">
                      {/* Rule header */}
                      <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-gray-100 gap-3">
                        {isEditingKey ? (
                          <div className="flex-1 flex items-center gap-2">
                            <input
                              type="text"
                              value={editRuleKeyDraft}
                              onChange={e => setEditRuleKeyDraft(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === "Enter") renameRule(ruleKey, editRuleKeyDraft);
                                if (e.key === "Escape") { setEditingRuleKey(null); setEditRuleKeyDraft(""); setRuleKeyError(""); }
                              }}
                              className="flex-1 px-2 py-1 border border-emerald-300 rounded-md font-mono text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                              autoFocus
                            />
                            <button
                              onClick={() => renameRule(ruleKey, editRuleKeyDraft)}
                              className="text-[10px] px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md hover:bg-emerald-100 font-semibold"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => { setEditingRuleKey(null); setEditRuleKeyDraft(""); setRuleKeyError(""); }}
                              className="text-[10px] px-2 py-1 bg-gray-50 text-gray-600 border border-gray-200 rounded-md hover:bg-gray-100 font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="font-mono text-xs font-semibold text-gray-800 truncate">{ruleKey}</span>
                            <button
                              onClick={() => { setEditingRuleKey(ruleKey); setEditRuleKeyDraft(ruleKey); setRuleKeyError(""); }}
                              className="p-1 text-gray-300 hover:text-emerald-600 shrink-0"
                              title="Edit rule name"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`px-2 py-0.5 text-[10px] rounded-full font-bold border ${evalBadgeClass(evalOp)}`}>{evalOp}</span>
                          {hasAction && <span className="px-2 py-0.5 text-[10px] rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">action</span>}
                          <button onClick={deleteThisRule} className="p-1 text-gray-300 hover:text-red-600" title="Delete rule">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="px-4 py-3 space-y-3">
                        {/* Operator selector */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Operator</label>
                          <div className="flex flex-wrap gap-1.5">
                            {EVAL_OPERATORS.map(op => (
                              <button
                                key={op}
                                onClick={() => updateOp(op)}
                                className={`px-2.5 py-1 text-[10px] font-bold rounded-md border transition-colors ${
                                  evalOp === op ? evalBadgeClass(op) : "bg-white border-gray-200 text-gray-400 hover:bg-gray-50"
                                }`}
                              >
                                {op}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Eval values */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                            Eval Values {isLogic && <span className="font-normal normal-case text-gray-400">(rule references)</span>}
                          </label>
                          <div className="space-y-1.5">
                            {evalArr.slice(1).map((val, vi) => (
                              <div key={vi} className="flex items-center gap-1.5">
                                <span className="text-[10px] text-gray-400 w-4 text-right">{vi + 1}.</span>
                                <input
                                  type="text"
                                  value={val}
                                  onChange={e => updateVal(vi + 1, e.target.value)}
                                  className="flex-1 px-2.5 py-1.5 border border-gray-200 rounded-md font-mono text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                                  placeholder={isLogic ? "out.com#Component#rule1A" : "_.lib_Component_ver.field"}
                                />
                                {evalArr.length > 2 && (
                                  <button onClick={() => removeEntry(vi + 1)} className="p-0.5 text-gray-300 hover:text-red-500">
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            ))}
                            <button onClick={addEntry} className="text-[10px] text-blue-600 hover:text-blue-800 flex items-center gap-0.5 ml-5">
                              <Plus className="w-3 h-3" /> add entry
                            </button>
                          </div>
                        </div>

                        {/* Action toggle + inline editor */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[10px] font-bold text-gray-500 uppercase">Action</label>
                            <button onClick={toggleAction} className={`text-[10px] px-2 py-0.5 rounded-md border transition-colors ${
                              hasAction ? "bg-red-50 text-red-600 border-red-200 hover:bg-red-100" : "bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100"
                            }`}>
                              {hasAction ? "Remove" : "+ Add Action"}
                            </button>
                          </div>
                          {hasAction && (
                            <div className="grid grid-cols-3 gap-2 bg-white p-2.5 rounded-md border border-gray-100">
                              <input
                                type="text"
                                value={rule.action?.print?.message || ""}
                                onChange={e => updateActionField("message", e.target.value)}
                                placeholder="Message"
                                className="col-span-2 px-2 py-1.5 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                              />
                              <select
                                value={rule.action?.print?.printType || "error"}
                                onChange={e => updateActionField("printType", e.target.value)}
                                className={`px-2 py-1.5 text-xs rounded border cursor-pointer outline-none font-medium ${
                                  (rule.action?.print?.printType || "error") === "error" ? "bg-red-50 text-red-700 border-red-200" :
                                  rule.action?.print?.printType === "warning" ? "bg-amber-50 text-amber-700 border-amber-200" :
                                  "bg-blue-50 text-blue-700 border-blue-200"
                                }`}
                              >
                                {PRINT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                              </select>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Raw JSON Preview (collapsible) */}
              <details className="rounded-lg overflow-hidden border border-gray-200">
                <summary className="px-4 py-2.5 bg-gray-50 text-xs font-semibold text-gray-600 cursor-pointer hover:bg-gray-100 transition-colors select-none">
                  Raw JSON Preview
                </summary>
                <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-80 whitespace-pre-wrap">
                  {formatRulesWithoutOuterBraces(generatedRules)}
                </pre>
              </details>
            </div>
          )}

          {/* Generated RuleSet Preview */}
          {generatedRules && (
            <div className="mt-6">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-semibold text-gray-700">
                  Generated RuleSet
                </h4>
                <button
                  onClick={handleCopyRuleSet}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors"
                >
                  {copiedRuleSet ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedRuleSet ? "Copied!" : "Copy RuleSet"}
                </button>
              </div>
              <div className="rounded-lg overflow-hidden border border-gray-200">
                <pre className="p-4 bg-gray-900 text-blue-300 text-xs overflow-auto max-h-80 whitespace-pre-wrap">
                  {JSON.stringify(buildRuleSetFromRules(generatedRules), null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* Update To Template */}
          {generatedRules && (
            <div className="mt-6 space-y-4">
              <h4 className="text-sm font-semibold text-gray-700">Add Rules & RuleSet — Bulk DC</h4>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Template IDs (optional, comma-separated)</label>
                <input
                  type="text"
                  value={templateId}
                  onChange={e => {
                    setTemplateId(e.target.value);
                    setTemplateError("");
                    setTemplateSuccess("");
                  }}
                  placeholder="e.g. 100000017, 100000018 — leave blank for all matching templates"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Additional custom filter (optional JSON object)</label>
                <textarea
                  value={customFilter}
                  onChange={e => {
                    setCustomFilter(e.target.value);
                    setTemplateError("");
                    setTemplateSuccess("");
                  }}
                  rows={3}
                  placeholder='{ "care_type": "Home Health" }'
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Filters narrow the component match (lib: {componentLib}, cid: {componentName}, ver: {componentVer.replace(/_/g, ".")}). Leave template IDs blank to update all matching templates. Add RuleSet follows the default query: it excludes test templates and requires ruleSets to exist.
                </p>
              </div>

              {generatedOperations?.error && <ErrorBanner message={generatedOperations.error} />}
              {templateError && <ErrorBanner message={templateError} />}
              {templateSuccess && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-sm px-3 py-2">
                  {templateSuccess}
                </div>
              )}

              {generatedOperations && !generatedOperations.error && (
                <>
                  {[
                    { kind: "rules", label: "Add Rules", operations: generatedOperations.ruleOps },
                    { kind: "ruleset", label: "Add RuleSet (submit)", operations: generatedOperations.ruleSetOps },
                  ].map(({ kind, label, operations }) => (
                    <div key={kind} className="rounded-lg overflow-hidden border border-gray-200">
                      <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-gray-700">{label} — Query Output ({operations.length} updateMany operation{operations.length === 1 ? "" : "s"})</span>
                        {operations.length > 0 && (
                          <div className="flex gap-3">
                            <button onClick={() => handleCopyQuery(kind, operations)} className="flex items-center gap-1 text-xs text-blue-700 hover:text-blue-800">
                              {copiedQuery === kind ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              {copiedQuery === kind ? "Copied" : "Copy Query"}
                            </button>
                            <button
                              onClick={() => handleExecuteOperations(kind)}
                              disabled={!!applyingOperation}
                              className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-800 disabled:opacity-50"
                            >
                              <Play className="w-3.5 h-3.5" /> {applyingOperation === kind ? "Executing..." : "Execute"}
                            </button>
                          </div>
                        )}
                      </div>
                      <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-80 whitespace-pre-wrap">
                        {operations.length ? formatRuleBuilderQuery(operations, connection.collection || "knd_templates") : "No rules with actions to add to ruleSets.submit."}
                      </pre>
                    </div>
                  ))}
                  {generatedOperations.ruleSetOps.length > 0 && (
                    <button
                      onClick={() => handleExecuteOperations("both")}
                      disabled={!!applyingOperation}
                      className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Play className="w-4 h-4" /> {applyingOperation === "both" ? "Executing..." : "Execute Both"}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tips */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
        <div className="flex items-start gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-amber-800">
            <p className="font-semibold mb-1">Tips:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>String fields → <code>["EQ", "_.lib_cid_ver.field", ""]</code></li>
              <li>Boolean fields → <code>["NEQ", "_.lib_cid_ver.field", "true"]</code></li>
              <li>Multiple fields → Master rule <code>["AND", ...]</code> + sub-rules (A, B, C...)</li>
              <li>Configure lib, ver, and component name for custom path: <code>_.{componentLib || "lib"}_{componentName || "cid"}_{componentVer || "ver"}.field</code></li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
