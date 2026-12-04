import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Send,
  Activity,
  Clock,
  Copy,
  Check,
  CheckCircle,
  AlertCircle,
  FilePenLine,
  Globe,
  KeyRound,
  Cookie,
  Braces,
  RotateCcw,
  Plus,
  Trash2,
  Settings,
  X,
  Download,
  Upload,
  Database,
  Loader2,
  FileUp,
  Maximize2,
  ArrowLeft,
  LogIn,
  ChevronDown,
  Eye,
  ListFilter,
} from "lucide-react";
import ErrorBanner from "../components/ErrorBanner";
import {
  executePostmanRequest,
  fireKndMetadataEvent,
  getDataCorrectionSettings,
  saveDataCorrectionSettings,
} from "../api";
import { copyToClipboard } from "../utils/clipboard";
import { buildKndBulkBody, buildStringifiedOutput, getItemId } from "../utils/jsonStringify";
import { markDuplicatesDeleted, DEFAULT_MATCH_FIELDS } from "../utils/dedupRecords";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const BODY_METHODS = new Set(["POST", "PUT", "PATCH"]);
const cardNeedsBody = (card) => BODY_METHODS.has(card.method) && !card.noBody;

const BODY_MODES = [
  { id: "none", label: "None" },
  { id: "raw", label: "Raw JSON" },
  { id: "stringify", label: "Stringify & Wrap" },
];

const ENVS = [
  { id: "working", label: "Working", suffix: ".working" },
  { id: "staging", label: "Staging", suffix: ".staging" },
  { id: "production", label: "Production", suffix: "" },
  { id: "other", label: "Other", suffix: null },
];

const TYPES = [
  { id: "live", label: "Live", suffix: "" },
  { id: "test", label: "Test", suffix: "-test" },
  { id: "training", label: "Training", suffix: "-trn" },
];

const DEFAULT_AGENCIES = [
  { name: "smhsc", orgId: "6014" },
  { name: "mjhs", orgId: "6003" },
  { name: "gold", orgId: "6005" },
  { name: "emg", orgId: "6019" },
  { name: "vna", orgId: "6011" },
  { name: "hgs", orgId: "6002" },
];

const DEFAULT_SETTINGS = {
  basePath: "/phx/api",
  agency: "smhsc",
  agencies: DEFAULT_AGENCIES,
  env: "production",
  envCustom: "",
  type: "live",
  authToken: "",
  cookie: "",
  loginUrl: "",
  loginBasic: "",
};

const DEFAULT_LOGIN_BASIC =
  "ZTEzeW44NmY3MjlmNjdmX2thbnRpbWVpZGVudGl0eV9jZGE6N0Y2NEY4MEFkQWQ2OTVCOTJBMjcyOThFOUM5ODc1NjIzMzNCNDZiZjk4OTM0MjMzWjI4MWVEQ0UxYTc4QkM2MA==";

function identityUrl({ env, envCustom }) {
  const host =
    env === "other" && envCustom
      ? `${envCustom.replace(/^\.+/, "")}.kantimehealth.net`
      : env === "production"
        ? "kantimehealth.net"
        : `${env}.kantimehealth.net`;
  return `https://${host}/identity/v2/accounts/token`;
}

// Backward compat: old saved settings stored agencies as plain strings
function normalizeSettings(s) {
  const agencies = (s.agencies || []).map((a) =>
    typeof a === "string"
      ? { name: a, orgId: DEFAULT_AGENCIES.find((d) => d.name === a)?.orgId || "" }
      : { name: a.name, orgId: a.orgId ? String(a.orgId) : "" }
  );
  return { ...DEFAULT_SETTINGS, ...s, agencies: agencies.length ? agencies : DEFAULT_AGENCIES };
}

// ─── UPDATE Chart: with vs without care period ──────────────────────────────
// With a care period (subDocPathParams has a value): POST charts/{admitId}/{field}
//   with the wrapper array as-is.
// Without: POST charts/{admitId}/fields/{field} with a single { jsonData }.
function resolveChartRequest(body) {
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    return { noCarePeriod: false, body };
  }
  const list = Array.isArray(parsed) ? parsed : [parsed];
  const hasCarePeriod = list.some(
    (w) => w && typeof w.subDocPathParams === "object" &&
      Object.values(w.subDocPathParams || {}).some((v) => String(v ?? "").trim())
  );
  if (hasCarePeriod) return { noCarePeriod: false, body };
  if (list.length !== 1 || typeof list[0]?.jsonData !== "string") {
    throw new Error(
      `Without a care period, UPDATE Chart sends a single { jsonData } object — the body has ${list.length} item${list.length === 1 ? "" : "s"}${list.length === 1 ? " without a jsonData string" : ""}. Add an EpisodeId (care period) or send one object.`
    );
  }
  return { noCarePeriod: true, body: JSON.stringify({ jsonData: list[0].jsonData }, null, 4) };
}

// ─── Per-agency login storage ───────────────────────────────────────────────
// Token + cookie are kept per agency/env/type in settings.credentials so
// switching agency and back reuses the earlier login.
function credKey(s) {
  const env = s.env === "other" ? `other:${(s.envCustom || "").trim()}` : s.env;
  return `${s.agency}|${env}|${s.type}`;
}

function storedCreds(s) {
  return s.credentials?.[credKey(s)] || null;
}

// Returns credentials map with `s`'s current authToken/cookie recorded under its key
function recordCreds(s) {
  const credentials = { ...(s.credentials || {}) };
  const authToken = (s.authToken || "").trim();
  const cookie = (s.cookie || "").trim();
  if (authToken || cookie) credentials[credKey(s)] = { authToken, cookie, savedAt: new Date().toISOString() };
  else delete credentials[credKey(s)];
  return credentials;
}

function orgPrefix(type) {
  return type === "test" ? "110" : type === "training" ? "220" : "";
}

function deriveOrgId({ agencies, agency, type }) {
  const found = (agencies || []).find((a) => a.name === agency);
  const base = found?.orgId ? String(found.orgId).trim() : "";
  return base ? `${orgPrefix(type)}${base}` : "";
}

const CARDS = [
  {
    id: "getChart",
    title: "GET Chart",
    method: "GET",
    icon: Download,
    path: "cdocp/v1/charts/{admitId}/{carePeriodId}/fields?n={field}",
    fields: [
      { key: "admitId", label: "Admit ID", placeholder: "15135" },
      // Optional — blank sends charts/{admitId}//fields?n=… (no care period)
      { key: "carePeriodId", label: "Care Period ID (optional)", placeholder: "6aaf87cb5b3cc68d7ed0b42d", optional: true },
      { key: "field", label: "Field (n)", placeholder: "allergies" },
    ],
    bulkPlaceholder:
      '[\n  "15135/6aaf87cb5b3cc68d7ed0b42d/allergies",\n  "15135//client_notes"\n]\n\nor\n\n[\n  { "admitId": "15135", "carePeriodId": "6aaf...", "field": "allergies" },\n  { "admitId": "15135", "field": "client_notes" }\n]\n\n(carePeriodId is optional)',
    color: "emerald",
  },
  {
    id: "updateChart",
    title: "UPDATE Chart",
    method: "POST",
    icon: Upload,
    path: "cdocp/v1/charts/{admitId}/{field}",
    // Used when the body has no care period (no subDocPathParams value)
    noCarePeriodPath: "cdocp/v1/charts/{admitId}/fields/{field}",
    fields: [
      { key: "admitId", label: "Admit ID", placeholder: "15135" },
      { key: "field", label: "Field name", placeholder: "allergies" },
    ],
    bulkPlaceholder:
      '[\n  "15135/allergies"\n]\n\nor\n\n[\n  { "admitId": "15135", "field": "allergies", "body": {...} }\n]',
    color: "amber",
  },
  {
    id: "getKnd",
    title: "GET KND",
    method: "GET",
    icon: Download,
    path: "cdocp/v1/{id}/docs",
    placeholder: "Keyspace ID",
    color: "emerald",
  },
  {
    id: "updateKnd",
    title: "UPDATE KND",
    method: "PUT",
    icon: Upload,
    path: "syncp/v1/knd/{id}/comps",
    placeholder: "Keyspace ID",
    bulkPlaceholder: '[\n  { "id": "ID1", "d": { "CollectionKey": "ID1.component_key" } }\n]\n\nor\n\n[\n  { "k": "ID1.component_key", "d": { "CollectionKey": "ID1.component_key" } }\n]\n\nor\n\n[\n  { "keyspace_id": "ID1", "d": { "CollectionKey": "ID1.component_key" } }\n]\n\nor\n\n[\n  { "collectionKey": "ID1.component_key", "jsonData": "{...}" }\n]',
    color: "amber",
  },
  {
    id: "kndMetadataEvent",
    title: "UPDATE _meta (KND event)",
    method: "POST",
    icon: Upload,
    path: "cmply/v2/knd/{id}",
    color: "amber",
  },
  {
    id: "fireKndEvent",
    title: "Fire KND Event",
    method: "POST",
    icon: Send,
    path: "cmply/v2/knd/{id}",
    placeholder: "Keyspace ID",
    bulkPlaceholder: '[\n  "01M66D40JNCKCKV4ZBFFTTQ8EH",\n  "01JXXXXXXXXXXXXXXXXXXXXX"\n]',
    color: "amber",
  },
  {
    id: "getKndTemplate",
    title: "GET KND Template",
    method: "GET",
    icon: Download,
    path: "cdocp/v1/knd-templates/{id}",
    placeholder: "Template ID (e.g. 100000749)",
    bulkPlaceholder:
      '[\n  "100000749",\n  "100000664"\n]\n\nor\n\n[\n  { "id": "100000749" },\n  { "templateId": "100000664" }\n]',
    color: "emerald",
  },
  {
    id: "getPicklist",
    title: "GET Picklist",
    method: "GET",
    icon: Download,
    path: "support/v2/lib/{orgId}/pick-list?name={id}",
    placeholder: "Picklist name (e.g. dosageForm)",
    color: "emerald",
  },
  {
    id: "updatePicklist",
    title: "ADD/UPDATE Picklist",
    method: "POST",
    icon: Upload,
    path: "support/pick-list/{id}",
    placeholder: "Picklist name (e.g. dosageForm)",
    color: "amber",
  },
  {
    id: "setClientSign",
    title: "Subform Template Client Sign",
    method: "PUT",
    icon: FilePenLine,
    path: "ccp/v2/{orgId}/subforms-templates/{id}/enable-client-sign?enableClientSign={enableClientSign}",
    placeholder: "Subform template ID",
    bulkPlaceholder: '["100000152", "100000387"]\n\nor\n\n[{ "id": "100000152" }, { "id": "100000387" }]',
    noBody: true,
    color: "amber",
  },
  {
    id: "extDepends",
    title: "Add/Remove edeps (KND Template)",
    method: "POST",
    icon: FilePenLine,
    path: "cdocp/v1/knd-templates/{id}/ext-depends",
    removePath: "cdocp/v1/knd-templates/{id}/ext-depends/{res}",
    fields: [
      { key: "id", label: "Template ID", placeholder: "100000476" },
      { key: "res", label: "Resource (res)", placeholder: "chart" },
      { key: "data", label: "Data keys — comma-separated (Add only)", placeholder: "address,care_team,orders", optional: true },
    ],
    bulkPlaceholder:
      'Remove:\n[\n  "100000476/chart",\n  "100000987/chart"\n]\n\nAdd:\n[\n  { "id": "100000476", "res": "chart", "data": "address,care_team,orders" },\n  { "id": "100000987", "res": "chart", "data": "meds,orders" }\n]',
    noBody: true,
    rawBodyOnly: true,
    color: "amber",
  },
  {
    id: "updateRule",
    title: "UPDATE Rule (KND Template)",
    method: "POST",
    icon: FilePenLine,
    path: "cdocp/v1/knd-templates/{id}/rules",
    placeholder: "Template ID (e.g. 100000664)",
    bulkPlaceholder:
      '[\n  "100000664",\n  "100000987"\n]\n\nor\n\n[\n  { "id": "100000664", "body": { "ruleId": "com#X#rule1", "ruleDefination": { "eval": ["..."] } } }\n]',
    rawBodyOnly: true,
    color: "amber",
  },
  {
    id: "updateRuleSet",
    title: "UPDATE Rule Set (KND Template)",
    method: "POST",
    icon: ListFilter,
    path: "cdocp/v1/knd-templates/{id}/rule-sets/{ruleSet}/rules",
    fields: [
      { key: "id", label: "Template ID", placeholder: "100000987" },
      { key: "ruleSet", label: "Rule Set", placeholder: "submit" },
      { key: "ruleId", label: "Rule ID (or paste body)", placeholder: "com#MedicationRecord#rule5EE", optional: true },
    ],
    bulkPlaceholder:
      '[\n  "100000987/submit/com#MedicationRecord#rule5EE"\n]\n\nor\n\n[\n  { "id": "100000987", "ruleSet": "submit", "ruleId": "com#MedicationRecord#rule5EE" }\n]\n\nor use Request Body / per-entry "body"',
    noBody: true,
    rawBodyOnly: true,
    color: "amber",
  },
];

const STORAGE_KEYS = {
  url: "dataCorrection.url",
  authToken: "dataCorrection.authToken",
  cookie: "dataCorrection.cookie",
};

function loadStored(key) {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function storeValue(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {}
}

function envSuffix({ env, envCustom }) {
  if (env === "other") {
    const custom = (envCustom || "").trim().replace(/^\.+/, "");
    return custom ? `.${custom}` : "";
  }
  return ENVS.find((e) => e.id === env)?.suffix ?? "";
}

function typeSuffix(type) {
  return TYPES.find((t) => t.id === type)?.suffix ?? "";
}

export function buildBaseUrl({ agency, env, envCustom, type, basePath }) {
  const a = (agency || "").trim() || "smhsc";
  const host = `${a}${typeSuffix(type)}${envSuffix({ env, envCustom })}.kantimehealth.net`;
  const bp = `/${(basePath || "/phx/api").replace(/^\/+|\/+$/g, "")}`;
  return `https://${host}${bp}`;
}

// ─── Bulk input parsing ─────────────────────────────────────────────────────
// Accepts: ["id1","id2"] | [{"id":"..."}] | [{"id":"...","body":{...}}]
// | [{collectionKey, jsonData}] (wrapper entries → per-item [wrapper] body,
// id derived from collectionKey minus last segment)

const ID_KEYS = ["id", "keyspace_id", "keyspaceId", "chartId", "docId", "documentId", "templateId", "template_id"];

const FIELD_ALIASES = {
  id: [...ID_KEYS, "collectionKey"],
  admitId: ["admitId", "admit_id", "admit"],
  carePeriodId: ["carePeriodId", "care_period_id", "careperiod", "care_period", "episodeId", "episode_id"],
  field: ["field", "n", "name", "fieldName", "section", "sectionKey"],
  res: ["res", "resource"],
  data: ["data", "keys", "depends"],
  ruleSet: ["ruleSet", "ruleSetName", "ruleset"],
  ruleId: ["ruleId", "rule_id", "rule", "ruleKey"],
};

function cardFields(card) {
  return card.fields || [{ key: "id", label: "ID", placeholder: card.placeholder }];
}

function deriveId(item) {
  if (typeof item === "string" || typeof item === "number") return String(item);
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  for (const k of ID_KEYS) {
    if (item[k] !== undefined && item[k] !== null && String(item[k]).trim()) return String(item[k]);
  }
  if (item.collectionKey) return String(item.collectionKey).replace(/\.[^.]+$/, "");
  return null;
}

function deriveParams(item, card) {
  const fields = cardFields(card);
  const params = {};
  if (typeof item === "string" || typeof item === "number") {
    // "a/b/field" or "a/b/fields?n=field" shorthand — assign segments in order
    // Empty segments are kept ("15135//client_notes" → no care period). With
    // fewer segments than fields, optional fields are skipped ("15135/client_notes").
    const [pathPart, queryPart] = String(item).split("?");
    const parts = pathPart.replace(/^\/+|\/+$/g, "").split("/").map((s) => s.trim());
    const targets = parts.length < fields.length ? fields.filter((f) => !f.optional) : fields;
    targets.forEach((f, i) => {
      if (parts[i]) params[f.key] = parts[i];
    });
    if (queryPart) {
      const n = new URLSearchParams(queryPart).get("n");
      if (n && fields.some((f) => f.key === "field")) params.field = n;
    }
    return params;
  }
  if (!item || typeof item !== "object" || Array.isArray(item)) return params;
  if (card.id === "updateKnd" && typeof item.k === "string") {
    params.id = item.k.split(".")[0].trim();
    return params;
  }
  for (const f of fields) {
    for (const alias of FIELD_ALIASES[f.key] || [f.key]) {
      const v = item[alias];
      if (v !== undefined && v !== null && String(v).trim()) {
        params[f.key] = alias === "collectionKey" ? String(v).replace(/\.[^.]+$/, "") : String(v).trim();
        break;
      }
    }
  }
  return params;
}

function deriveItemBody(item, sharedBody) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return sharedBody;
  if (item.collectionKey !== undefined || typeof item.jsonData === "string") {
    return JSON.stringify([item]);
  }
  const custom = item.body ?? item.payload ?? item.docs;
  if (custom !== undefined && custom !== null) {
    return typeof custom === "string" ? custom : JSON.stringify(custom);
  }
  return sharedBody;
}

// Tolerates JSON pasted with escaped quotes ({\"a\":1}) or as a quoted JSON
// string ("{\"a\":1}") — returns clean JSON text, or null when it can't be
// interpreted as JSON at all.
function normalizeJsonText(text) {
  const t = (text || "").trim();
  if (!t) return null;
  try {
    const parsed = JSON.parse(t);
    if (typeof parsed === "string" && /^[{[]/.test(parsed.trim())) return parsed.trim();
    return t;
  } catch {
    const unescaped = t.replace(/\\"/g, '"');
    try {
      JSON.parse(unescaped);
      return unescaped;
    } catch {
      return null;
    }
  }
}

// ext-depends Add body: a per-entry "body"/"payload" wins; otherwise the body
// is synthesized from the res + data params as { "res": "...", "data": "..." };
// finally the shared Request Body (verbatim) is used when present.
function extDependsBody(params, item, sharedBody) {
  const custom =
    item && typeof item === "object" && !Array.isArray(item)
      ? item.body ?? item.payload
      : undefined;
  if (custom !== undefined && custom !== null) {
    return typeof custom === "string" ? custom : JSON.stringify(custom);
  }
  const res = (params?.res || "").trim();
  const data = (params?.data || "").trim();
  if (res && data) return JSON.stringify({ res, data });
  return sharedBody || null;
}

// rule-sets/{name}/rules body: a per-entry "body"/"payload" wins; otherwise
// synthesized from the ruleId param as { "ruleId": "..." }; finally the shared
// Request Body (verbatim) is used when present.
function ruleSetBody(params, item, sharedBody) {
  const custom =
    item && typeof item === "object" && !Array.isArray(item)
      ? item.body ?? item.payload
      : undefined;
  if (custom !== undefined && custom !== null) {
    return typeof custom === "string" ? custom : JSON.stringify(custom);
  }
  const ruleId = (params?.ruleId || "").trim();
  if (ruleId) {
    // A whole JSON body pasted into the Rule ID field — send it as-is
    if (/^[{[]/.test(ruleId) || ruleId.startsWith("\\")) {
      const normalized = normalizeJsonText(ruleId);
      if (normalized) return normalized;
    }
    return JSON.stringify({ ruleId });
  }
  return sharedBody || null;
}

function parseBulkEntries(text, card) {
  const trimmed = (text || "").trim();
  if (!trimmed) return { entries: [], error: null };
  try {
    const parsed = JSON.parse(trimmed);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    return {
      entries: arr.map((item) => {
        const params = card ? deriveParams(item, card) : {};
        const fields = card ? cardFields(card) : [];
        const displayId =
          fields.map((f) => params[f.key]).filter(Boolean).join("/") || deriveId(item);
        return { id: displayId, params, item };
      }),
      error: null,
    };
  } catch (err) {
    return { entries: [], error: `Invalid JSON: ${err.message}` };
  }
}

// ─── GET KND bulk: keyspace field picker + component extraction ─────────────
const COMPONENT_PREVIEW_LIMIT = 50;

// Keys (with string/number values) found across bulk input objects
function bulkObjectKeys(entries) {
  const keys = new Set();
  for (const { item } of entries) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    for (const [k, v] of Object.entries(item)) {
      if (typeof v === "string" || typeof v === "number") keys.add(k);
    }
  }
  return [...keys];
}

// Chosen field if present in the input, else the first key containing "keyspace"
export function effectiveKndField(entries, chosen, requireChoice = false) {
  const keys = bulkObjectKeys(entries).filter((k) => !requireChoice || !["jsonData", "body", "payload", "docs"].includes(k));
  if (chosen && keys.includes(chosen)) return { field: chosen, keys };
  return { field: requireChoice && keys.length > 1 ? "" : keys.find((k) => /keyspace/i.test(k)) || (keys.length === 1 ? keys[0] : ""), keys };
}

export function resolveUpdateKndEntries(entries, field) {
  return entries.map((entry, index) => {
    const item = entry.item;
    const value = field && item && typeof item === "object" && !Array.isArray(item)
      ? item[field]
      : entry.params.id || item?.d?.CollectionKey;
    const id = value == null ? "" : String(value).trim().split(".")[0];
    if (!id) throw new Error(`Entry ${index + 1}: ${field ? `"${field}" is empty or missing` : "keyspace ID is missing"}.`);
    return { ...entry, id, params: { ...entry.params, id } };
  });
}

// Takes the keyspace ID from `field` of each object; skips null/empty, dedupes
function resolveKndEntries(entries, field) {
  if (!field) return { entries, skipped: 0, duplicates: 0 };
  const seen = new Set();
  const out = [];
  let skipped = 0;
  let duplicates = 0;
  for (const e of entries) {
    const raw = e.item && typeof e.item === "object" && !Array.isArray(e.item) ? e.item[field] : null;
    const id = raw === null || raw === undefined ? "" : String(raw).trim();
    if (!id) {
      skipped++;
      continue;
    }
    if (seen.has(id)) {
      duplicates++;
      continue;
    }
    seen.add(id);
    out.push({ ...e, id, params: { ...e.params, id } });
  }
  return { entries: out, skipped, duplicates };
}

// dataSections entries of a GET KND response body that belong to `component`
function matchComponentSections(body, component) {
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return [];
    }
  }
  const sections = body?.result?.dataSections || body?.dataSections || [];
  return (Array.isArray(sections) ? sections : []).filter(
    (s) =>
      String(s?.k || "").split(".").includes(component) ||
      String(s?.d?.CollectionKey || "").split(".").includes(component)
  );
}

// From GET KND results, returns [{ keyspace_id, d }] for sections of `component`
function extractComponentSections(results, component) {
  const found = [];
  const notFound = [];
  const failed = [];
  for (const r of results) {
    if (!r.ok) {
      failed.push(r.id);
      continue;
    }
    const ds = r.sections || matchComponentSections(r.response, component).map((s) => s.d);
    if (!ds.length) notFound.push(r.id);
    for (const d of ds) found.push({ keyspace_id: r.id, d });
  }
  return { found, notFound, failed };
}

export function parseMetadataEntries(text) {
  const trimmed = text.trim();
  const parsed = trimmed.startsWith("[") || trimmed.startsWith("{") ? JSON.parse(trimmed) : trimmed.split(/[,\r\n]+/);
  const entries = Array.isArray(parsed) ? parsed : [parsed];
  if (!entries.length) throw new Error("Enter one or more keyspace IDs.");
  const normalized = entries.map((entry) => {
    const id = typeof entry === "string" ? entry : entry && (entry.id || entry.keyspace_id);
    return { ...(entry && typeof entry === "object" && !Array.isArray(entry) ? entry : {}), id: typeof id === "string" ? id.trim() : "" };
  });
  const ids = normalized.map((entry) => entry.id);
  if (ids.some((id) => !id) || new Set(ids).size !== ids.length) {
    throw new Error("Each keyspace ID must be a unique nonempty string.");
  }
  return normalized;
}

export function renderMetadataData(template, entry) {
  const text = template.replace(/"{{\s*([\w-]+)\s*}}"|{{\s*([\w-]+)\s*}}/g, (_, quotedKey, bareKey) => {
    const key = quotedKey || bareKey;
    if (!Object.hasOwn(entry, key)) throw new Error(`Missing ${key} for keyspace ID ${entry.id}.`);
    const value = entry[key];
    if (quotedKey && value !== null && typeof value === "object") {
      throw new Error(`Use {{${key}}} without quotes for object or array values.`);
    }
    return JSON.stringify(quotedKey ? String(value) : value);
  });
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error(`Invalid data JSON for keyspace ID ${entry.id}: ${err.message}`);
  }
  if (!data || typeof data !== "object" || Array.isArray(data) || !Object.keys(data).length) {
    throw new Error(`Data for keyspace ID ${entry.id} must be a nonempty JSON object.`);
  }
  return data;
}

function UpdateKndMetadataEvent({ baseUrl, authToken, cookie, showProgressToast }) {
  const [mode, setMode] = useState("single");
  const [singleId, setSingleId] = useState("");
  const [multipleIds, setMultipleIds] = useState("");
  const [eventData, setEventData] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const sessionId = /(?:^|;\s*)kt_session_id=([^;]+)/.exec(cookie.trim())?.[1]?.trim() || "";

  async function handleUpdate(e) {
    e.preventDefault();
    setResult(null);
    setError("");
    if (mode === "single" && /[,\r\n]/.test(singleId)) return setError("Enter only one keyspace ID in Single mode.");
    let requests;
    try {
      const entries = mode === "single" ? parseMetadataEntries(singleId) : parseMetadataEntries(multipleIds);
      requests = entries.map((entry) => ({ id: entry.id, data: renderMetadataData(eventData, entry) }));
    } catch (err) {
      return setError(`Invalid input: ${err.message}`);
    }
    if (!authToken.trim() || !sessionId) return setError("Set the Bearer token and kt_session_id cookie in Data Correction first.");

    setLoading(true);
    const results = [];
    const failed = [];
    for (const [index, { id, data }] of requests.entries()) {
      if (index) await new Promise((resolve) => setTimeout(resolve, 200));
      let stopped = false;
      try {
        const response = await fireKndMetadataEvent({ baseUrl: new URL(baseUrl).origin, authToken: authToken.trim(), sessionId, keyspaceIds: [id], data });
        results.push(...response.results);
        failed.push(...response.failed);
        if (response.failed.some((entry) => entry.status === 401 || entry.status === 403)) {
          failed.push(...requests.slice(index + 1).map((remaining) => ({ id: remaining.id, error: "Skipped after authorization failure" })));
          stopped = true;
        }
      } catch (err) {
        failed.push({ id, error: err.message });
        failed.push(...requests.slice(index + 1).map((remaining) => ({ id: remaining.id, error: "Skipped after request error" })));
        stopped = true;
      }
      const progress = { updated: results.length, failedCount: failed.length, results: [...results], failed: [...failed] };
      setResult(progress);
      showProgressToast(failed.length && !results.length ? "error" : "success", `${results.length}/${requests.length} success`, `${stopped ? requests.length : index + 1}/${requests.length} processed${failed.length ? ` · ${failed.length} failed` : ""}`);
      if (stopped) break;
    }
    setLoading(false);
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      setMultipleIds(await file.text());
    } catch (err) {
      setError(err.message || "Could not read JSON file.");
    }
    e.target.value = "";
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <h2 className="text-xl font-bold text-gray-900">UPDATE _meta (KND event)</h2>
        <p className="text-xs text-gray-500">POST {new URL(baseUrl).origin}/phx/api/cmply/v2/knd/{"{keyspace_id}"} using the Bearer token and kt_session_id cookie from Data Correction. Bulk requests are spaced 200 ms apart.</p>
        <form onSubmit={handleUpdate} className="space-y-4">
          <div className="flex gap-2">
            {["single", "multiple"].map((option) => (
              <button key={option} type="button" onClick={() => setMode(option)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${mode === option ? "bg-amber-50 border-amber-300 text-amber-700" : "bg-white border-gray-200 text-gray-600"}`}>
                {option === "single" ? "Single ID" : "Multiple IDs"}
              </button>
            ))}
          </div>
          {mode === "single" ? (
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Order keyspace ID</label>
              <input value={singleId} onChange={(e) => setSingleId(e.target.value)} placeholder="01KNNWDBZCY4XWNQCQJRED3BBC"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Order keyspace IDs (comma/newline separated or JSON array with per-ID values)</label>
                <textarea value={multipleIds} onChange={(e) => setMultipleIds(e.target.value)} rows={6}
                  placeholder={'01ABC, 01DEF\nOR\n[{"id":"01ABC","value":"DOC-1"},{"id":"01DEF","value":"DOC-2"}]'}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Or upload a JSON file</label>
                <input type="file" accept=".json,application/json" onChange={handleFile} className="block w-full text-sm text-gray-600" />
              </div>
            </div>
          )}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Event (fixed)</label>
              <input value="evt_knd_metadata_updated" readOnly className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm bg-gray-50" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Data (JSON template)</label>
              <textarea value={eventData} onChange={(e) => setEventData(e.target.value)} rows={7}
                placeholder={'{\n  "doc_no": {{value}}\n}'}
                spellCheck={false}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
              <p className="text-xs text-gray-500 mt-1">For each JSON input object, {"{{value}}"} takes its value field (or use another field name). Unquoted placeholders preserve numbers and strings; {`"{{value}}"`} forces a string. All entries are checked before sending. The event is added automatically.</p>
            </div>
          </div>
          <button type="submit" disabled={loading} className="px-4 py-2 text-sm font-semibold bg-amber-500 text-white rounded-lg hover:bg-amber-600 disabled:opacity-50">
            {loading ? "Updating..." : "Update _meta"}
          </button>
        </form>
        {error && <ErrorBanner message={error} />}
      </div>
      {result && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
          <h3 className="text-sm font-semibold text-gray-800">Results: {result.updated} succeeded, {result.failedCount} failed</h3>
          <pre className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-xs font-mono text-gray-700 overflow-auto max-h-[32rem]">{JSON.stringify({ results: result.results, failed: result.failed }, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}

export default function DataCorrection() {
  const [method, setMethod] = useState("GET");
  const [url, setUrl] = useState(() => loadStored(STORAGE_KEYS.url));
  const [authToken, setAuthToken] = useState(() => loadStored(STORAGE_KEYS.authToken));
  const [cookie, setCookie] = useState(() => loadStored(STORAGE_KEYS.cookie));
  const [extraHeaders, setExtraHeaders] = useState([{ key: "", value: "", enabled: true }]);
  const [bodyMode, setBodyMode] = useState("stringify");
  const [rawBody, setRawBody] = useState("");

  // Stringify & wrap state — mirrors the JSON Stringifier tool
  const [input, setInput] = useState("");
  const [dedupFields, setDedupFields] = useState(DEFAULT_MATCH_FIELDS);
  const [dedupKeep, setDedupKeep] = useState("newest");
  const [indent, setIndent] = useState(4);
  const [lineEnding, setLineEnding] = useState("\\r\\n");
  const [wrapKey, setWrapKey] = useState("jsonData");
  const [useCollectionKey, setUseCollectionKey] = useState(true);
  const [collectionKey, setCollectionKey] = useState("");
  const [useSubDocPath, setUseSubDocPath] = useState(false);
  const [subDocPathKey, setSubDocPathKey] = useState("EpisodeId");
  const [subDocPathValue, setSubDocPathValue] = useState("");

  // Settings + cards
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState(DEFAULT_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);
  const [newAgency, setNewAgency] = useState("");
  const [newAgencyOrgId, setNewAgencyOrgId] = useState("");
  const [settingsMsg, setSettingsMsg] = useState("");
  const [cardParams, setCardParams] = useState({});
  const [runningCard, setRunningCard] = useState(null);
  const [cardModes, setCardModes] = useState({});
  const [cardJson, setCardJson] = useState({});
  const [kndEvent, setKndEvent] = useState("evt_sf_undo_accepted");
  const [clientSignEnabled, setClientSignEnabled] = useState(false);
  const [edepsAction, setEdepsAction] = useState("add");
  const [kndKeyField, setKndKeyField] = useState("");
  const [updateKndKeyField, setUpdateKndKeyField] = useState("");
  const [kndComponent, setKndComponent] = useState("");
  const [bulkInputMode, setBulkInputMode] = useState({});
  const [rowEntries, setRowEntries] = useState({});
  const [rowBodyEditor, setRowBodyEditor] = useState(null); // { cardId, index }
  const [rowBodyInput, setRowBodyInput] = useState("");
  const [bulkRuns, setBulkRuns] = useState({});
  const [expandedCardId, setExpandedCardId] = useState(null);
  const [openResultKey, setOpenResultKey] = useState(null);
  const [copiedResultKey, setCopiedResultKey] = useState(null);
  const fileInputs = useRef({});
  const bodyFileInput = useRef(null);
  const bodyFileTarget = useRef("input");

  // Login (fetch access_token + kt_session_id)
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginUrl, setLoginUrl] = useState("");
  const [loginBasic, setLoginBasic] = useState("");
  const [loginEnv, setLoginEnv] = useState("working");
  const [loginEnvCustom, setLoginEnvCustom] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [response, setResponse] = useState(null);
  const [responseTab, setResponseTab] = useState("body");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copyOk, setCopyOk] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);
  const [sectionSel, setSectionSel] = useState({});
  const [openSectionPicker, setOpenSectionPicker] = useState(null);
  const [sectionPreview, setSectionPreview] = useState(null);
  const getReturnState = useRef(null);
  const [toasts, setToasts] = useState([]);
  const toastSeq = useRef(0);

  function pushToast(type, title, detail, duration = 4000) {
    const id = ++toastSeq.current;
    setToasts((t) => [...t.slice(-5), { id, type, title, detail, duration, remaining: duration }]);
  }

  function showMetadataProgressToast(type, title, detail) {
    const id = "knd-metadata-progress";
    const duration = 6000;
    setToasts((toasts) => [...toasts.filter((toast) => toast.id !== id).slice(-5), { id, type, title, detail, duration, remaining: duration }]);
  }

  function dismissToast(id) {
    setToasts((t) => t.filter((x) => x.id !== id));
  }

  useEffect(() => {
    if (!toasts.length) return;
    const tick = setInterval(() => {
      setToasts((t) =>
        t
          .map((x) => ({ ...x, remaining: x.remaining - 100 }))
          .filter((x) => x.remaining > 0)
      );
    }, 100);
    return () => clearInterval(tick);
  }, [toasts.length]);

  useEffect(() => storeValue(STORAGE_KEYS.url, url), [url]);
  useEffect(() => storeValue(STORAGE_KEYS.authToken, authToken), [authToken]);
  useEffect(() => storeValue(STORAGE_KEYS.cookie, cookie), [cookie]);

  useEffect(() => {
    (async () => {
      try {
        const res = await getDataCorrectionSettings();
        const s = normalizeSettings(res?.settings || {});
        const c = storedCreds(s);
        setSettings(s);
        const token = c ? c.authToken : s.authToken;
        const ck = c ? c.cookie : s.cookie;
        if (token) setAuthToken(token);
        if (ck) setCookie(ck);
      } catch {
        // DB unavailable — keep local defaults
      }
    })();
  }, []);

  const baseUrl = useMemo(() => buildBaseUrl(settings), [settings]);
  const orgId = useMemo(() => deriveOrgId(settings), [settings]);
  const extDependsRemove = (card) => card.id === "extDepends" && edepsAction === "remove";

  function resolvePath(path) {
    return path
      .replace("{orgId}", encodeURIComponent(orgId))
      .replace("{enableClientSign}", String(clientSignEnabled))
      .replace("{baseUrl}", baseUrl);
  }

  function buildPath(card, params, path = card.path) {
    let p = resolvePath(path);
    for (const f of cardFields(card)) {
      p = p.replace(`{${f.key}}`, encodeURIComponent((params[f.key] || "").trim()));
    }
    return p;
  }

  // ─── Stringify & wrap computation (same output as the JSON Stringifier tool) ─
  const parseResult = useMemo(() => {
    if (!input.trim()) return { valid: false, data: null, error: null, empty: true };
    try {
      return { valid: true, data: JSON.parse(input.trim()), error: null, empty: false };
    } catch (err) {
      return { valid: false, data: null, error: err.message, empty: false };
    }
  }, [input]);

  const isArray = parseResult.valid && Array.isArray(parseResult.data);
  const items = useMemo(() => {
    if (!parseResult.valid) return [];
    return isArray ? parseResult.data : [parseResult.data];
  }, [parseResult, isArray]);

  const autoId = useMemo(() => items.length
    ? getItemId(items[0]) || (expandedCardId === "updateChart" ? cardParams.updateChart?.admitId || "" : "")
    : "", [items, expandedCardId, cardParams.updateChart?.admitId]);

  const stringifiedBody = useMemo(() => {
    if (!parseResult.valid || !items.length) return "";
    return buildStringifiedOutput(items, {
      indent,
      lineEnding,
      wrapKey,
      useCollectionKey,
      collectionKey,
      autoId,
      useSubDocPath,
      subDocPathKey,
      subDocPathValue,
      alwaysArray: true,
    });
  }, [parseResult, items, indent, lineEnding, wrapKey, useCollectionKey, collectionKey, autoId, useSubDocPath, subDocPathKey, subDocPathValue]);

  // Per-row body editor (bulk row builder) — same stringifier engine + shared options
  const rowParse = useMemo(() => {
    if (!rowBodyInput.trim()) return { valid: false, items: [], error: null, empty: true };
    try {
      const data = JSON.parse(rowBodyInput.trim());
      return { valid: true, items: Array.isArray(data) ? data : [data], error: null, empty: false };
    } catch (err) {
      return { valid: false, items: [], error: err.message, empty: false };
    }
  }, [rowBodyInput]);

  const rowAutoId = useMemo(
    () => (rowParse.items.length ? getItemId(rowParse.items[0]) : ""),
    [rowParse]
  );

  const rowStringified = useMemo(() => {
    if (!rowParse.valid || !rowParse.items.length) return "";
    return buildStringifiedOutput(rowParse.items, {
      indent,
      lineEnding,
      wrapKey,
      useCollectionKey,
      collectionKey,
      autoId: rowAutoId,
      useSubDocPath,
      subDocPathKey,
      subDocPathValue,
      alwaysArray: true,
    });
  }, [rowParse, indent, lineEnding, wrapKey, useCollectionKey, collectionKey, rowAutoId, useSubDocPath, subDocPathKey, subDocPathValue]);

  const rawBodyValid = useMemo(() => {
    if (!rawBody.trim()) return null;
    try {
      JSON.parse(rawBody.trim());
      return true;
    } catch {
      return false;
    }
  }, [rawBody]);

  // Warn when the wrapped envelope's collectionKey is empty or doesn't look
  // like <keyspace_id>.<componentKey> — UPDATE KND rejects it.
  const envelopeWarning = useMemo(() => {
    if (expandedCardId === "updateChart" || bodyMode !== "stringify" || !useCollectionKey || !stringifiedBody) return null;
    const resolved = collectionKey.trim() || autoId;
    if (!resolved) {
      return "collectionKey is empty — UPDATE KND needs <keyspace_id>.<componentKey> (e.g. 01ABC…….clskldcmn_DiagnosisRecord_1_0). Enter it in the collectionKey field below.";
    }
    if (!resolved.includes(".")) {
      return `collectionKey "${resolved}" doesn't look like <keyspace_id>.<componentKey> — the update may be rejected.`;
    }
    return null;
  }, [expandedCardId, bodyMode, useCollectionKey, stringifiedBody, collectionKey, autoId]);

  // effectiveBody is driven by the Request Body section contents, NOT by the
  // main method dropdown — cards (UPDATE KND/Chart) have their own methods.
  const effectiveBody = useMemo(() => {
    if (bodyMode === "none") return null;
    if (bodyMode === "raw") return rawBody.trim() ? rawBody : null;
    return stringifiedBody || null;
  }, [bodyMode, rawBody, stringifiedBody]);

  // For cards whose body is arbitrary JSON (e.g. UPDATE Rule), the pasted text
  // goes through verbatim — never wrapped into { collectionKey, jsonData }.
  function cardSharedBody(card) {
    if (!card.rawBodyOnly) return effectiveBody;
    const text = (bodyMode === "raw" ? rawBody : input).trim();
    return text ? normalizeJsonText(text) || text : null;
  }

  // Diagnoses why the request body is empty — returns null when the body is usable.
  function bodyValidationError() {
    if (bodyMode === "raw") {
      return rawBody.trim() ? null : "Raw JSON body is empty — paste JSON or switch the body mode.";
    }
    if (!input.trim()) {
      return "Request body is empty — paste JSON in Request Body → Input JSON, or switch the body mode to None.";
    }
    if (!parseResult.valid) {
      return `Request body JSON is invalid: ${parseResult.error}`;
    }
    if (!items.length) {
      return "Request body is empty — the input JSON has no items (empty array).";
    }
    if (!stringifiedBody) {
      return "Request body produced no output — check the stringify options.";
    }
    return null;
  }

  async function execute(overrideMethod, overrideUrl, overrideBody, bodyRequired = true) {
    const m = overrideMethod || method;
    const u = (overrideUrl || url).trim();
    const body = overrideBody !== undefined ? overrideBody : effectiveBody;

    setError("");
    setResponse(null);
    if (!u) {
      setError("URL is required.");
      pushToast("error", "Request not sent", "URL is required.");
      return;
    }
    if (bodyRequired && BODY_METHODS.has(m) && bodyMode !== "none" && !body) {
      const msg = bodyValidationError() || "Request body is empty — paste JSON or switch the body mode to None.";
      setError(msg);
      pushToast("error", "Request not sent", msg);
      return;
    }

    setLoading(true);
    try {
      const res = await executePostmanRequest({ method: m, url: u, headers: buildHeaders(), body });
      setResponse({ ...res, requestMethod: m, requestUrl: u });
      setSectionSel({});
      setOpenSectionPicker(null);
      setSectionPreview(null);
      setResponseTab("body");
      const ok = res.status >= 200 && res.status < 300;
      pushToast(
        ok ? "success" : "error",
        `${m} ${res.status}${res.statusText ? ` ${res.statusText}` : ""}`,
        u
      );
    } catch (err) {
      setError(err.message);
      pushToast("error", "Request failed", err.message);
    } finally {
      setLoading(false);
      setRunningCard(null);
    }
  }

  function buildHeaders() {
    const headers = { "Content-Type": "application/json" };
    const token = authToken.trim().replace(/^Bearer\s+/i, "");
    if (token) headers.Authorization = `Bearer ${token}`;
    if (cookie.trim()) headers.Cookie = cookie.trim();
    extraHeaders
      .filter((h) => h.enabled && h.key.trim())
      .forEach((h) => {
        headers[h.key.trim()] = h.value;
      });
    return headers;
  }

  function handleBodyFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      if (bodyFileTarget.current === "raw") setRawBody(text);
      else setInput(text);
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function handleFile(cardId, e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () =>
      setCardJson((prev) => ({ ...prev, [cardId]: String(reader.result || "") }));
    reader.readAsText(file);
    e.target.value = "";
  }

  function getRows(cardId) {
    return rowEntries[cardId] || [{ params: {}, body: "", bodyInput: "" }];
  }

  function setRows(cardId, rows) {
    setRowEntries((prev) => ({ ...prev, [cardId]: rows }));
  }

  function openRowBodyEditor(cardId, index) {
    const rows = getRows(cardId);
    setRowBodyInput(rows[index]?.bodyInput || "");
    setRowBodyEditor({ cardId, index });
  }

  function saveRowBody() {
    if (!rowBodyEditor) return;
    if (!rowStringified) {
      pushToast(
        "error",
        "Row body not saved",
        rowParse.error ? `Invalid JSON in row body: ${rowParse.error}` : "Row body is empty."
      );
      return;
    }
    const rows = getRows(rowBodyEditor.cardId);
    setRows(
      rowBodyEditor.cardId,
      rows.map((r, j) =>
        j === rowBodyEditor.index ? { ...r, body: rowStringified, bodyInput: rowBodyInput } : r
      )
    );
    setRowBodyEditor(null);
  }

  function clearRowBody(cardId, index) {
    setRows(
      cardId,
      getRows(cardId).map((r, j) => (j === index ? { ...r, body: "", bodyInput: "" } : r))
    );
  }

  function validateKndEvent(card) {
    if (card.id !== "fireKndEvent") return null;
    if (!kndEvent.trim()) return "Enter an event name.";
    if (!authToken.trim() || !cookie.trim()) return "A Bearer token and kt_session_id cookie are required.";
    return null;
  }

  function cardBody(card, item, keyspaceId) {
    if (card.id === "fireKndEvent") return JSON.stringify({ event: kndEvent.trim(), data: null });
    let body;
    // { k, d } (GET KND section) or { keyspace_id, d } (GET KND component output)
    const kndSection = card.id === "updateKnd" && item && typeof item === "object" && !Array.isArray(item) && item.d !== undefined;
    if (kndSection) {
      const ck = item.d && typeof item.d === "object" ? item.d.CollectionKey || item.collectionKey || item.k : "";
      if (item.d && typeof item.d === "object" && !Array.isArray(item.d) && !ck) {
        throw new Error(`Entry ${keyspaceId || "?"}: d.CollectionKey is missing — can't tell which component to update.`);
      }
      if (typeof ck === "string" && ck.includes(".") && ck.split(".")[0] !== keyspaceId) {
        throw new Error(`Entry ${keyspaceId}: selected keyspace ID does not match d.CollectionKey.`);
      }
      body = item.d && typeof item.d === "object" && !Array.isArray(item.d)
        ? buildStringifiedOutput([item.d], {
            indent, lineEnding, wrapKey: "jsonData", useCollectionKey: true,
            collectionKey: ck, alwaysArray: true,
          })
        : null;
    } else {
      body = deriveItemBody(item, cardSharedBody(card));
    }
    return card.id === "updateKnd" && keyspaceId && body ? buildKndBulkBody(body, keyspaceId) : body;
  }

  function validateBulk(card, entries) {
    const eventError = validateKndEvent(card);
    if (eventError) return eventError;
    const fields = cardFields(card);
    if (!entries.length) {
      return `${card.title}: no entries — add rows, paste a JSON array, or upload a file.`;
    }
    const required = fields.filter((f) => !f.optional);
    const missingId = entries.filter((e) =>
      required.some((f) => !(e.params[f.key] || "").trim())
    ).length;
    if (missingId) {
      return `${card.title}: ${missingId} ${missingId === 1 ? "entry is" : "entries are"} missing ${required.map((f) => f.key).join(" / ")}.`;
    }
    if (card.id === "extDepends" && edepsAction === "add") {
      const noBody = entries.filter((e) => !extDependsBody(e.params, e.item, cardSharedBody(card))).length;
      if (noBody) {
        return `${card.title}: ${noBody} ${noBody === 1 ? "entry is" : "entries are"} missing data keys — res and data are required for Add (or include a "body" per entry).`;
      }
    }
    if (card.id === "updateRuleSet") {
      const noBody = entries.filter((e) => !ruleSetBody(e.params, e.item, cardSharedBody(card))).length;
      if (noBody) {
        return `${card.title}: ${noBody} ${noBody === 1 ? "entry is" : "entries are"} missing a Rule ID — fill the ruleId field, include a "body" per entry, or paste the body JSON in Request Body.`;
      }
    }
    if (card.path.includes("{orgId}") && !orgId) {
      return `${card.title}: no Org ID for agency "${settings.agency}" — set it in Settings.`;
    }
    const needsBody = cardNeedsBody(card);
    if (needsBody) {
      let missing;
      try {
        missing = entries.filter((e) => !cardBody(card, e.item, e.params.id));
        if (card.id === "updateChart") {
          for (const e of entries) {
            const b = cardBody(card, e.item, e.params.id);
            if (!b) continue;
            try {
              resolveChartRequest(b);
            } catch (err) {
              throw new Error(`${e.id || "entry"}: ${err.message}`);
            }
          }
        }
      } catch (err) {
        return `${card.title}: ${err.message}`;
      }
      if (missing.length) {
        const ids = missing.map((e) => e.id || "?").slice(0, 3).join(", ");
        const bodyErr = bodyValidationError();
        return `${card.title}: ${missing.length} ${missing.length === 1 ? "entry has" : "entries have"} no body (${ids}${missing.length > 3 ? ", …" : ""}) — ${bodyErr || 'paste JSON in the Request Body section, or include a "body" per entry.'}`;
      }
    }
    return null;
  }

  async function executeEntries(card, entries, meta = {}) {
    const needsBody = cardNeedsBody(card);
    setBulkRuns((prev) => ({ ...prev, [card.id]: { ...meta, running: true, results: [] } }));
    const headers = buildHeaders();
    const results = [];

    for (const [index, entry] of entries.entries()) {
      let body = needsBody ? cardBody(card, entry.item, entry.params.id) : null;
      let path = card.path;
      let method = card.method;
      if (card.id === "updateChart" && body) {
        const r = resolveChartRequest(body); // validated in validateBulk
        body = r.body;
        if (r.noCarePeriod) path = card.noCarePeriodPath;
      }
      if (card.id === "extDepends") {
        if (extDependsRemove(card)) {
          method = "DELETE";
          path = card.removePath;
        } else {
          body = extDependsBody(entry.params, entry.item, cardSharedBody(card));
        }
      }
      if (card.id === "updateRuleSet") body = ruleSetBody(entry.params, entry.item, cardSharedBody(card));
      const fullUrl = `${baseUrl}/${buildPath(card, entry.params, path)}`;
      const start = Date.now();
      try {
        const res = await executePostmanRequest({ method, url: fullUrl, headers, body });
        const ok = res.status >= 200 && res.status < 300;
        // With a component filter, keep only that component's d (not the whole
        // response) so large bulk runs don't exhaust browser memory.
        const slim = meta.component && ok;
        results.push({
          id: entry.id,
          ok,
          status: res.status,
          statusText: res.statusText,
          ...(slim
            ? { sections: matchComponentSections(res.body, meta.component).map((s) => s.d) }
            : { response: res.body }),
          timeMs: res.responseTimeMs ?? Date.now() - start,
          method,
          url: fullUrl,
        });
      } catch (err) {
        results.push({ id: entry.id, ok: false, error: err.message, timeMs: Date.now() - start, method, url: fullUrl });
      }
      setBulkRuns((prev) => ({ ...prev, [card.id]: { ...meta, running: true, results: [...results] } }));
      if (card.id === "fireKndEvent" && index < entries.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
    setBulkRuns((prev) => ({ ...prev, [card.id]: { ...meta, running: false, results } }));
    const okCount = results.filter((r) => r.ok).length;
    pushToast(
      okCount === results.length ? "success" : "error",
      `${card.title}: ${okCount}/${results.length} succeeded`,
      results.filter((r) => !r.ok).map((r) => `${r.id}: ${r.error || `${r.status} ${r.statusText || ""}`}`).join(" | ")
    );
  }

  function downloadEventResults(results, success) {
    const data = results.filter((r) => r.ok === success).map((r) => ({
      id: r.id,
      ...(r.status ? { status: r.status } : {}),
      ...(r.error ? { error: r.error } : { body: r.response }),
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = success ? "knd_event_output.json" : "knd_event_failed.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  async function runBulk(card) {
    const parsed = parseBulkEntries(cardJson[card.id], card);
    if (parsed.error) {
      setError(`${card.title}: ${parsed.error}`);
      pushToast("error", card.title, parsed.error);
      return;
    }
    let entries = parsed.entries;
    let meta = {};
    if (card.id === "getKnd") {
      const { field } = effectiveKndField(entries, kndKeyField);
      entries = resolveKndEntries(entries, field).entries;
      meta = { component: kndComponent.trim() };
    } else if (card.id === "updateKnd") {
      const { field, keys } = effectiveKndField(entries, updateKndKeyField, true);
      if (keys.length > 1 && !field) {
        const msg = "UPDATE KND: Choose the Keyspace ID field before sending.";
        setError(msg);
        pushToast("error", "Request not sent", msg);
        return;
      }
      try {
        entries = resolveUpdateKndEntries(entries, field);
      } catch (err) {
        setError(`UPDATE KND: ${err.message}`);
        pushToast("error", "Request not sent", err.message);
        return;
      }
    }
    const err = validateBulk(card, entries);
    if (err) {
      setError(err);
      pushToast("error", "Request not sent", err);
      return;
    }
    setError("");
    await executeEntries(card, entries, meta);
  }

  function downloadJson(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  async function runRows(card) {
    const fields = cardFields(card);
    const rows = getRows(card.id).filter(
      (r) =>
        fields.some((f) => (r.params[f.key] || "").trim()) || (r.body || "").trim()
    );
    const entries = rows.map((r) => ({
      id: fields.map((f) => (r.params[f.key] || "").trim()).join("/"),
      params: r.params,
      item: (r.body || "").trim() ? { body: r.body.trim() } : null,
    }));
    const err = validateBulk(card, entries);
    if (err) {
      setError(err);
      pushToast("error", "Request not sent", err);
      return;
    }
    setError("");
    await executeEntries(card, entries);
  }

  function runCard(card) {
    const eventError = validateKndEvent(card);
    if (eventError) {
      setError(eventError);
      pushToast("error", card.title, eventError);
      return;
    }
    const fields = cardFields(card);
    const params = cardParams[card.id] || {};
    const missing = fields.filter((f) => !f.optional && !(params[f.key] || "").trim());
    if (missing.length) {
      setError(`${card.title}: enter ${missing.map((f) => f.label).join(", ")}.`);
      pushToast("error", card.title, `Enter ${missing.map((f) => f.label).join(", ")}.`);
      return;
    }
    if (card.path.includes("{orgId}") && !orgId) {
      setError(`${card.title}: no Org ID for agency "${settings.agency}" — set it in Settings.`);
      pushToast("error", card.title, `No Org ID for agency "${settings.agency}".`);
      return;
    }
    const needsBody = cardNeedsBody(card);
    let body = needsBody ? cardBody(card, null) : null;
    if (needsBody && !body) {
      const msg = bodyValidationError()
        ? `${card.title}: ${bodyValidationError()}`
        : `${card.title} needs a body — paste JSON in the Request Body section first.`;
      setError(msg);
      pushToast("error", card.title, msg);
      return;
    }
    let path = card.path;
    let method = card.method;
    if (card.id === "updateChart") {
      try {
        const r = resolveChartRequest(body);
        body = r.body;
        if (r.noCarePeriod) path = card.noCarePeriodPath;
      } catch (err) {
        setError(`${card.title}: ${err.message}`);
        pushToast("error", card.title, err.message);
        return;
      }
    }
    if (card.id === "extDepends") {
      if (extDependsRemove(card)) {
        method = "DELETE";
        path = card.removePath;
      } else {
        body = extDependsBody(params, null, cardSharedBody(card));
        if (!body) {
          const msg = `${card.title}: enter Data keys (comma-separated) for Add, or paste the body JSON.`;
          setError(msg);
          pushToast("error", card.title, msg);
          return;
        }
      }
    }
    if (card.id === "updateRuleSet") {
      body = ruleSetBody(params, null, cardSharedBody(card));
      if (!body) {
        const msg = `${card.title}: enter a Rule ID or paste the body JSON in Request Body.`;
        setError(msg);
        pushToast("error", card.title, msg);
        return;
      }
    }
    const fullUrl = `${baseUrl}/${buildPath(card, params, path)}`;
    setMethod(method);
    setUrl(fullUrl);
    setRunningCard(card.id);
    execute(method, fullUrl, body, !card.noBody);
  }

  function resetCard(cardId) {
    if (cardId === "updateKnd") setUpdateKndKeyField("");
    if (cardId === "setClientSign") setClientSignEnabled(false);
    if (cardId === "extDepends") setEdepsAction("add");
    if (CARDS.find((c) => c.id === cardId)?.rawBodyOnly) setBodyMode("raw");
    setCardParams((p) => ({ ...p, [cardId]: {} }));
    setCardJson((p) => ({ ...p, [cardId]: "" }));
    setRowEntries((p) => ({ ...p, [cardId]: [{ params: {}, body: "", bodyInput: "" }] }));
    setBulkRuns((p) => ({ ...p, [cardId]: null }));
    setBulkInputMode((p) => ({ ...p, [cardId]: "json" }));
    setCardModes((p) => ({ ...p, [cardId]: "single" }));
    setOpenResultKey(null);
    setCopiedResultKey(null);
    setSectionSel({});
    setOpenSectionPicker(null);
    setSectionPreview(null);
    setResponse(null);
    setError("");
  }

  // Changing agency/env/type in Settings: stash the current draft login under
  // the old key and load the saved login (or blank) for the new one.
  function retargetDraft(d, patch) {
    const credentials = recordCreds(d);
    const next = { ...d, ...patch, credentials };
    if (credKey(next) === credKey(d)) return next;
    const c = credentials[credKey(next)];
    return { ...next, authToken: c?.authToken || "", cookie: c?.cookie || "" };
  }

  function changeDraftTarget(patch) {
    setDraft((d) => retargetDraft(d, patch));
  }

  function openSettings() {
    setDraft({
      ...settings,
      authToken: authToken || settings.authToken,
      cookie: cookie || settings.cookie,
    });
    setNewAgency("");
    setNewAgencyOrgId("");
    setSettingsMsg("");
    setSettingsOpen(true);
  }

  async function saveSettings() {
    setSavingSettings(true);
    setSettingsMsg("");
    try {
      const payload = { ...draft, credentials: recordCreds(draft) };
      const res = await saveDataCorrectionSettings(payload);
      const s = normalizeSettings(res?.settings || payload);
      setSettings(s);
      setAuthToken(s.authToken || "");
      setCookie(s.cookie || "");
      setSettingsMsg("Saved to Riyaz_1682.");
      setTimeout(() => setSettingsOpen(false), 600);
    } catch (err) {
      setSettingsMsg(`Save failed: ${err.message}`);
    } finally {
      setSavingSettings(false);
    }
  }

  function addAgency() {
    const v = newAgency.trim();
    if (!v) return;
    setDraft((d) => retargetDraft(d, {
      agencies: [
        ...(d.agencies || []).filter((a) => a.name !== v),
        { name: v, orgId: newAgencyOrgId.trim() },
      ],
      agency: v,
    }));
    setNewAgency("");
    setNewAgencyOrgId("");
  }

  function removeAgency(name) {
    setDraft((d) => {
      const agencies = (d.agencies || []).filter((a) => a.name !== name);
      return retargetDraft(d, {
        agencies: agencies.length ? agencies : [{ name, orgId: "" }],
        agency: d.agency === name ? (agencies[0]?.name || name) : d.agency,
      });
    });
  }

  function setAgencyOrgId(value) {
    setDraft((d) => ({
      ...d,
      agencies: (d.agencies || []).map((a) =>
        a.name === d.agency ? { ...a, orgId: value } : a
      ),
    }));
  }

  function handlePrettify() {
    if (!parseResult.valid) return;
    setInput(JSON.stringify(parseResult.data, null, indent));
  }

  function handlePrettifyRaw() {
    try {
      setRawBody(JSON.stringify(JSON.parse(rawBody), null, 2));
    } catch {}
  }

  // Mark duplicate records (diagnosis, meds, allergies, careplans) as
  // isDeleted + ts+1500 inside the current request-body input.
  function handleDedupInput() {
    if (!parseResult.valid) return;
    const { data, report } = markDuplicatesDeleted(parseResult.data, {
      matchFields: dedupFields,
      keep: dedupKeep,
      tsBump: 1500,
    });
    if (!report.marked) {
      pushToast("error", "Dedup", "No duplicates found for the current match fields.");
      return;
    }
    setInput(JSON.stringify(data, null, 2));
    const detail = report.arrays
      .flatMap((a) => a.groups.map((g) => `${a.path}: kept ${g.keptId}, deleted ${g.deletedIds.length}`))
      .join(" | ");
    pushToast("success", "Dedup applied", `${report.marked} record(s) marked isDeleted + ts+1500${detail ? ` — ${detail}` : ""}`, 7000);
  }

  // Copy a response key's array with duplicates already marked deleted.
  async function copyDeduped(name, value, chipKey) {
    const { data, report } = markDuplicatesDeleted(value, {
      matchFields: dedupFields,
      keep: dedupKeep,
      tsBump: 1500,
    });
    try {
      await copyToClipboard(JSON.stringify(data, null, 2));
      setCopiedResultKey(`${chipKey}:dedup`);
      setTimeout(() => setCopiedResultKey(null), 1500);
      pushToast(
        report.marked ? "success" : "error",
        "Dedup copy",
        report.marked
          ? `${name}: ${report.marked} record(s) marked isDeleted + ts+1500`
          : `${name}: no duplicates found`
      );
    } catch {}
  }

  function updateHeader(index, patch) {
    setExtraHeaders((prev) => prev.map((h, i) => (i === index ? { ...h, ...patch } : h)));
  }

  function removeHeader(index) {
    setExtraHeaders((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.length ? next : [{ key: "", value: "", enabled: true }];
    });
  }

  async function copyResponse() {
    if (response?.body === undefined || response?.body === null) return;
    const text =
      typeof response.body === "object" ? JSON.stringify(response.body, null, 2) : String(response.body);
    try {
      await copyToClipboard(text);
      setCopyOk(true);
      setTimeout(() => setCopyOk(false), 1500);
    } catch {}
  }

  async function copyResult(r, key) {
    const text =
      r.error ||
      (typeof r.response === "object" ? JSON.stringify(r.response, null, 2) : String(r.response ?? ""));
    try {
      await copyToClipboard(text);
      setCopiedResultKey(key);
      setTimeout(() => setCopiedResultKey(null), 1500);
    } catch {}
  }

  async function copyValue(value, key) {
    const text = typeof value === "object" ? JSON.stringify(value, null, 2) : String(value ?? "");
    try {
      await copyToClipboard(text);
      setCopiedResultKey(key);
      setTimeout(() => setCopiedResultKey(null), 1500);
    } catch {}
  }

  // Maps a dataSection component name to the UPDATE Chart field + extractor for the data array
  const SECTION_FIELD_MAP = [
    { match: "DiagnosisRecord", field: "diagnosis", pick: (d) => d?.diagnosis },
    { match: "MedicationRecord", field: "medications", pick: (d) => d?.medicationList || d?.combinedMeds },
    { match: "AllergyRecord", field: "allergies", pick: (d) => d?.allergies },
  ];

  // Open an update card with params + body prefilled
  function sendToUpdate(cardId, params, payload, { collectionKeyVal, subDocVal, entries } = {}) {
    getReturnState.current = ["getChart", "getKnd"].includes(expandedCardId)
      ? { cardId: expandedCardId, response, responseTab, sectionSel, url }
      : null;
    resetCard(cardId);
    const target = CARDS.find((c) => c.id === cardId);
    if (target) setMethod(target.method);
    setCardParams((p) => ({ ...p, [cardId]: params }));
    setBodyMode("stringify");
    setInput(JSON.stringify(payload, null, 2));
    setCollectionKey(collectionKeyVal || "");
    setUseCollectionKey(true);
    setSubDocPathValue(cardId === "updateChart" ? subDocVal || "" : "");
    setUseSubDocPath(cardId === "updateChart" && !!subDocVal);
    if (entries) {
      setCardModes((p) => ({ ...p, [cardId]: "bulk" }));
      setBulkInputMode((p) => ({ ...p, [cardId]: "json" }));
      setCardJson((p) => ({ ...p, [cardId]: JSON.stringify(entries, null, 2) }));
    }
    setSectionPreview(null);
    setExpandedCardId(cardId);
  }

  function backFromCard(cardId) {
    const previous = getReturnState.current;
    getReturnState.current = null;
    if (previous && ["updateChart", "updateKnd"].includes(cardId)) {
      setResponse(previous.response);
      setResponseTab(previous.responseTab);
      setSectionSel(previous.sectionSel);
      setMethod("GET");
      setUrl(previous.url);
      setExpandedCardId(previous.cardId);
    } else {
      resetCard(cardId);
      setExpandedCardId(null);
    }
  }

  function sendSectionsToKnd() {
    if (!sectionPreview) return;
    const { sections } = sectionPreview;
    const kndId = (sections[0]?.k || "").split(".")[0] || cardParams.getKnd?.id || "";
    if (sections.length === 1) {
      sendToUpdate("updateKnd", { id: kndId }, sections[0].d, {
        collectionKeyVal: getItemId(sections[0].d) === sections[0].k ? "" : sections[0].k,
      });
      return;
    }
    sendToUpdate("updateKnd", { id: kndId }, sections.map((s) => s.d));
    setBodyMode("raw");
    setRawBody(JSON.stringify(sections.map((s) => ({
      collectionKey: s.k,
      jsonData: JSON.stringify(s.d),
    })), null, 2));
  }

  function sendSectionsToChart() {
    if (!sectionPreview) return;
    const { sections, resBody } = sectionPreview;
    const res = resBody?.result || {};
    const admitId = res.admitId != null ? String(res.admitId) : cardParams.getChart?.admitId || "";
    const carePeriodId = res.carePeriodId || cardParams.getChart?.carePeriodId || "";
    const mapped = sections.map((section) => ({
      section,
      mapping: SECTION_FIELD_MAP.find((x) => (section.k || "").split(".").pop().includes(x.match)),
    }));
    if (mapped.length > 1 && mapped.some(({ mapping }) => !mapping)) {
      pushToast("error", "UPDATE Chart", "Selected sections include a component without a Chart field. Select supported sections or use UPDATE KND.");
      return;
    }
    const first = mapped[0];
    const payload = first.mapping?.pick(first.section.d) ?? first.section.d;
    const fields = mapped.reduce((groups, { section, mapping }) => {
      if (!mapping) return groups;
      const value = mapping.pick(section.d) ?? section.d;
      groups[mapping.field] = [...(groups[mapping.field] || []), ...(Array.isArray(value) ? value : [value])];
      return groups;
    }, {});
    const entries = mapped.length > 1 ? Object.entries(fields).map(([field, values]) => ({
      admitId,
      field,
      body: JSON.parse(buildStringifiedOutput(values, {
        indent, lineEnding, wrapKey: "jsonData", useCollectionKey: true, autoId: admitId,
        useSubDocPath: !!carePeriodId, subDocPathKey, subDocPathValue: carePeriodId,
        alwaysArray: true,
      })),
    })) : null;
    sendToUpdate(
      "updateChart",
      { admitId, field: first.mapping?.field || "" },
      payload,
      { collectionKeyVal: "", subDocVal: carePeriodId, entries }
    );
  }

  // Send a top-level response field (e.g. result.medications) to UPDATE Chart
  function sendValueToUpdateChart(resBody, key, value) {
    const res = resBody?.result || resBody || {};
    const gp = cardParams.getChart || {};
    sendToUpdate(
      "updateChart",
      {
        admitId: res.admitId != null ? String(res.admitId) : gp.admitId || "",
        field: key,
      },
      value,
      { collectionKeyVal: "", subDocVal: res.carePeriodId || gp.carePeriodId || "" }
    );
  }

  // Chips to copy a single key from the response payload — e.g. result.diagnosis
  function renderKeyChips(resBody, keyPrefix) {
    if (!resBody || typeof resBody !== "object" || Array.isArray(resBody)) return null;
    const src =
      resBody.result && typeof resBody.result === "object" ? resBody.result : resBody;
    const keys = Object.keys(src);
    if (!keys.length) return null;
    const canSendToChart = !resBody?.result?.dataSections;
    return (
      <div className="flex items-center gap-1.5 flex-wrap mb-2">
        <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wide">copy key:</span>
        {keys.map((k) => {
          const chipKey = `${keyPrefix}:${k}`;
          const copied = copiedResultKey === chipKey;
          const dedupCopied = copiedResultKey === `${chipKey}:dedup`;
          const showDedup = Array.isArray(src[k]) && src[k].length > 1;
          const showSend = canSendToChart && src[k] && typeof src[k] === "object";
          const trailing = showDedup || showSend;
          return (
            <span key={k} className="inline-flex items-stretch">
              <button
                onClick={() => copyValue(src[k], chipKey)}
                title={`Copy ${k} only`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono border transition-colors ${
                  trailing ? "rounded-l" : "rounded"
                } ${
                  copied
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                }`}
              >
                {copied ? <Check className="w-3 h-3" /> : null}
                {copied ? "copied" : k}
              </button>
              {showDedup && (
                <button
                  onClick={() => copyDeduped(k, src[k], chipKey)}
                  title={`Copy ${k} with duplicates marked isDeleted + ts+1500 (match: ${dedupFields}, keep ${dedupKeep})`}
                  className={`inline-flex items-center px-1.5 py-0.5 text-[10px] border border-l-0 transition-colors ${
                    showSend ? "" : "rounded-r"
                  } ${
                    dedupCopied
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100"
                  }`}
                >
                  {dedupCopied ? <Check className="w-3 h-3" /> : <ListFilter className="w-3 h-3" />}
                </button>
              )}
              {showSend && (
                <button
                  onClick={() => sendValueToUpdateChart(resBody, k, src[k])}
                  title={`Send ${k} to UPDATE Chart`}
                  className="inline-flex items-center px-1.5 py-0.5 text-[10px] rounded-r border border-l-0 bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 transition-colors"
                >
                  <Send className="w-3 h-3" />
                </button>
              )}
            </span>
          );
        })}
      </div>
    );
  }

  // Multi-select picker for result.dataSections — copies the selected `d` objects as an array
  function renderSectionPicker(resBody, keyPrefix) {
    const sections =
      (resBody?.result && Array.isArray(resBody.result.dataSections) && resBody.result.dataSections) ||
      (Array.isArray(resBody?.dataSections) && resBody.dataSections) ||
      null;
    if (!sections || !sections.length) return null;

    const sel = sectionSel[keyPrefix] || [];
    const open = openSectionPicker === keyPrefix;
    const selKey = `${keyPrefix}:sections`;
    const copied = copiedResultKey === selKey;

    function toggle(k) {
      setSectionSel((prev) => {
        const cur = prev[keyPrefix] || [];
        return {
          ...prev,
          [keyPrefix]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k],
        };
      });
    }

    const selectedSections = sections.filter((s) => sel.includes(s.k));
    const selectedDs = selectedSections.map((s) => s.d);

    return (
      <div className="flex items-center gap-1.5 flex-wrap mb-2">
        <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wide">
          data sections ({sections.length}):
        </span>
        <div className="relative">
          <button
            onClick={() => setOpenSectionPicker(open ? null : keyPrefix)}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded border bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
          >
            Select sections{sel.length ? ` (${sel.length})` : ""}
            <ChevronDown className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <div
              className="fixed inset-0 z-20"
              onClick={() => setOpenSectionPicker(null)}
            />
          )}
          {open && (
            <div className="absolute left-0 z-30 mt-1 w-72 max-h-64 overflow-auto bg-white border border-gray-200 rounded-lg shadow-lg">
              <div className="sticky top-0 flex items-center justify-between gap-2 px-2 py-1.5 bg-gray-50 border-b border-gray-200">
                <button
                  onClick={() =>
                    setSectionSel((prev) => ({ ...prev, [keyPrefix]: sections.map((s) => s.k) }))
                  }
                  className="text-[10px] font-medium text-emerald-700 hover:underline"
                >
                  Select all
                </button>
                <button
                  onClick={() => setSectionSel((prev) => ({ ...prev, [keyPrefix]: [] }))}
                  className="text-[10px] font-medium text-gray-500 hover:underline"
                >
                  Clear
                </button>
              </div>
              {sections.map((s, i) => {
                const label = s.k ? s.k.split(".").pop() : `section ${i + 1}`;
                const checked = sel.includes(s.k);
                return (
                  <label
                    key={s.k || i}
                    className="flex items-center gap-2 px-2 py-1.5 hover:bg-gray-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(s.k)}
                      className="w-3.5 h-3.5 accent-emerald-600"
                    />
                    <span className="text-[11px] font-mono text-gray-700 truncate" title={s.k}>
                      {label}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
        <button
          onClick={() =>
            setSectionPreview({ ds: selectedDs, sections: selectedSections, resBody })
          }
          disabled={!sel.length}
          title="Preview selected d objects as JSON"
          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded border transition-colors ${
            sel.length
              ? "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
              : "bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed"
          }`}
        >
          <Eye className="w-3 h-3" />
          Preview
        </button>
        <button
          onClick={() => copyValue(selectedDs, selKey)}
          disabled={!sel.length}
          title="Copy selected d objects as a JSON array"
          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded border transition-colors ${
            copied
              ? "bg-emerald-600 text-white border-emerald-600"
              : sel.length
              ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
              : "bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed"
          }`}
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? "copied" : `Copy selected (${sel.length})`}
        </button>
      </div>
    );
  }

  function renderResponseCard(res) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-4">
            {res.requestMethod && (
              <span className="px-2.5 py-1 rounded-full text-sm font-semibold bg-gray-200 text-gray-700 font-mono">
                {res.requestMethod}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-sm font-semibold ${
                res.status >= 200 && res.status < 300
                  ? "bg-emerald-100 text-emerald-700"
                  : res.status >= 400
                  ? "bg-red-100 text-red-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              {res.status} {res.statusText || ""}
            </span>
            <span className="flex items-center gap-1 text-sm text-gray-600">
              <Clock className="w-3.5 h-3.5" /> {res.responseTimeMs || 0} ms
            </span>
            <span className="text-sm text-gray-600">{res.size ? `${res.size} bytes` : ""}</span>
            {res.requestUrl && (
              <span className="text-xs text-gray-400 font-mono truncate max-w-md" title={res.requestUrl}>
                {res.requestUrl}
              </span>
            )}
          </div>
          <button
            onClick={copyResponse}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 hover:bg-white hover:shadow-sm rounded-md border border-transparent hover:border-gray-200 transition-all"
          >
            {copyOk ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copyOk ? "Copied" : "Copy"}
          </button>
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
            <>
              {renderKeyChips(res.body, "resp")}
              {renderSectionPicker(res.body, "resp")}
              <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg text-sm font-mono overflow-auto max-h-[500px] whitespace-pre-wrap break-all">
                {typeof res.body === "object" ? JSON.stringify(res.body, null, 2) : String(res.body)}
              </pre>
            </>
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
                  {Object.entries(res.headers || {}).map(([k, v]) => (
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
              {JSON.stringify(res, null, 2)}
            </pre>
          )}
        </div>
      </div>
    );
  }

  async function copyBody() {
    if (!stringifiedBody) return;
    try {
      await copyToClipboard(stringifiedBody);
      setCopiedBody(true);
      setTimeout(() => setCopiedBody(false), 1500);
    } catch {}
  }

  const draftBaseUrl = buildBaseUrl(draft);

  function openLogin() {
    setLoginEnv(settings.env || "working");
    setLoginEnvCustom(settings.envCustom || "");
    setLoginUrl(settings.loginUrl || identityUrl(settings));
    setLoginBasic(settings.loginBasic || DEFAULT_LOGIN_BASIC);
    setLoginUser("");
    setLoginPass("");
    setLoginError("");
    setLoginOpen(true);
  }

  function changeLoginEnv(value, custom = loginEnvCustom) {
    setLoginEnv(value);
    setLoginUrl(identityUrl({ env: value, envCustom: custom }));
  }

  async function doLogin() {
    setLoginError("");
    if (!loginUser.trim()) {
      setLoginError("Username is required.");
      return;
    }
    const uname = loginUser.includes("@")
      ? loginUser.trim()
      : `${loginUser.trim()}@${orgId || ""}.com`;
    setLoginLoading(true);
    try {
      const res = await executePostmanRequest({
        method: "POST",
        url: loginUrl.trim(),
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          authorization: `Basic ${loginBasic.trim()}`,
        },
        body: new URLSearchParams({
          grant_type: "password",
          username: uname,
          password: loginPass,
        }).toString(),
      });
      if (!(res.status >= 200 && res.status < 300)) {
        throw new Error(`Login failed (${res.status} ${res.statusText || ""})`);
      }
      const b = res.body && typeof res.body === "object" ? res.body : {};
      const token = b.access_token;
      let sess = b.kt_session_id || b.ktSessionId;
      if (!sess) {
        const sc = res.headers?.["set-cookie"];
        const m = /kt_session_id=([^;,]+)/.exec(Array.isArray(sc) ? sc.join(";") : String(sc || ""));
        if (m) sess = m[1];
      }
      if (!token && !sess) throw new Error("No access_token / kt_session_id in the login response.");
      const cookieStr = sess ? `kt_session_id=${sess}` : "";
      if (token) setAuthToken(token);
      if (cookieStr) setCookie(cookieStr);
      const next = {
        ...settings,
        authToken: token || authToken,
        cookie: cookieStr || cookie,
        loginUrl: loginUrl.trim(),
        loginBasic: loginBasic.trim(),
      };
      next.credentials = recordCreds(next);
      setSettings(next);
      saveDataCorrectionSettings(next).catch(() => {});
      setLoginOpen(false);
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoginLoading(false);
    }
  }

  function renderBodySection() {
    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
            <Braces className="w-4 h-4 text-emerald-600" /> Request Body
          </h3>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                bodyFileTarget.current = bodyMode === "raw" ? "raw" : "input";
                bodyFileInput.current?.click();
              }}
              disabled={bodyMode === "none"}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-100 disabled:opacity-50 transition-colors"
            >
              <FileUp className="w-3.5 h-3.5" /> Upload JSON
            </button>
            <input
              ref={bodyFileInput}
              type="file"
              accept=".json,.txt,application/json"
              className="hidden"
              onChange={handleBodyFile}
            />
            {BODY_MODES.map((mode) => (
              <label key={mode.id} className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
                <input
                  type="radio"
                  name="dcBodyMode"
                  value={mode.id}
                  checked={bodyMode === mode.id}
                  onChange={() => setBodyMode(mode.id)}
                  className="text-emerald-600 focus:ring-emerald-500"
                />
                {mode.label}
              </label>
            ))}
          </div>
        </div>

        {bodyMode === "raw" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-600">Raw JSON body</span>
              {rawBodyValid && (
                <button
                  onClick={handlePrettifyRaw}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" /> Prettify
                </button>
              )}
            </div>
            <textarea
              value={rawBody}
              onChange={(e) => setRawBody(e.target.value)}
              rows={10}
              spellCheck={false}
              placeholder='[{ "collectionKey": "...", "jsonData": "{...}" }]'
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
            />
            {rawBodyValid === false && (
              <p className="flex items-center gap-1.5 text-xs text-red-500">
                <AlertCircle className="w-3.5 h-3.5" /> Invalid JSON — will be sent as raw text.
              </p>
            )}
          </div>
        )}

        {bodyMode === "stringify" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-gray-700">Input JSON</label>
                  <div className="flex items-center gap-2">
                    {parseResult.valid && (
                      <button
                        onClick={handlePrettify}
                        className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" /> Prettify
                      </button>
                    )}
                    {parseResult.valid && (
                      <button
                        onClick={handleDedupInput}
                        title={`Find duplicates in record arrays (match: ${dedupFields}), mark isDeleted + ts+1500, keep ${dedupKeep}`}
                        className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-amber-50 text-amber-700 rounded-lg border border-amber-200 hover:bg-amber-100 transition-colors"
                      >
                        <ListFilter className="w-3 h-3" /> Dedup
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
                  onChange={(e) => setInput(e.target.value)}
                  rows={12}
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
                        {isArray && (
                          <span className="text-gray-400 ml-1">({items.length} items → array output)</span>
                        )}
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
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-gray-700">Body to send</label>
                  {stringifiedBody && (
                    <button
                      onClick={copyBody}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors"
                    >
                      {copiedBody ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedBody ? "Copied!" : "Copy"}
                    </button>
                  )}
                </div>
                <pre
                  className={`w-full min-h-[16rem] max-h-[400px] overflow-auto px-3 py-2.5 border rounded-lg font-mono text-xs leading-5 whitespace-pre-wrap break-all ${
                    stringifiedBody
                      ? "bg-gray-900 text-gray-100 border-gray-700"
                      : "bg-gray-50 text-gray-400 border-gray-200"
                  }`}
                >
                  {stringifiedBody || "Output will appear here…"}
                </pre>
                {envelopeWarning && (
                  <p className="flex items-center gap-1.5 text-xs text-amber-600">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {envelopeWarning}
                  </p>
                )}
              </div>
            </div>

            {/* Options bar */}
            <div className="flex flex-wrap items-end gap-5 bg-gray-50 rounded-xl border border-gray-200 p-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Indent (spaces)</label>
                <div className="flex gap-1">
                  {[2, 4, 8].map((n) => (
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

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Line Ending</label>
                <div className="flex gap-1">
                  {[
                    { val: "\\r\\n", label: "\\r\\n (CRLF)" },
                    { val: "\\n", label: "\\n (LF)" },
                  ].map(({ val, label }) => (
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

              <div className="min-w-[150px]">
                <label className="block text-xs font-medium text-gray-600 mb-1">Wrap in key</label>
                <input
                  type="text"
                  value={wrapKey}
                  onChange={(e) => setWrapKey(e.target.value)}
                  placeholder="e.g. jsonData"
                  className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={useCollectionKey}
                    onChange={(e) => setUseCollectionKey(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-xs font-medium text-gray-700">collectionKey</span>
                </label>
                {useCollectionKey && (
                  <input
                    type="text"
                    value={collectionKey}
                    onChange={(e) => setCollectionKey(e.target.value)}
                    placeholder="Uses item ID when blank"
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={useSubDocPath}
                    onChange={(e) => setUseSubDocPath(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-xs font-medium text-gray-700">subDocPathParams</span>
                </label>
                {useSubDocPath && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={subDocPathKey}
                      onChange={(e) => setSubDocPathKey(e.target.value)}
                      placeholder="Key (e.g. EpisodeId)"
                      className="w-32 px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                    <input
                      type="text"
                      value={subDocPathValue}
                      onChange={(e) => setSubDocPathValue(e.target.value)}
                      placeholder={expandedCardId === "updateChart" ? "Care period ID — blank uses charts/{admitId}/fields/{field}" : "Value"}
                      className="w-64 px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-gray-700 flex items-center gap-1">
                  <ListFilter className="w-3.5 h-3.5 text-amber-600" /> Dedup
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={dedupFields}
                    onChange={(e) => setDedupFields(e.target.value)}
                    placeholder="code,description | name"
                    title="Fields records are matched on to find duplicates. Comma = all fields must match; | = alternative field-sets"
                    className="w-52 px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                  <select
                    value={dedupKeep}
                    onChange={(e) => setDedupKeep(e.target.value)}
                    title="Which record to keep when duplicates are found — the rest get isDeleted + ts+1500"
                    className="px-2 py-1.5 border border-gray-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="newest">keep newest</option>
                    <option value="oldest">keep oldest</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="max-w-6xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <FilePenLine className="w-6 h-6 text-emerald-600" /> Data Correction
            </h2>
            <p className="text-gray-500 mt-1">
              Execute API calls (GET / POST / PUT) with bearer token and cookie auth.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={openLogin}
              title="Login to fetch access token + session cookie"
              className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 hover:text-emerald-700 transition-colors"
            >
              <LogIn className="w-4 h-4" /> Login
            </button>
            <button
              onClick={openSettings}
              title="Session settings (agency, env, type, auth)"
              className="p-2.5 bg-white border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-50 hover:text-emerald-700 transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={() => execute()}
              disabled={loading || !url.trim()}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" /> {loading ? "Executing..." : "Execute"}
            </button>
          </div>
        </div>

        <ErrorBanner message={error} />

        {/* Quick action cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {CARDS.map((card) => {
            const Icon = card.icon;
            const isGet = card.method === "GET";
            const run = bulkRuns[card.id];
            const hasResults = run && run.results.length > 0;
            const okCount = run?.results.filter((r) => r.ok).length ?? 0;
            return (
              <button
                key={card.id}
                onClick={() => {
                  resetCard(card.id);
                  setExpandedCardId(card.id);
                }}
                className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-3 text-left hover:border-emerald-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${isGet ? "text-emerald-600" : "text-amber-600"}`} />
                    <h3 className="text-sm font-semibold text-gray-800">{card.title}</h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide ${
                      isGet ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {card.method}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-gray-500 break-all leading-4">
                  {baseUrl}/{resolvePath(card.path)}
                </p>
                <div className="flex items-center justify-between">
                  {hasResults ? (
                    <span className="text-[11px] font-medium text-gray-500">
                      <span className="text-emerald-600">{okCount} ok</span>
                      {run.results.length - okCount > 0 && (
                        <span className="text-red-500"> · {run.results.length - okCount} failed</span>
                      )}
                    </span>
                  ) : (
                    <span className="text-[11px] text-gray-400">Single or bulk run</span>
                  )}
                  <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3 h-3" /> Open
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Request card */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
          <div className="flex gap-3">
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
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
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://smhsc.kantimehealth.net/phx/api/..."
              spellCheck={false}
              className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-gray-400" />
            <span className="text-xs font-medium text-gray-500">Base:</span>
            <button
              onClick={() => setUrl(`${baseUrl}/`)}
              title="Click to use as URL"
              className="px-2.5 py-1 font-mono text-xs font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition-colors"
            >
              {baseUrl}
            </button>
            <span className="text-[11px] text-gray-400">
              ({settings.agency} · {settings.env}
              {settings.env === "other" && settings.envCustom ? `:${settings.envCustom}` : ""} · {settings.type}
              {orgId ? ` · org ${orgId}` : ""})
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-emerald-600" /> Authorization Bearer Token
              </label>
              <textarea
                value={authToken}
                onChange={(e) => setAuthToken(e.target.value)}
                placeholder="eyJhbGciOiJSUzI1NiIs..."
                rows={3}
                spellCheck={false}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1 flex items-center gap-1.5">
                <Cookie className="w-3.5 h-3.5 text-amber-600" /> Cookie
              </label>
              <textarea
                value={cookie}
                onChange={(e) => setCookie(e.target.value)}
                placeholder="kt_session_id=..."
                rows={3}
                spellCheck={false}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
              />
            </div>
          </div>

          {/* Extra headers */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-2">
              Extra headers <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <div className="space-y-2">
              {extraHeaders.map((h, i) => (
                <div key={i} className="grid grid-cols-[auto_1fr_1fr_auto] gap-2 items-center">
                  <input
                    type="checkbox"
                    checked={h.enabled}
                    onChange={(e) => updateHeader(i, { enabled: e.target.checked })}
                    className="w-4 h-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500"
                  />
                  <input
                    type="text"
                    value={h.key}
                    onChange={(e) => updateHeader(i, { key: e.target.value })}
                    placeholder="Header"
                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                  <input
                    type="text"
                    value={h.value}
                    onChange={(e) => updateHeader(i, { value: e.target.value })}
                    placeholder="Value"
                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                  <button onClick={() => removeHeader(i)} className="p-1.5 text-gray-400 hover:text-red-500">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                onClick={() => setExtraHeaders((prev) => [...prev, { key: "", value: "", enabled: true }])}
                className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium"
              >
                <Plus className="w-3.5 h-3.5" /> Add header
              </button>
            </div>
          </div>
        </div>

        {/* Body card — always visible so the update cards can use it even when the main method is GET/DELETE */}
        {renderBodySection()}

        {/* Response card */}
        {response && renderResponseCard(response)}
      </div>

      {/* Expanded card page */}
      {expandedCardId === "kndMetadataEvent" && (
        <div className="fixed inset-0 z-40 bg-gray-50 overflow-auto">
          <div className="max-w-4xl mx-auto p-8 space-y-5">
            <button onClick={() => setExpandedCardId(null)} className="flex items-center gap-2 text-sm text-gray-600 hover:text-emerald-700">
              <ArrowLeft className="w-4 h-4" /> Back to Data Correction
            </button>
            <UpdateKndMetadataEvent baseUrl={baseUrl} authToken={authToken} cookie={cookie} showProgressToast={showMetadataProgressToast} />
          </div>
        </div>
      )}
      {expandedCardId && expandedCardId !== "kndMetadataEvent" && (() => {
        const card = CARDS.find((c) => c.id === expandedCardId);
        if (!card) return null;
        const Icon = card.icon;
        const isGet = card.method === "GET";
        const mode = cardModes[card.id] || "single";
        const cardText = cardJson[card.id] || "";
        const bulk = parseBulkEntries(cardText, card);
        const inputMode = bulkInputMode[card.id] || "json";
        const rows = getRows(card.id);
        const fields = card.id === "extDepends" && edepsAction === "remove"
          ? cardFields(card).filter((f) => f.key !== "data")
          : cardFields(card);
        const filledRowCount = rows.filter(
          (r) => fields.some((f) => (r.params[f.key] || "").trim()) || (r.body || "").trim()
        ).length;
        const isKnd = card.id === "getKnd";
        const kndField = isKnd ? effectiveKndField(bulk.entries, kndKeyField) : { field: "", keys: [] };
        const updateKndField = card.id === "updateKnd"
          ? effectiveKndField(bulk.entries, updateKndKeyField, true)
          : { field: "", keys: [] };
        const kndResolved = isKnd ? resolveKndEntries(bulk.entries, kndField.field) : null;
        const entryCount =
          inputMode === "json" ? (kndResolved ? kndResolved.entries.length : bulk.entries.length) : filledRowCount;
        const run = bulkRuns[card.id];
        const componentOut =
          isKnd && run && !run.running && run.component
            ? extractComponentSections(run.results, run.component)
            : null;
        const running = runningCard === card.id || run?.running;
        const okCount = run?.results.filter((r) => r.ok).length ?? 0;
        return (
          <div className="fixed inset-0 z-40 bg-gray-50 overflow-auto">
            <div className="max-w-4xl mx-auto p-8 space-y-5">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => backFromCard(card.id)}
                    className="p-2 bg-white border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-emerald-700 transition-colors"
                    title={getReturnState.current && ["updateChart", "updateKnd"].includes(card.id) ? `Back to ${CARDS.find((c) => c.id === getReturnState.current.cardId)?.title}` : "Back to Data Correction"}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                      <Icon className={`w-5 h-5 ${isGet ? "text-emerald-600" : "text-amber-600"}`} />
                      {card.title}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide align-middle ${
                          isGet ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {extDependsRemove(card) ? "DELETE" : card.method}
                      </span>
                    </h2>
                    <p className="font-mono text-xs text-gray-500 mt-1 break-all">
                      {baseUrl}/{resolvePath(extDependsRemove(card) ? card.removePath : card.path)}
                    </p>
                  </div>
                </div>
              </div>

              {card.id === "fireKndEvent" ? (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-2">
                  <label className="block text-xs font-semibold text-gray-600" htmlFor="knd-event-name">Event name</label>
                  <input
                    id="knd-event-name"
                    type="text"
                    value={kndEvent}
                    onChange={(e) => setKndEvent(e.target.value)}
                    placeholder="evt_sf_undo_accepted"
                    spellCheck={false}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                  <p className="text-xs text-gray-500">Sends {"{ event, data: null }"} using the Bearer token and kt_session_id cookie from Data Correction. Bulk requests are spaced 200 ms apart.</p>
                </div>
              ) : !isGet && !card.noBody && (
                <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>
                    Body comes from the <strong>Request Body</strong> section on the main page unless bulk
                    entries include their own <code className="bg-amber-100 px-1 rounded">body</code>.
                  </span>
                </div>
              )}

              {card.id === "setClientSign" && (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-2">
                  <label className="block text-sm font-semibold text-gray-700" htmlFor="client-sign-enabled">Client sign</label>
                  <select
                    id="client-sign-enabled"
                    value={String(clientSignEnabled)}
                    onChange={(e) => setClientSignEnabled(e.target.value === "true")}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                  >
                    <option value="false">Disable (false)</option>
                    <option value="true">Enable (true)</option>
                  </select>
                  <p className="text-xs text-gray-500">Uses the selected agency's Org ID and existing authorization. Sends a PUT with no request body.</p>
                </div>
              )}

              {card.id === "extDepends" && (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-2">
                  <label className="block text-sm font-semibold text-gray-700" htmlFor="edeps-action">Action</label>
                  <select
                    id="edeps-action"
                    value={edepsAction}
                    onChange={(e) => setEdepsAction(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                  >
                    <option value="add">Add — POST ext-depends {"{ res, data }"}</option>
                    <option value="remove">Remove — DELETE ext-depends/{"{res}"}</option>
                  </select>
                  <p className="text-xs text-gray-500">
                    {edepsAction === "add"
                      ? 'Sends { "res": "<res>", "data": "<comma-separated keys>" } — e.g. res=chart, data=address,care_team,orders.'
                      : "Sends DELETE with no request body — removes the whole res bucket (e.g. chart)."}
                  </p>
                </div>
              )}

              {/* Mode tabs */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
                <div className="flex border-b border-gray-200">
                  {["single", "bulk"].map((m) => (
                    <button
                      key={m}
                      onClick={() => setCardModes((prev) => ({ ...prev, [card.id]: m }))}
                      className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors capitalize ${
                        mode === m
                          ? "border-emerald-600 text-emerald-700"
                          : "border-transparent text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      {m === "single" ? "Single" : "Bulk (JSON)"}
                    </button>
                  ))}
                </div>

                <div className="p-5 space-y-4">
                  {mode === "single" ? (
                    <div className="space-y-3">
                      <div className={`grid gap-3 ${cardFields(card).length > 1 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1"}`}>
                        {cardFields(card).map((f) => (
                          <div key={f.key}>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">{f.label}</label>
                            <input
                              type="text"
                              value={(cardParams[card.id] || {})[f.key] || ""}
                              onChange={(e) =>
                                setCardParams((prev) => ({
                                  ...prev,
                                  [card.id]: { ...(prev[card.id] || {}), [f.key]: e.target.value },
                                }))
                              }
                              onKeyDown={(e) => e.key === "Enter" && runCard(card)}
                              placeholder={f.placeholder}
                              spellCheck={false}
                              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                            />
                          </div>
                        ))}
                      </div>
                      <button
                        onClick={() => runCard(card)}
                        disabled={loading}
                        className={`w-full flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 ${
                          isGet
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "bg-amber-500 text-white hover:bg-amber-600"
                        }`}
                      >
                        {runningCard === card.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        {runningCard === card.id ? "Running..." : "Run"}
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Input style toggle */}
                      <div className="flex items-center justify-between">
                        <div className="flex gap-1 bg-gray-100 rounded-lg p-0.5 w-fit">
                          {[
                            ["json", "Paste / Upload JSON"],
                            ["rows", "Row builder"],
                          ].map(([m, label]) => (
                            <button
                              key={m}
                              onClick={() => setBulkInputMode((prev) => ({ ...prev, [card.id]: m }))}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                                inputMode === m
                                  ? "bg-white text-emerald-700 shadow-sm"
                                  : "text-gray-500 hover:text-gray-700"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <span
                          className={`text-xs font-medium ${
                            inputMode === "json" && bulk.error ? "text-red-500" : "text-emerald-600"
                          }`}
                        >
                          {inputMode === "json"
                            ? bulk.error
                              ? "Invalid JSON"
                              : cardText.trim()
                                ? `${entryCount} ${entryCount === 1 ? "entry" : "entries"}`
                                : ""
                            : `${filledRowCount} ${filledRowCount === 1 ? "entry" : "entries"}`}
                        </span>
                      </div>

                      {inputMode === "json" ? (
                        <>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => fileInputs.current[card.id]?.click()}
                              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-gray-50 text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
                            >
                              <FileUp className="w-3.5 h-3.5" /> Upload JSON file
                            </button>
                            <input
                              ref={(el) => (fileInputs.current[card.id] = el)}
                              type="file"
                              accept=".json,.txt,application/json"
                              className="hidden"
                              onChange={(e) => handleFile(card.id, e)}
                            />
                            {cardText && (
                              <button
                                onClick={() => setCardJson((prev) => ({ ...prev, [card.id]: "" }))}
                                className="text-xs text-red-400 hover:text-red-600"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                          <textarea
                            value={cardText}
                            onChange={(e) => setCardJson((prev) => ({ ...prev, [card.id]: e.target.value }))}
                            rows={12}
                            spellCheck={false}
                            placeholder={
                              card.bulkPlaceholder ||
                              (isGet
                                ? '[\n  "01M66D40JNCKCKV4ZBFFTTQ8EH",\n  "01JXXXXXXXXXXXXXXXXXXXXX"\n]\n\nor\n\n[\n  { "id": "01M66D40JNCKCKV4ZBFFTTQ8EH" }\n]'
                                : '[\n  "ID1",\n  "ID2"\n]\n\nor\n\n[\n  { "id": "ID1", "body": { "...": "..." } },\n  { "keyspace_id": "ID2", "body": { "...": "..." } }\n]\n\nor\n\n[\n  { "collectionKey": "ID1.comp_key", "jsonData": "{...}" }\n]')
                            }
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
                          />
                          {bulk.error && (
                            <p className="flex items-center gap-1.5 text-xs text-red-500">
                              <AlertCircle className="w-3.5 h-3.5" /> {bulk.error}
                            </p>
                          )}
                          {card.id === "updateKnd" && !!bulk.entries.length && (
                            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                              <label className="block text-xs font-semibold text-gray-600 mb-1">Keyspace ID field</label>
                              {updateKndField.keys.length > 1 ? (
                                <select
                                  value={updateKndField.field}
                                  onChange={(e) => setUpdateKndKeyField(e.target.value)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs bg-white"
                                >
                                  <option value="">Select the field to use…</option>
                                  {updateKndField.keys.map((k) => <option key={k} value={k}>{k}</option>)}
                                </select>
                              ) : (
                                <p className="text-xs font-mono text-gray-700">
                                  {updateKndField.field || "Using entry ID or d.CollectionKey"}
                                </p>
                              )}
                              <p className="text-[11px] text-gray-500 mt-1">The selected value determines the KND URL; d.CollectionKey determines the component key in the body.</p>
                            </div>
                          )}
                          {isKnd && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                              <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">Keyspace ID field</label>
                                <select
                                  value={kndField.field}
                                  onChange={(e) => setKndKeyField(e.target.value)}
                                  disabled={!kndField.keys.length}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs bg-white disabled:bg-gray-100"
                                >
                                  {!kndField.keys.length && <option value="">— paste JSON objects to pick a field —</option>}
                                  {kndField.keys.length > 0 && !kndField.field && <option value="">Select a field…</option>}
                                  {kndField.keys.map((k) => (
                                    <option key={k} value={k}>{k}</option>
                                  ))}
                                </select>
                                {kndField.field && kndResolved && (
                                  <p className="text-[11px] text-gray-500 mt-1">
                                    {kndResolved.entries.length} unique ID{kndResolved.entries.length === 1 ? "" : "s"}
                                    {kndResolved.skipped > 0 && ` · ${kndResolved.skipped} skipped (null/empty)`}
                                    {kndResolved.duplicates > 0 && ` · ${kndResolved.duplicates} duplicate${kndResolved.duplicates === 1 ? "" : "s"} removed`}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">Specific component (optional)</label>
                                <input
                                  type="text"
                                  value={kndComponent}
                                  onChange={(e) => setKndComponent(e.target.value)}
                                  placeholder="clskldcmn_PsychosocialProblems_1_0"
                                  spellCheck={false}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs bg-white"
                                />
                                <p className="text-[11px] text-gray-500 mt-1">Output only {"{ keyspace_id, d }"} for this component.</p>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="space-y-3">
                          {rows.map((row, i) => (
                            <div key={i} className="border border-gray-200 rounded-lg p-3 space-y-2 bg-gray-50">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-medium text-gray-400">#{i + 1}</span>
                                <button
                                  onClick={() =>
                                    setRows(
                                      card.id,
                                      rows.length > 1
                                        ? rows.filter((_, j) => j !== i)
                                        : [{ params: {}, body: "" }]
                                    )
                                  }
                                  className="p-1 text-gray-400 hover:text-red-500"
                                  title="Remove row"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <div
                                className="grid gap-2"
                                style={{ gridTemplateColumns: `repeat(${fields.length}, minmax(0,1fr))` }}
                              >
                                {fields.map((f) => (
                                  <input
                                    key={f.key}
                                    type="text"
                                    value={row.params[f.key] || ""}
                                    onChange={(e) =>
                                      setRows(
                                        card.id,
                                        rows.map((r, j) =>
                                          j === i
                                            ? { ...r, params: { ...r.params, [f.key]: e.target.value } }
                                            : r
                                        )
                                      )
                                    }
                                    placeholder={f.label}
                                    spellCheck={false}
                                    className="px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
                                  />
                                ))}
                              </div>
                              {!isGet && !card.noBody && card.id !== "fireKndEvent" && (
                                <div className="flex items-center gap-3">
                                  <button
                                    onClick={() => openRowBodyEditor(card.id, i)}
                                    className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:text-emerald-700"
                                  >
                                    <Braces className="w-3.5 h-3.5" />
                                    {(row.body || "").trim() ? "Edit body JSON" : "Add body JSON"}
                                  </button>
                                  {(row.body || "").trim() ? (
                                    <>
                                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                                        <CheckCircle className="w-3 h-3" /> body set
                                      </span>
                                      <button
                                        onClick={() => clearRowBody(card.id, i)}
                                        className="text-[11px] text-red-400 hover:text-red-600"
                                      >
                                        Clear
                                      </button>
                                    </>
                                  ) : (
                                    <span className="text-[11px] text-gray-400">
                                      falls back to Request Body below
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                          <button
                            onClick={() => setRows(card.id, [...rows, { params: {}, body: "" }])}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add row
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between">
                        <p className="text-[11px] text-gray-400">
                          Params resolved per entry: {fields.map((f) => f.key).join(", ")}
                        </p>
                        <button
                          onClick={() => (inputMode === "json" ? runBulk(card) : runRows(card))}
                          disabled={loading || run?.running}
                          className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 ${
                            isGet
                              ? "bg-emerald-600 text-white hover:bg-emerald-700"
                              : "bg-amber-500 text-white hover:bg-amber-600"
                          }`}
                        >
                          {run?.running ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                          {run?.running
                            ? `Running ${run.results.length}/${entryCount}...`
                            : `Run All${entryCount ? ` (${entryCount})` : ""}`}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Body section — confirm stringified output before Run */}
              {!isGet && card.id !== "fireKndEvent" && renderBodySection()}

              {/* Single-run response */}
              {mode === "single" && response && renderResponseCard(response)}

              {/* GET KND — specific component output */}
              {componentOut && (
                <div className="bg-white rounded-xl border border-emerald-200 shadow-sm overflow-hidden">
                  <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-emerald-200 bg-emerald-50 flex-wrap">
                    <div>
                      <h3 className="text-sm font-semibold text-gray-800">
                        Component output: <span className="font-mono">{run.component}</span>
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        <span className="text-emerald-600 font-medium">{componentOut.found.length} found</span>
                        {componentOut.notFound.length > 0 && <span className="text-amber-600"> · {componentOut.notFound.length} without this component</span>}
                        {componentOut.failed.length > 0 && <span className="text-red-500"> · {componentOut.failed.length} request{componentOut.failed.length === 1 ? "" : "s"} failed</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => copyValue(componentOut.found, "knd-component-out")}
                        className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-900"
                      >
                        {copiedResultKey === "knd-component-out" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedResultKey === "knd-component-out" ? "Copied" : "Copy"}
                      </button>
                      <button
                        onClick={() => downloadJson(componentOut.found, `${run.component}_output.json`)}
                        className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-900"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </button>
                    </div>
                  </div>
                  {(componentOut.notFound.length > 0 || componentOut.failed.length > 0) && (
                    <div className="px-5 py-2 text-[11px] text-gray-500 border-b border-gray-100 space-y-0.5">
                      {componentOut.notFound.length > 0 && (
                        <p className="break-all">No component: <span className="font-mono">{componentOut.notFound.join(", ")}</span></p>
                      )}
                      {componentOut.failed.length > 0 && (
                        <p className="break-all">Failed: <span className="font-mono">{componentOut.failed.join(", ")}</span></p>
                      )}
                    </div>
                  )}
                  {componentOut.found.length > COMPONENT_PREVIEW_LIMIT && (
                    <p className="px-5 py-2 text-[11px] text-amber-700 bg-amber-50 border-b border-amber-100">
                      Showing first {COMPONENT_PREVIEW_LIMIT} of {componentOut.found.length} — use Copy or Download for the full output.
                    </p>
                  )}
                  <pre className="bg-gray-900 text-gray-100 p-4 text-[11px] font-mono overflow-auto max-h-[480px] whitespace-pre-wrap break-all">
                    {JSON.stringify(componentOut.found.slice(0, COMPONENT_PREVIEW_LIMIT), null, 2)}
                  </pre>
                </div>
              )}

              {/* Results */}
              {run && run.results.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 bg-gray-50">
                    <div className="flex items-center gap-3">
                      <h3 className="text-sm font-semibold text-gray-800">Results</h3>
                      <span className="text-xs text-gray-500">
                        {run.running ? "Running…" : "Done"} —{" "}
                        <span className="text-emerald-600 font-medium">{okCount} ok</span>
                        {run.results.length - okCount > 0 && (
                          <span className="text-red-500 font-medium">
                            {" "}
                            · {run.results.length - okCount} failed
                          </span>
                        )}
                      </span>
                    </div>
                    {!run.running && (
                      <div className="flex items-center gap-3">
                        {card.id === "fireKndEvent" && (
                          <>
                            <button onClick={() => downloadEventResults(run.results, true)} className="text-xs text-emerald-700 hover:text-emerald-900">Download successes</button>
                            <button onClick={() => downloadEventResults(run.results, false)} className="text-xs text-red-600 hover:text-red-800">Download failures</button>
                          </>
                        )}
                        <button
                          onClick={() => setBulkRuns((prev) => ({ ...prev, [card.id]: null }))}
                          className="text-xs text-gray-400 hover:text-gray-600"
                        >
                          Clear results
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="divide-y divide-gray-100 max-h-[480px] overflow-auto">
                    {run.results.map((r, i) => {
                      const key = `${card.id}:${i}`;
                      const open = openResultKey === key;
                      return (
                        <div key={i}>
                          <button
                            onClick={() => setOpenResultKey(open ? null : key)}
                            className={`w-full flex items-center gap-3 px-5 py-2.5 text-left text-sm hover:bg-gray-50 transition-colors ${
                              open ? "bg-gray-50" : ""
                            }`}
                          >
                            <span className="w-6 text-[11px] text-gray-400">{i + 1}</span>
                            <span className="flex-1 font-mono text-xs text-gray-700 truncate">{r.id}</span>
                            <span className="text-[11px] text-gray-400">{r.timeMs}ms</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                r.ok ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                              }`}
                            >
                              {r.error ? "ERR" : `${r.status} ${r.statusText || ""}`}
                            </span>
                          </button>
                          {open && (
                            <div className="px-5 pb-3">
                              <pre className="bg-gray-900 text-gray-100 p-3 rounded-lg text-[11px] font-mono overflow-auto max-h-64 whitespace-pre-wrap break-all">
                                {r.error ||
                                  (r.sections
                                    ? JSON.stringify(r.sections, null, 2)
                                    : typeof r.response === "object"
                                    ? JSON.stringify(r.response, null, 2)
                                    : String(r.response ?? ""))}
                              </pre>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Per-result response sections — skipped when a component filter is set */}
              {run && !run.running && !run.component && run.results.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-gray-800">
                    Responses <span className="text-gray-400 font-normal">({run.results.length})</span>
                  </h3>
                  {run.results.map((r, i) => {
                    const key = `${card.id}:resp:${i}`;
                    return (
                      <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-gray-200 bg-gray-50">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-[11px] text-gray-400 flex-shrink-0">{i + 1}</span>
                            {r.method && (
                              <span className="flex-shrink-0 px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 font-mono text-[10px] font-bold">
                                {r.method}
                              </span>
                            )}
                            <span className="font-mono text-xs text-gray-700 truncate">{r.id || "(no id)"}</span>
                            <span
                              className={`flex-shrink-0 px-2 py-0.5 rounded text-[10px] font-bold ${
                                r.ok ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                              }`}
                            >
                              {r.error ? "ERR" : `${r.status} ${r.statusText || ""}`}
                            </span>
                            <span className="text-[11px] text-gray-400 flex-shrink-0">{r.timeMs}ms</span>
                          </div>
                          <button
                            onClick={() => copyResult(r, key)}
                            className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-600 hover:bg-white hover:shadow-sm rounded-md border border-transparent hover:border-gray-200 transition-all"
                          >
                            {copiedResultKey === key ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedResultKey === key ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <div className="px-4 pt-3">
                          {renderKeyChips(r.response, key)}
                          {renderSectionPicker(r.response, key)}
                        </div>
                        <pre className="mx-4 mb-4 p-4 bg-gray-900 text-gray-100 text-xs font-mono overflow-auto max-h-96 whitespace-pre-wrap break-all rounded-lg">
                          {r.error ||
                            (typeof r.response === "object"
                              ? JSON.stringify(r.response, null, 2)
                              : String(r.response ?? ""))}
                        </pre>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Selected data sections preview modal */}
      {sectionPreview && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSectionPreview(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-4xl max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                <Eye className="w-4 h-4 text-emerald-600" />
                Selected sections ({sectionPreview.ds.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={sendSectionsToChart}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-md border border-amber-200 transition-all"
                  title="Open UPDATE Chart prefilled with the selected section data"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send to Update Chart
                </button>
                <button
                  onClick={sendSectionsToKnd}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md border border-emerald-200 transition-all"
                  title="Open UPDATE KND prefilled with the selected sections"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send to Update KND
                </button>
                <button
                  onClick={() => copyValue(sectionPreview.ds, "sectionPreview")}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded-md border border-gray-200 transition-all"
                >
                  {copiedResultKey === "sectionPreview" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedResultKey === "sectionPreview" ? "Copied" : "Copy"}
                </button>
                <button
                  onClick={() => setSectionPreview(null)}
                  className="p-1 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-auto">
              <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg text-xs font-mono overflow-auto max-h-[70vh] whitespace-pre-wrap break-all">
                {JSON.stringify(sectionPreview.ds, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Row body editor modal */}
      {rowBodyEditor && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-5xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                <Braces className="w-4 h-4 text-emerald-600" />
                Body JSON — row #{rowBodyEditor.index + 1}
              </h3>
              <button onClick={() => setRowBodyEditor(null)} className="p-1 text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-gray-700">Input JSON</label>
                    {rowBodyInput && (
                      <button onClick={() => setRowBodyInput("")} className="text-xs text-red-400 hover:text-red-600">
                        Clear
                      </button>
                    )}
                  </div>
                  <textarea
                    value={rowBodyInput}
                    onChange={(e) => setRowBodyInput(e.target.value)}
                    rows={14}
                    spellCheck={false}
                    autoFocus
                    placeholder={'Paste a JSON object here...\n{\n  "id": "abc",\n  "status": "active"\n}'}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
                  />
                  {!rowParse.empty && (
                    <div className="flex items-center gap-1.5 text-xs">
                      {rowParse.valid ? (
                        <>
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-emerald-600 font-medium">Valid JSON</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                          <span className="text-red-500 font-medium">Invalid JSON —</span>
                          <span className="text-red-400 font-mono">{rowParse.error}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Output */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-gray-700">Body to send</label>
                  </div>
                  <pre
                    className={`w-full min-h-[21rem] max-h-[55vh] overflow-auto px-3 py-2.5 border rounded-lg font-mono text-xs leading-5 whitespace-pre-wrap break-all ${
                      rowStringified
                        ? "bg-gray-900 text-gray-100 border-gray-700"
                        : "bg-gray-50 text-gray-400 border-gray-200"
                    }`}
                  >
                    {rowStringified || "Converted output will appear here…"}
                  </pre>
                </div>
              </div>
              <p className="text-[11px] text-gray-400 mt-3">
                Conversion uses the Request Body options (wrap key, collectionKey, subDocPathParams, indent, line ending).
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 p-4 border-t border-gray-200 bg-gray-50 rounded-b-xl">
              <button
                onClick={() => setRowBodyEditor(null)}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={saveRowBody}
                disabled={!rowStringified}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" /> Save body
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Login modal */}
      {loginOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-md">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                <LogIn className="w-4 h-4 text-emerald-600" /> Login — fetch token & cookie
              </h3>
              <button onClick={() => setLoginOpen(false)} className="p-1 text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Environment</label>
                <div className={`grid gap-2 ${loginEnv === "other" ? "grid-cols-2" : "grid-cols-1"}`}>
                  <select
                    value={loginEnv}
                    onChange={(e) => changeLoginEnv(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                  >
                    {ENVS.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.label}
                      </option>
                    ))}
                  </select>
                  {loginEnv === "other" && (
                    <input
                      type="text"
                      value={loginEnvCustom}
                      onChange={(e) => {
                        setLoginEnvCustom(e.target.value);
                        setLoginUrl(identityUrl({ env: "other", envCustom: e.target.value }));
                      }}
                      placeholder="env suffix (e.g. qa)"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Username</label>
                <input
                  type="text"
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && doLogin()}
                  placeholder={`ava@${orgId || "orgid"}.com`}
                  spellCheck={false}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                />
                {orgId && !loginUser.includes("@") && loginUser.trim() && (
                  <p className="text-[11px] text-gray-400 mt-1 font-mono">
                    → {loginUser.trim()}@{orgId}.com
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Password</label>
                <input
                  type="password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && doLogin()}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Token URL</label>
                <input
                  type="text"
                  value={loginUrl}
                  onChange={(e) => setLoginUrl(e.target.value)}
                  spellCheck={false}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Basic Authorization</label>
                <textarea
                  value={loginBasic}
                  onChange={(e) => setLoginBasic(e.target.value)}
                  rows={2}
                  spellCheck={false}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-[11px] focus:ring-2 focus:ring-emerald-500 outline-none resize-y"
                />
              </div>
              {loginError && (
                <p className="flex items-center gap-1.5 text-xs text-red-500">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" /> {loginError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 p-4 border-t border-gray-200 bg-gray-50 rounded-b-xl">
              <button
                onClick={() => setLoginOpen(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={doLogin}
                disabled={loginLoading}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
              >
                {loginLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
                {loginLoading ? "Logging in..." : "Get Token"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-lg max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                <Settings className="w-4 h-4 text-emerald-600" /> Session Settings
              </h3>
              <button onClick={() => setSettingsOpen(false)} className="p-1 text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Agency */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Agency</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={draft.agency}
                    onChange={(e) => changeDraftTarget({ agency: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                  >
                    {(draft.agencies || []).map((a) => (
                      <option key={a.name} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={(draft.agencies || []).find((a) => a.name === draft.agency)?.orgId || ""}
                    onChange={(e) => setAgencyOrgId(e.target.value)}
                    placeholder="Org ID (e.g. 6014)"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={newAgency}
                    onChange={(e) => setNewAgency(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addAgency()}
                    placeholder="Add agency name"
                    className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <input
                    type="text"
                    value={newAgencyOrgId}
                    onChange={(e) => setNewAgencyOrgId(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addAgency()}
                    placeholder="Org ID"
                    className="w-28 px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <button
                    onClick={addAgency}
                    className="px-3 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                {(draft.agencies || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(draft.agencies || []).map((a) => (
                      <span
                        key={a.name}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-gray-100 text-gray-600 rounded-md"
                      >
                        {a.name}
                        {a.orgId && <span className="text-gray-400 font-mono">({a.orgId})</span>}
                        <button onClick={() => removeAgency(a.name)} className="text-gray-400 hover:text-red-500">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Env + Type */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Environment</label>
                  <select
                    value={draft.env}
                    onChange={(e) => changeDraftTarget({ env: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                  >
                    {ENVS.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Type</label>
                  <select
                    value={draft.type}
                    onChange={(e) => changeDraftTarget({ type: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                  >
                    {TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {draft.env === "other" && (
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Custom env suffix</label>
                  <input
                    type="text"
                    value={draft.envCustom}
                    onChange={(e) => changeDraftTarget({ envCustom: e.target.value })}
                    placeholder="e.g. qa → smhsc.qa.kantimehealth.net"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
              )}

              {/* Base path */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Base path</label>
                <input
                  type="text"
                  value={draft.basePath}
                  onChange={(e) => setDraft((d) => ({ ...d, basePath: e.target.value }))}
                  placeholder="/phx/api"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              {/* Host preview */}
              <div className="flex items-start gap-2 p-3 bg-gray-900 rounded-lg">
                <Database className="w-3.5 h-3.5 text-emerald-400 mt-0.5 flex-shrink-0" />
                <div className="space-y-1">
                  <div>
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Base URL</p>
                    <p className="font-mono text-xs text-emerald-300 break-all">{draftBaseUrl}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                      Org ID <span className="normal-case font-normal">(test → 110·, training → 220·)</span>
                    </p>
                    <p className="font-mono text-xs text-amber-300">{deriveOrgId(draft) || "—"}</p>
                  </div>
                </div>
              </div>

              {/* Auth */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-600" /> Bearer Token
                </label>
                <textarea
                  value={draft.authToken}
                  onChange={(e) => setDraft((d) => ({ ...d, authToken: e.target.value }))}
                  placeholder="eyJhbGciOiJSUzI1NiIs..."
                  rows={3}
                  spellCheck={false}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none resize-y"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1 flex items-center gap-1.5">
                  <Cookie className="w-3.5 h-3.5 text-amber-600" /> Cookie
                </label>
                <textarea
                  value={draft.cookie}
                  onChange={(e) => setDraft((d) => ({ ...d, cookie: e.target.value }))}
                  placeholder="kt_session_id=..."
                  rows={2}
                  spellCheck={false}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none resize-y"
                />
              </div>

              {settingsMsg && (
                <p className={`text-xs font-medium ${settingsMsg.startsWith("Save failed") ? "text-red-500" : "text-emerald-600"}`}>
                  {settingsMsg}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 p-4 border-t border-gray-200 bg-gray-50 rounded-b-xl">
              <button
                onClick={() => setSettingsOpen(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={saveSettings}
                disabled={savingSettings}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
              >
                {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {savingSettings ? "Saving..." : "Save & Apply"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 w-80 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto relative overflow-hidden rounded-lg border shadow-lg px-3.5 py-2.5 pb-3 bg-white ${
                t.type === "success" ? "border-emerald-300" : "border-red-300"
              }`}
            >
              <div className="flex items-start gap-2">
                {t.type === "success" ? (
                  <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-semibold ${t.type === "success" ? "text-emerald-700" : "text-red-700"}`}>
                    {t.title}
                  </p>
                  {t.detail && (
                    <p className="text-[11px] text-gray-500 truncate" title={t.detail}>
                      {t.detail}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => dismissToast(t.id)}
                  className="text-gray-400 hover:text-gray-600 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-100">
                <div
                  className={`h-full transition-none ${t.type === "success" ? "bg-emerald-500" : "bg-red-500"}`}
                  style={{ width: `${(t.remaining / t.duration) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
