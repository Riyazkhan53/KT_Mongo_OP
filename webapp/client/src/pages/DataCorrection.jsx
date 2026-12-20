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
  ordUtilityDataCorrection,
  getDataCorrectionSettings,
  saveDataCorrectionSettings,
} from "../api";
import { copyToClipboard } from "../utils/clipboard";
import { buildKndBulkBody, buildStringifiedOutput, getItemId } from "../utils/jsonStringify";
import { markDuplicatesDeleted, DEFAULT_MATCH_FIELDS } from "../utils/dedupRecords";
import DxDedupeChartKnd from "./DxDedupeChartKnd";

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

// Bulk UPDATE Chart bodies may hold wrappers as { collectionKey, period, jsonData: {...} }:
// an object jsonData is stringified, and a period / care period ID becomes subDocPathParams.
const CHART_PERIOD_KEYS = ["period", "carePeriodId", "care_period_id", "episodeId", "episode_id", "EpisodeId"];

function normalizeChartBody(body, { periodKey = "EpisodeId", indent = 4, lineEnding = "\\r\\n" } = {}) {
  if (typeof body !== "string") return body;
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    return body;
  }
  const isWrapper = (w) => w && typeof w === "object" && !Array.isArray(w);
  const list = Array.isArray(parsed) ? parsed : [parsed];
  const needsWork = list.some((w) => isWrapper(w) &&
    ((w.jsonData && typeof w.jsonData === "object") || CHART_PERIOD_KEYS.some((k) => k in w)));
  if (!needsWork) return body;
  const eol = lineEnding === "\\r\\n" ? "\r\n" : "\n";
  const key = (periodKey || "").trim() || "EpisodeId";
  const out = list.map((w) => {
    if (!isWrapper(w)) return w;
    const next = { ...w };
    if (next.jsonData && typeof next.jsonData === "object") {
      next.jsonData = JSON.stringify(next.jsonData, null, Number(indent) || 4).split("\n").join(eol);
    }
    const pk = CHART_PERIOD_KEYS.find((k) => next[k] != null && String(next[k]).trim());
    const hasSubDoc = next.subDocPathParams && typeof next.subDocPathParams === "object" &&
      Object.values(next.subDocPathParams).some((v) => String(v ?? "").trim());
    if (pk && !hasSubDoc) next.subDocPathParams = { [key]: String(next[pk]).trim() };
    CHART_PERIOD_KEYS.forEach((k) => delete next[k]);
    return next;
  });
  return JSON.stringify(Array.isArray(parsed) ? out : out[0], null, 4);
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
    // Re-publishes the chart's diagnosis list for the care period (periods.{carePeriodId})
    // to the diagnosis topic, so PDGM scoring picks up corrected diagnoses.
    id: "publishCarePeriodDx",
    title: "Publish Care Period Diagnosis",
    method: "PUT",
    icon: Send,
    path: "cdocp/v1/careperiod/{admitId}/{carePeriodId}/publish-diagnosis",
    fields: [
      { key: "admitId", label: "Admit ID", placeholder: "8485" },
      { key: "carePeriodId", label: "Care Period ID", placeholder: "6aaf87cb5b3cc68d7ed0b42d" },
    ],
    bulkPlaceholder:
      '[\n  "8485/6aaf87cb5b3cc68d7ed0b42d"\n]\n\nor\n\n[\n  { "admitId": "8485", "carePeriodId": "6aaf87cb5b3cc68d7ed0b42d" }\n]',
    noBody: true,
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
    id: "patientIdMeta",
    title: "UPDATE _meta patient_id (master list)",
    method: "POST",
    icon: Upload,
    path: "cmply/v2/knd/{id}",
    color: "amber",
  },
  {
    id: "ordDateChange",
    title: "Order Date Change",
    method: "POST",
    icon: Upload,
    path: "cmply/v2/knd/{id}",
    color: "amber",
  },
  {
    id: "ordNameChange",
    title: "Order Name Change",
    method: "POST",
    icon: Upload,
    path: "cmply/v1/ord/utility/data-corrections",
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
  carePeriodId: ["carePeriodId", "careperiodId", "careperiod_id", "care_period_id", "careperiod", "care_period", "episodeId", "episode_id"],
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

// UPDATE Chart row { admit_id, period, d, field? } → { admitId, field, body: [{ collectionKey, jsonData, period }] }.
// d becomes jsonData, d.id the collectionKey, period the care period (subDocPathParams via
// normalizeChartBody). field defaults to "meds".
function expandChartRow(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return item;
  if (!item.d || typeof item.d !== "object" || Array.isArray(item.d)) return item;
  if (item.body !== undefined || item.jsonData !== undefined) return item;
  const { d, field, ...rest } = item;
  const wrapper = { collectionKey: String(d.id ?? d.unique_med_id ?? d.CollectionKey ?? ""), jsonData: d };
  const pk = CHART_PERIOD_KEYS.find((k) => rest[k] != null && String(rest[k]).trim());
  if (pk) wrapper[pk] = rest[pk];
  return { ...rest, field: field || "meds", body: [wrapper] };
}

function parseBulkEntries(text, card) {
  const trimmed = (text || "").trim();
  if (!trimmed) return { entries: [], error: null };
  try {
    const parsed = JSON.parse(trimmed);
    const raw = Array.isArray(parsed) ? parsed : [parsed];
    const arr = card?.id === "updateChart" ? raw.map(expandChartRow) : raw;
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
const KND_COMPONENT_HISTORY_KEY = "dataCorrection.kndComponents";
const KND_COMPONENT_HISTORY_MAX = 30;
// While a bulk run is in progress, push results to React state at most this often
const BULK_PROGRESS_FLUSH_MS = 300;

// Component names (e.g. clhhmed_M1311_2_0) present in GET KND responses (cached per results array)
const componentsInResultsCache = new WeakMap();
function componentsInResults(results) {
  if (results && componentsInResultsCache.has(results)) return componentsInResultsCache.get(results);
  const names = new Set();
  for (const r of results || []) {
    let body = r.response;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        continue;
      }
    }
    const sections = body?.result?.dataSections || body?.dataSections || [];
    if (!Array.isArray(sections)) continue;
    for (const s of sections) {
      const key = String(s?.k || s?.d?.CollectionKey || "");
      const name = key.includes(".") ? key.slice(key.indexOf(".") + 1) : key;
      if (name) names.add(name);
    }
  }
  const out = [...names].sort();
  if (results) componentsInResultsCache.set(results, out);
  return out;
}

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

// ─── Patient name / ID correction (KND component data) ──────────────────────
const PATIENT_TS_BUMP_MS = 1500;

// A component ts as epoch ms, read the way syncp's stale-write guard reads it
// (cdocpuxsvc core/knd-ts.js kndTsMs): a whole number > 0; below 1e11 is seconds.
function kndTsMs(ts) {
  let n = 0;
  if (typeof ts === "number") n = Number.isFinite(ts) ? Math.trunc(ts) : 0;
  else if (typeof ts === "string" && /^\s*[+-]?\d+\s*$/.test(ts)) n = parseInt(ts, 10);
  if (!(n > 0)) return 0;
  return n < 100000000000 ? n * 1000 : n;
}

// Same as cdocpuxsvc src/utils formatName, which the components use for patient names
function formatPatientName(lName, fName, identifier) {
  if (identifier) return `${lName || ""}, ${fName || ""} (${identifier || ""})`;
  return `${lName || ""}, ${fName || ""}`;
}

// How each component stores the patient in vmState (the saved component data `d`), taken from
// its kndcreate/kndupdate in cdocpuxsvc frontend/src/components/<lib>/<cid>/<ver>/index.js.
// Kinds: first | last | pid | full = "Last, First (Id)" | noid = "Last, First" | nospace = "Last,First".
// An empty list = the component saves no patient name or ID (it keeps them only in vmEffects,
// which is rebuilt from the chart every time the form opens).
// Nested whole-profile copies (e.g. RcdPatientInfo.profile, PatientServices.profile) are handled by
// the generic profile-object rule in applyPatientFields.
const NAME_ID = (prefix = "") => [[`${prefix}firstName`, "first"], [`${prefix}lastName`, "last"], [`${prefix}patientId`, "pid"]];
export const PATIENT_FIELD_MAP = {
  clcmn_DocBasicInfo_1_0: [["clientInfo.patientId", "pid"]],
  clcmn_DocHeader_1_0: NAME_ID("patient."),
  clcmn_DocHeader_2_0: NAME_ID("patient."),
  clcmn_DocHeader_2_1: [["patientName", "full"]],
  clcmn_DocHeader_2_2: NAME_ID("patient."),
  clcmn_DocHeader_2_3: [["first_name", "first"], ["last_name", "last"], ["patient_id", "pid"]],
  clcmn_DocHeader_2_4: [["patientName", "full"]],
  clcmn_IntakePatientInfo_1_0: [],
  clcmn_KNDAuthFormClientInfo_1_0: [["clientFirstName", "first"], ["clientLastName", "last"], ["patientId", "pid"]],
  clcmn_PatientIdentification_1_0: [],
  clcmn_PatientSign_1_0: [],
  clcmn_PatientSign_2_0: [],
  clcmn_RcdPatientInfo_1_0: NAME_ID("profile."),
  clcmn_Timesheet_1_0: [["name", "full"], ["patientId", "pid"]],
  clhosmed_BereavementContactByPhone_1_0: [["name", "full"], ["patientId", "pid"]],
  clhosmed_BereavementContactByVisit_1_0: [["name", "full"], ["patientId", "pid"]],
  clhosmed_BereavementEvent_1_0: [["name", "full"], ["patientId", "pid"]],
  clhosmed_BereavementMailer_1_0: [["name", "full"], ["patientId", "pid"]],
  clhosmed_IDTGoalsInterventions_3_0: NAME_ID("_profile."),
  clhosmed_LevelofCareOrder_1_0: [["patientName", "full"]],
  clhosmed_PatientInformation_1_0: NAME_ID(),
  clhosmed_PatientInformation_2_0: NAME_ID(),
  clhosmed_PatientServices_1_0: [["patientName", "full"], ...NAME_ID("profile.")],
  clhosmed_Timesheet_1_0: [["name", "full"], ["patientId", "pid"]],
  clhosmed_VerbalCTI_1_0: [["firstName", "first"], ["lastName", "last"], ["patientid", "pid"]],
  clpal_LabTests_1_0: [],
  clpal_POCPatientInfo_1_0: [["patient_firstName", "first"], ["patient_lastName", "last"], ["patinetId", "pid"]],
  clpal_PatientInfo_1_0: [["firstName", "first"], ["lastName", "last"], ["_patientId", "pid"]],
  clskldcmn_AdditionalInformation_6_0: [],
  clskldcmn_AllergyRecord_1_0: [["patient.name", "full"]],
  clskldcmn_AssessmentAtHome_1_0: [],
  clskldcmn_ClinicianIDTComment_2_0: NAME_ID(),
  clskldcmn_DiagnosisRecord_1_0: [["patient.name", "full"]],
  clskldcmn_DigitalSignature_1_0: [],
  clskldcmn_DigitalSignature_3_0: [],
  clskldcmn_DigitalSignature_4_0: [],
  clskldcmn_EducationProvided_1_0: [],
  clskldcmn_EmergencyContact_2_0: [["patientName", "full"]],
  clskldcmn_HealthCareSignature_1_0: [],
  clskldcmn_HealthCareSignature_2_0: [],
  clskldcmn_HealthCareSignature_3_0: [],
  clskldcmn_HealthCareSignature_4_0: [],
  clskldcmn_HealthCareSignature_5_0: [],
  clskldcmn_Instructions_13_0: NAME_ID(),
  clskldcmn_Instructions_14_0: [],
  clskldcmn_Instructions_15_0: [],
  clskldcmn_Instructions_16_0: [],
  clskldcmn_Instructions_17_0: [["clientName", "full"]],
  clskldcmn_InsuranceAttestation_1_0: [],
  clskldcmn_IntakeVisitPlan_1_0: [["patientName", "full"]],
  clskldcmn_LabOrders_1_0: [],
  clskldcmn_MCodes_1_0: [["mcodes.m0020", "pid"], ["mcodes.m0040.firstName", "first"], ["mcodes.m0040.lastName", "last"]],
  clskldcmn_MedicalRecordsConsent_1_0: [],
  clskldcmn_MedicationAdministrationRecord_1_0: [],
  clskldcmn_MedicationAdministrationRecord_2_0: [],
  clskldcmn_MedicationRecord_1_0: [["patient.name", "noid"], ["patient.patientId", "pid"]],
  clskldcmn_MedicationRecord_2_0: [["patient.name", "noid"], ["patient.patientId", "pid"]],
  clskldcmn_MedicationTeaching_2_0: [["patient.name", "noid"], ["patient.patientId", "pid"]],
  clskldcmn_MultiPhysicianInfo_1_0: [],
  clskldcmn_OrderBasicInfo_1_0: [["clientName", "nospace"], ["patientId", "pid"]],
  clskldcmn_OrderClientInfo_1_0: NAME_ID("patientDetails."),
  clskldcmn_OrderClientInfo_2_0: NAME_ID("patientDetails."),
  clskldcmn_OrderInfo_3_0: [["patient.name", "noid"], ["patient.patientId", "pid"], ["patientName", "full"]],
  clskldcmn_OtherDiagnosis_1_0: [["patient.name", "noid"], ["patient.patientId", "pid"]],
  clskldcmn_POCAllergies_1_0: [["patient.name", "noid"], ["patient.patientId", "pid"]],
  clskldcmn_POCPatientandProviderInfo_1_0: [["patient_firstName", "first"], ["patient_lastName", "last"], ["patinetId", "pid"]],
  clskldcmn_POCPatientandProviderInfo_2_0: [["patient_firstName", "first"], ["patient_lastName", "last"], ["patinetId", "pid"]],
  clskldcmn_Participant_1_0: [["name", "full"]],
  clskldcmn_PatientAcknowledgementReceipt_1_0: [["name", "full"], ["patientId", "pid"]],
  clskldcmn_PatientInfo_1_0: [["firstName", "first"], ["lastName", "last"], ["_patientId", "pid"]],
  clskldcmn_PatientInfo_2_0: [["patient.name", "noid"], ["_patientId", "pid"]],
  clskldcmn_PatientInfo_3_0: [],
  clskldcmn_PatientInfo_7_0: NAME_ID("patient."),
  clskldcmn_PatientInformation_1_0: [["patientInformation.m0020", "pid"], ["patientInformation.m0040.firstName", "first"], ["patientInformation.m0040.lastName", "last"]],
  clskldcmn_PatientInformation_3_0: [["name", "noid"], ["patientId", "pid"]],
  clskldcmn_PatientInformation_4_0: [["name", "full"], ["patientId", "pid"]],
  clskldcmn_PatientInformation_7_0: [["name", "full"], ["patientId", "pid"]],
  clskldcmn_PatientInformation_10_0: [["_name._firstName", "first"], ["_name._lastName", "last"], ["_name._patientId", "pid"], ["_patientId", "pid"], ["patinetId", "pid"]],
  clskldcmn_PatientInformation_11_0: NAME_ID("patient."),
  clskldcmn_PatientInformation1_1_0: [],
  clskldcmn_PatientInformation1_3_0: [],
  clskldcmn_PhotographConsent_1_0: [["firstName", "first"], ["lastName", "last"]],
  clskldcmn_Recert60DaySummary_1_0: [["patient.name", "full"]],
  clskldcmn_Signature_2_0: [],
  clskldcmn_SignatureMulti_1_0: [],
  clskldcmn_SubjectiveData_1_0: NAME_ID(),
  clskldcmn_VisitPlan_3_0: [["patientName", "full"]],
  clskldcmn_privacyPracticesSignaturePage_1_0: [["name", "full"], ["patientId", "pid"]],
  clskldcmn_visitSession_2_0: [],
};

// admit_id -> { firstName, lastName, patientId } from a patient master list
// ([{ admit_id, profile: { d: { firstName, lastName, patientId } } }])
export function parsePatientMasterList(text) {
  const list = JSON.parse(text);
  if (!Array.isArray(list)) throw new Error("Patient master list must be a JSON array.");
  const byAdmit = new Map();
  const duplicates = [];
  for (const [index, entry] of list.entries()) {
    const admitId = entry?.admit_id ?? entry?.admitId;
    if (admitId === undefined || admitId === null || String(admitId).trim() === "") {
      throw new Error(`Patient master list entry ${index + 1} has no admit_id.`);
    }
    const p = entry?.profile?.d || entry?.profile || entry;
    const key = String(admitId).trim();
    if (byAdmit.has(key)) duplicates.push(key);
    byAdmit.set(key, { firstName: p?.firstName, lastName: p?.lastName, patientId: p?.patientId });
  }
  return { byAdmit, duplicates };
}

// keyspace ID -> admit_id from the input objects
export function admitIdsByKeyspace(inputEntries, keyField) {
  const admitByKeyspace = new Map();
  for (const { item } of inputEntries) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const id = item[keyField];
    const admitId = item.admit_id ?? item.admitId;
    if (id != null && admitId != null) admitByKeyspace.set(String(id).trim(), String(admitId).trim());
  }
  return admitByKeyspace;
}

const isPlainObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

function patientValue(kind, p) {
  const first = p.firstName || "";
  const last = p.lastName || "";
  switch (kind) {
    case "first": return first;
    case "last": return last;
    case "pid": return p.patientId || "";
    case "full": return formatPatientName(last, first, p.patientId);
    case "noid": return formatPatientName(last, first);
    case "nospace": return `${last},${first}`;
    default: throw new Error(`Unknown patient field kind "${kind}"`);
  }
}

// Old name / ID read from a changed value, for the leftover scan
function notePrevious(prev, kind, oldValue) {
  if (typeof oldValue !== "string" || !oldValue.trim()) return;
  if (kind === "pid") prev.pid ||= oldValue;
  else if (kind === "first") prev.first ||= oldValue;
  else if (kind === "last") prev.last ||= oldValue;
  else {
    const m = oldValue.match(/^(.*?),\s*(.*?)(?:\s*\(([^()]*)\))?$/);
    if (m) {
      prev.last ||= m[1];
      prev.first ||= m[2];
      if (m[3]) prev.pid ||= m[3];
    }
  }
}

// Sets the patient fields of one component's data (mutates d). Explicit paths from
// PATIENT_FIELD_MAP, then any nested profile-like object: an object that has patientId plus
// firstName/lastName (or patientFirstName/patientLastName). Only keys that already exist are set.
// Returns [{ path, old, new }] for the values that changed, and the previous name/ID it saw.
function applyPatientFields(d, rules, p) {
  const changes = [];
  const prev = {};
  const set = (obj, key, path, kind) => {
    if (!isPlainObject(obj) || !Object.prototype.hasOwnProperty.call(obj, key)) return;
    const value = patientValue(kind, p);
    if (kind === "pid" && !value) return; // never blank out an ID the master list doesn't have
    if (obj[key] === value) return;
    notePrevious(prev, kind, obj[key]);
    changes.push({ path, old: obj[key] ?? null, new: value });
    obj[key] = value;
  };
  for (const [path, kind] of rules) {
    const parts = path.split(".");
    let obj = d;
    for (const part of parts.slice(0, -1)) obj = isPlainObject(obj) ? obj[part] : undefined;
    set(obj, parts[parts.length - 1], path, kind);
  }
  const walk = (obj, path, depth) => {
    if (depth > 8 || !obj || typeof obj !== "object") return;
    if (Array.isArray(obj)) return obj.forEach((v, i) => walk(v, `${path}[${i}]`, depth + 1));
    const hasPid = Object.prototype.hasOwnProperty.call(obj, "patientId");
    if (hasPid && path && ("firstName" in obj || "lastName" in obj)) {
      set(obj, "firstName", `${path}.firstName`, "first");
      set(obj, "lastName", `${path}.lastName`, "last");
      set(obj, "patientId", `${path}.patientId`, "pid");
    }
    if (hasPid && path && ("patientFirstName" in obj || "patientLastName" in obj)) {
      set(obj, "patientFirstName", `${path}.patientFirstName`, "first");
      set(obj, "patientLastName", `${path}.patientLastName`, "last");
      set(obj, "patientId", `${path}.patientId`, "pid");
    }
    for (const [k, v] of Object.entries(obj)) walk(v, path ? `${path}.${k}` : k, depth + 1);
  };
  walk(d, "", 0);
  return { changes, prev };
}

// String values that still contain the old patient ID or old "Last, First" after the update
function findLeftovers(d, prev, p) {
  const needles = [];
  if (prev.pid && prev.pid !== (p.patientId || "") && prev.pid.length >= 4) needles.push(prev.pid);
  if (prev.last && prev.first) {
    const oldName = `${prev.last}, ${prev.first}`;
    if (oldName !== formatPatientName(p.lastName, p.firstName)) needles.push(oldName);
  }
  if (!needles.length) return [];
  const hits = [];
  const walk = (v, path, depth) => {
    if (hits.length >= 20 || depth > 12) return;
    if (typeof v === "string") {
      if (needles.some((n) => v.includes(n))) hits.push({ path, value: v.length > 200 ? `${v.slice(0, 200)}…` : v });
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, depth + 1));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k, depth + 1);
  };
  walk(d, "", 0);
  return hits;
}

// One component section → { result: "modified" | "no_change" | "skipped", d (when modified), reason, changes, leftovers }
export function patientNameUpdateFor(keyspace_id, d, admitId, masterByAdmit, component, bumpMs = PATIENT_TS_BUMP_MS) {
  const base = { keyspace_id, component, admit_id: admitId || null };
  const rules = PATIENT_FIELD_MAP[component];
  if (!rules) return { ...base, result: "skipped", reason: "Component is not in the patient field map" };
  if (!admitId) return { ...base, result: "skipped", reason: "No admit_id for this keyspace ID in the input" };
  const p = masterByAdmit.get(admitId);
  if (!p) return { ...base, result: "skipped", reason: "admit_id not in patient master list" };
  if (!p.firstName && !p.lastName) return { ...base, result: "skipped", reason: "No first or last name in patient master list" };
  if (!isPlainObject(d)) return { ...base, result: "skipped", reason: "Component data is not an object" };
  const next = JSON.parse(JSON.stringify(d));
  const { changes, prev } = applyPatientFields(next, rules, p);
  const leftovers = findLeftovers(next, prev, p);
  if (!changes.length) {
    return {
      ...base, result: "no_change",
      reason: rules.length ? "Patient name/ID already match the master list" : "Component saves no patient name/ID (vmEffects only)",
      ...(leftovers.length ? { leftovers } : {}),
    };
  }
  const tsMs = kndTsMs(d.ts);
  if (!tsMs) return { ...base, result: "skipped", reason: `ts missing or unreadable (${JSON.stringify(d.ts)})`, changes };
  next.ts = String(tsMs + bumpMs);
  return { ...base, result: "modified", changes, old_ts: d.ts, new_ts: next.ts, ...(leftovers.length ? { leftovers } : {}), d: next };
}

export function buildPatientNameUpdates(found, inputEntries, keyField, masterByAdmit, component) {
  const admitByKeyspace = admitIdsByKeyspace(inputEntries, keyField);
  const updates = [];
  const unchanged = [];
  const skipped = [];
  for (const { keyspace_id, d } of found) {
    const r = patientNameUpdateFor(keyspace_id, d, admitByKeyspace.get(String(keyspace_id)), masterByAdmit, component);
    if (r.result === "modified") updates.push({ keyspace_id, d: r.d });
    else if (r.result === "no_change") unchanged.push({ keyspace_id, admit_id: r.admit_id, reason: r.reason });
    else skipped.push({ keyspace_id, admit_id: r.admit_id, reason: r.reason });
  }
  return { updates, unchanged, skipped };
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

function UpdateKndMetadataEvent({ baseUrl, authToken, cookie, showProgressToast, event = "evt_knd_metadata_updated", title = "UPDATE _meta (KND event)", submitLabel = "Update _meta", defaultData = "" }) {
  const [mode, setMode] = useState("single");
  const [singleId, setSingleId] = useState("");
  const [multipleIds, setMultipleIds] = useState("");
  const [eventData, setEventData] = useState(defaultData);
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
        const response = await fireKndMetadataEvent({ baseUrl: new URL(baseUrl).origin, authToken: authToken.trim(), sessionId, keyspaceIds: [id], data, event });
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
        <h2 className="text-xl font-bold text-gray-900">{title}</h2>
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
              <input value={event} readOnly className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm bg-gray-50" />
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
            {loading ? "Updating..." : submitLabel}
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

// ─── _meta.patient_id correction from the patient master list ───────────────
// metaList: [{ admit_id, keyspace_id, _meta: { patient_id } }]. Only records that already have a
// nonempty _meta.patient_id are updated, to the master list patientId of the same admit_id.
export function buildPatientIdMetaPlan(metaList, masterByAdmit) {
  if (!Array.isArray(metaList)) throw new Error("_meta list must be a JSON array.");
  const updates = [];
  const unchanged = [];
  const skipped = [];
  const seen = new Set();
  for (const [index, entry] of metaList.entries()) {
    const id = String(entry?.keyspace_id ?? entry?.id ?? "").trim();
    const admitId = String(entry?.admit_id ?? entry?.admitId ?? "").trim();
    const base = { keyspace_id: id, admit_id: admitId || null };
    if (!id) { skipped.push({ ...base, row: index + 1, reason: "No keyspace_id" }); continue; }
    if (seen.has(id)) { skipped.push({ ...base, reason: "Duplicate keyspace_id in the list" }); continue; }
    seen.add(id);
    const oldPid = entry?._meta?.patient_id;
    if (typeof oldPid !== "string" || !oldPid.trim()) { skipped.push({ ...base, reason: "No existing _meta.patient_id" }); continue; }
    if (!admitId) { skipped.push({ ...base, old_patient_id: oldPid, reason: "No admit_id" }); continue; }
    const p = masterByAdmit.get(admitId);
    if (!p) { skipped.push({ ...base, old_patient_id: oldPid, reason: "admit_id not in patient master list" }); continue; }
    const newPid = typeof p.patientId === "string" ? p.patientId.trim() : "";
    if (!newPid) { skipped.push({ ...base, old_patient_id: oldPid, reason: "No patientId in patient master list" }); continue; }
    if (oldPid === newPid) { unchanged.push({ ...base, patient_id: oldPid }); continue; }
    updates.push({ ...base, old_patient_id: oldPid, new_patient_id: newPid });
  }
  return { updates, unchanged, skipped };
}

function countBy(list, key) {
  const out = {};
  for (const x of list) out[x[key]] = (out[x[key]] || 0) + 1;
  return out;
}

// Local date + time a request ran, e.g. "18 Dec 2026, 19:30:05"
function fmtRunTime(ms) {
  if (!ms) return "";
  return new Date(ms).toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function downloadJsonFile(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function PatientIdMetaUpdate({ baseUrl, authToken, cookie, showProgressToast }) {
  const [metaText, setMetaText] = useState("");
  const [masterText, setMasterText] = useState("");
  const [metaName, setMetaName] = useState("");
  const [masterName, setMasterName] = useState("");
  const [plan, setPlan] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const stopRef = useRef(false);
  const sessionId = /(?:^|;\s*)kt_session_id=([^;]+)/.exec(cookie.trim())?.[1]?.trim() || "";

  async function readFile(e, setText, setName) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setPlan(null);
    setResult(null);
    try {
      setText(await file.text());
      setName(file.name);
    } catch (err) {
      setError(err.message || "Could not read the file.");
    }
  }

  function handlePreview() {
    setError("");
    setPlan(null);
    setResult(null);
    try {
      if (!metaText.trim() || !masterText.trim()) throw new Error("Upload both the _meta list and the patient master list.");
      const { byAdmit, duplicates } = parsePatientMasterList(masterText);
      const out = buildPatientIdMetaPlan(JSON.parse(metaText), byAdmit);
      setPlan({ ...out, masterDuplicates: [...new Set(duplicates)] });
    } catch (err) {
      setError(`Invalid input: ${err.message}`);
    }
  }

  async function handleRun() {
    if (!plan?.updates.length) return;
    if (!authToken.trim() || !sessionId) return setError("Set the Bearer token and kt_session_id cookie in Data Correction first.");
    if (!window.confirm(`Fire evt_knd_metadata_updated for ${plan.updates.length} keyspace IDs on ${new URL(baseUrl).origin}?`)) return;
    setError("");
    setLoading(true);
    stopRef.current = false;
    const total = plan.updates.length;
    const results = [];
    const failed = [];
    for (const [index, u] of plan.updates.entries()) {
      if (stopRef.current) {
        failed.push(...plan.updates.slice(index).map((r) => ({ ...r, error: "Not sent (stopped)" })));
        break;
      }
      if (index) await new Promise((resolve) => setTimeout(resolve, 200));
      let stopped = false;
      try {
        const response = await fireKndMetadataEvent({
          baseUrl: new URL(baseUrl).origin, authToken: authToken.trim(), sessionId,
          keyspaceIds: [u.keyspace_id], data: { patient_id: u.new_patient_id }, event: "evt_knd_metadata_updated",
        });
        for (const r of response.results) results.push({ ...u, status: r.status });
        for (const f of response.failed) failed.push({ ...u, status: f.status, error: f.error || f.body });
        if (response.failed.some((f) => f.status === 401 || f.status === 403)) stopped = true;
      } catch (err) {
        failed.push({ ...u, error: err.message });
        stopped = true;
      }
      if (stopped) failed.push(...plan.updates.slice(index + 1).map((r) => ({ ...r, error: "Not sent (stopped after error)" })));
      setResult({ results: [...results], failed: [...failed] });
      showProgressToast(failed.length && !results.length ? "error" : "success", `${results.length}/${total} updated`,
        `${stopped ? total : index + 1}/${total} processed${failed.length ? ` · ${failed.length} failed` : ""}`);
      if (stopped) break;
    }
    setLoading(false);
  }

  const fileInput = (label, name, onChange) => (
    <div>
      <label className="block text-xs font-semibold text-gray-600 mb-1">{label}</label>
      <input type="file" accept=".json,application/json" onChange={onChange} className="block w-full text-sm text-gray-600" />
      {name && <p className="text-xs text-gray-500 mt-1 font-mono">{name}</p>}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <h2 className="text-xl font-bold text-gray-900">UPDATE _meta patient_id (master list)</h2>
        <p className="text-xs text-gray-500">
          Sets <span className="font-mono">_meta.patient_id</span> to the patient master list <span className="font-mono">patientId</span> of the same admit_id.
          Only records that already have a <span className="font-mono">_meta.patient_id</span> are updated; records whose ID already matches are left alone.
          Sends POST {new URL(baseUrl).origin}/phx/api/cmply/v2/knd/{"{keyspace_id}"} with event <span className="font-mono">evt_knd_metadata_updated</span>, one ID every 200 ms.
        </p>
        <div className="grid md:grid-cols-2 gap-4">
          {fileInput('_meta list JSON  [{ "admit_id", "keyspace_id", "_meta": { "patient_id" } }]', metaName, (e) => readFile(e, setMetaText, setMetaName))}
          {fileInput('Patient master list JSON  [{ "admit_id", "profile": { "d": { "patientId" } } }]', masterName, (e) => readFile(e, setMasterText, setMasterName))}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={handlePreview} disabled={loading}
            className="px-4 py-2 text-sm font-semibold bg-white border border-amber-300 text-amber-700 rounded-lg hover:bg-amber-50 disabled:opacity-50">
            Preview
          </button>
          <button type="button" onClick={handleRun} disabled={loading || !plan?.updates.length}
            className="px-4 py-2 text-sm font-semibold bg-amber-500 text-white rounded-lg hover:bg-amber-600 disabled:opacity-50">
            {loading ? "Updating..." : `Update ${plan?.updates.length || 0} records`}
          </button>
          {loading && (
            <button type="button" onClick={() => { stopRef.current = true; }}
              className="px-4 py-2 text-sm font-semibold bg-white border border-red-300 text-red-700 rounded-lg hover:bg-red-50">
              Stop
            </button>
          )}
        </div>
        {error && <ErrorBanner message={error} />}
      </div>

      {plan && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
          <h3 className="text-sm font-semibold text-gray-800">
            Preview: {plan.updates.length} to update · {plan.unchanged.length} already match · {plan.skipped.length} skipped
          </h3>
          {!!plan.skipped.length && (
            <p className="text-xs text-gray-600">Skipped: {Object.entries(countBy(plan.skipped, "reason")).map(([r, n]) => `${r} (${n})`).join(" · ")}</p>
          )}
          {!!plan.masterDuplicates.length && (
            <p className="text-xs text-red-600">admit_ids listed more than once in the master list (last one used): {plan.masterDuplicates.join(", ")}</p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => downloadJsonFile(plan, "patient_id_meta_plan.json")}
              className="px-3 py-1.5 text-xs font-semibold bg-white border border-gray-300 rounded-lg hover:bg-gray-50">Download plan</button>
          </div>
          <pre className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-xs font-mono text-gray-700 overflow-auto max-h-[24rem]">
            {JSON.stringify(plan.updates.slice(0, 200), null, 2)}{plan.updates.length > 200 ? `\n… ${plan.updates.length - 200} more (download the plan)` : ""}
          </pre>
        </div>
      )}

      {result && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
          <h3 className="text-sm font-semibold text-gray-800">Results: {result.results.length} updated, {result.failed.length} failed</h3>
          <button type="button" onClick={() => downloadJsonFile(result, "patient_id_meta_results.json")}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-gray-300 rounded-lg hover:bg-gray-50">Download results</button>
          <pre className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-xs font-mono text-gray-700 overflow-auto max-h-[24rem]">
            {JSON.stringify({ failed: result.failed, results: result.results.slice(-100) }, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

function OrderNameChange({ baseUrl, authToken, cookie, showProgressToast }) {
  const [mode, setMode] = useState("single");
  const [singleId, setSingleId] = useState("");
  const [multipleIds, setMultipleIds] = useState("");
  const [correctionType, setCorrectionType] = useState("set_doc_no_display_name");
  const [purpose, setPurpose] = useState("ord.poc");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const sessionId = /(?:^|;\s*)kt_session_id=([^;]+)/.exec(cookie.trim())?.[1]?.trim() || "";

  async function handleSubmit(e) {
    e.preventDefault();
    setResult(null);
    setError("");
    if (mode === "single" && /[,\r\n]/.test(singleId)) return setError("Enter only one keyspace ID in Single mode.");
    if (!correctionType.trim() || !purpose.trim()) return setError("DataCorrectionType and purpose are required.");
    let ids;
    try {
      ids = parseMetadataEntries(mode === "single" ? singleId : multipleIds).map((entry) => entry.id);
    } catch (err) {
      return setError(`Invalid input: ${err.message}`);
    }
    if (!authToken.trim() || !sessionId) return setError("Set the Bearer token and kt_session_id cookie in Data Correction first.");

    setLoading(true);
    const results = [];
    const failed = [];
    for (const [index, id] of ids.entries()) {
      if (index) await new Promise((resolve) => setTimeout(resolve, 200));
      let stopped = false;
      try {
        const response = await ordUtilityDataCorrection({
          baseUrl: new URL(baseUrl).origin,
          authToken: authToken.trim(),
          sessionId,
          keyspaceIds: [id],
          dataCorrectionType: correctionType.trim(),
          purpose: purpose.trim(),
        });
        results.push(...response.results);
        failed.push(...response.failed);
        if (response.failed.some((entry) => entry.status === 401 || entry.status === 403)) {
          failed.push(...ids.slice(index + 1).map((remaining) => ({ id: remaining, error: "Skipped after authorization failure" })));
          stopped = true;
        }
      } catch (err) {
        failed.push({ id, error: err.message });
        failed.push(...ids.slice(index + 1).map((remaining) => ({ id: remaining, error: "Skipped after request error" })));
        stopped = true;
      }
      const progress = { updated: results.length, failedCount: failed.length, results: [...results], failed: [...failed] };
      setResult(progress);
      showProgressToast(failed.length && !results.length ? "error" : "success", `${results.length}/${ids.length} success`, `${stopped ? ids.length : index + 1}/${ids.length} processed${failed.length ? ` · ${failed.length} failed` : ""}`);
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
        <h2 className="text-xl font-bold text-gray-900">Order Name Change</h2>
        <p className="text-xs text-gray-500">POST {new URL(baseUrl).origin}/phx/api/cmply/v1/ord/utility/data-corrections?purpose={"{purpose}"} using the Bearer token and kt_session_id cookie from Data Correction. One request per keyspace ID, spaced 200 ms apart.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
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
              <input value={singleId} onChange={(e) => setSingleId(e.target.value)} placeholder="01M7R38RM1D3AZTVJNQZRMJ755"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Order keyspace IDs (comma/newline separated or JSON array)</label>
                <textarea value={multipleIds} onChange={(e) => setMultipleIds(e.target.value)} rows={6}
                  placeholder={'01ABC, 01DEF\nOR\n["01ABC","01DEF"]'}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Or upload a JSON file</label>
                <input type="file" accept=".json,application/json" onChange={handleFile} className="block w-full text-sm text-gray-600" />
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">DataCorrectionType</label>
              <input value={correctionType} onChange={(e) => setCorrectionType(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">purpose (query param)</label>
              <input value={purpose} onChange={(e) => setPurpose(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
            </div>
          </div>
          <button type="submit" disabled={loading} className="px-4 py-2 text-sm font-semibold bg-amber-500 text-white rounded-lg hover:bg-amber-600 disabled:opacity-50">
            {loading ? "Running..." : "Run order name change"}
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

export function chartFormsOnDate(chartDocs, assessmentDate) {
  const forms = chartDocs.flatMap((doc) => {
    const value = doc?.forms ?? doc?.result?.forms ?? doc?.result?.data?.forms ?? doc?.data?.forms;
    return Array.isArray(value) ? value : doc?.template_id && doc?.doc_date ? [doc] : [];
  });
  if (!forms.length) throw new Error("No forms returned for this admit ID.");
  const datedForms = forms.filter((form) => typeof form?.doc_date === "string" && form.doc_date.slice(0, 10) === assessmentDate);
  if (!datedForms.length) throw new Error(`No chart forms have doc_date ${assessmentDate}.`);
  return datedForms;
}

export function reconcileStandardScales(chartDocs, kndBody, assessmentDate, keyspaceId, componentKey) {
  const datedForms = chartFormsOnDate(chartDocs, assessmentDate);
  const sections = kndBody?.result?.dataSections ?? kndBody?.dataSections;
  if (!Array.isArray(sections)) throw new Error("GET KND response has no dataSections array.");
  const collectionKey = `${keyspaceId}.${componentKey}`;
  const section = sections.find((item) => item?.k === collectionKey || (item?.k === componentKey && item.d?.CollectionKey === collectionKey));
  if (!section) throw new Error(`GET KND has no data section ${collectionKey}.`);
  const original = typeof section.d === "string" ? JSON.parse(section.d) : section.d;
  if (!original || typeof original !== "object" || Array.isArray(original) || !Array.isArray(original.linkedTemplates)) {
    throw new Error("Standard Scales data has no linkedTemplates array.");
  }
  const timestamp = (form, field) => {
    const parsed = Date.parse(form?.[field] || "");
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const formKeySpaceId = (form) => String(form?.keySpaceId ?? form?.keyspace_id ?? form?.id ?? "");
  const matches = [];
  const unmatched = [];
  const linkedTemplates = original.linkedTemplates.map((item) => {
    if (!item || !item.status || String(item.keySpaceId ?? "").trim()) return item;
    if (!item.templateId) {
      unmatched.push({ templateId: null, reason: "Linked template has no templateId" });
      return item;
    }
    const candidates = datedForms.filter((form) => formKeySpaceId(form) && String(form.template_id || "") === String(item.templateId));
    if (!candidates.length) {
      unmatched.push({ templateId: item.templateId, reason: "No matching form with a keyspace ID on this assessment date" });
      return item;
    }
    const newest = candidates.reduce((best, form) => {
      if (!best) return form;
      const created = timestamp(form, "doc_created_date") - timestamp(best, "doc_created_date");
      if (created) return created > 0 ? form : best;
      const modified = timestamp(form, "last_modified_on") - timestamp(best, "last_modified_on");
      return modified > 0 || (modified === 0 && formKeySpaceId(form) > formKeySpaceId(best)) ? form : best;
    }, null);
    matches.push({ templateId: item.templateId, keySpaceId: formKeySpaceId(newest), docDate: newest.doc_date, docCreatedDate: newest.doc_created_date || null });
    return { ...item, keySpaceId: formKeySpaceId(newest) };
  });
  if (!matches.length) return { formsCount: datedForms.length, matches, unmatched, updated: null, updateBody: null };
  if (!/^\d+$/.test(String(original.ts))) throw new Error("Standard Scales ts must be an integer to add 1500.");
  const updated = { ...original, linkedTemplates, ts: String(BigInt(String(original.ts)) + 1500n) };
  const updateBody = [{ collectionKey, jsonData: JSON.stringify(updated, null, 4).replace(/\n/g, "\r\n") }];
  return { formsCount: datedForms.length, matches, unmatched, updated, updateBody };
}

export function reconcileKndLinks(chartDocs, kndBody, assessmentDate, keyspaceId, scalesKey, linksKey) {
  const scales = reconcileStandardScales(chartDocs, kndBody, assessmentDate, keyspaceId, scalesKey);
  const result = {
    formsCount: scales.formsCount,
    matches: scales.matches,
    unmatched: scales.unmatched,
    pushed: [],
    alreadyLinked: [],
    linksError: null,
    updatedSections: null,
    updateBody: null,
  };
  if (!scales.updated) return result;
  const scalesCollectionKey = `${keyspaceId}.${scalesKey}`;
  result.updatedSections = [{ collectionKey: scalesCollectionKey, data: scales.updated }];
  result.updateBody = [...scales.updateBody];

  const sections = kndBody?.result?.dataSections ?? kndBody?.dataSections;
  const linksCollectionKey = `${keyspaceId}.${linksKey}`;
  const section = sections.find((item) => item?.k === linksCollectionKey || (item?.k === linksKey && item.d?.CollectionKey === linksCollectionKey));
  if (!section) {
    result.linksError = `GET KND has no data section ${linksCollectionKey}.`;
    return result;
  }
  let original;
  try {
    original = typeof section.d === "string" ? JSON.parse(section.d) : section.d;
  } catch {
    result.linksError = "KndLinks section data is not valid JSON.";
    return result;
  }
  if (!original || typeof original !== "object" || Array.isArray(original)) {
    result.linksError = "KndLinks data is not an object.";
    return result;
  }

  const linkedForms = Array.isArray(original.linkedForms) ? [...original.linkedForms] : [];
  const present = new Set(linkedForms.map((form) => String(form?.templateId ?? "")));
  const updatedTemplates = scales.updated.linkedTemplates.filter((item) =>
    scales.matches.some((match) => String(match.templateId) === String(item?.templateId))
  );
  for (const item of updatedTemplates) {
    if (present.has(String(item.templateId))) {
      result.alreadyLinked.push(String(item.templateId));
      continue;
    }
    linkedForms.push(item);
    present.add(String(item.templateId));
    result.pushed.push({ templateId: item.templateId, keySpaceId: item.keySpaceId });
  }
  if (!result.pushed.length) return result;
  // No ts in KndLinks: reuse the Standard Scales ts being written in this update instead of adding 1500.
  const hasTs = original.ts !== undefined && original.ts !== null && String(original.ts).trim() !== "";
  if (hasTs && !/^\d+$/.test(String(original.ts))) {
    result.linksError = "KndLinks ts must be an integer to add 1500.";
    result.pushed = [];
    return result;
  }
  const ts = hasTs ? String(BigInt(String(original.ts)) + 1500n) : String(scales.updated.ts);
  result.linksTsSource = hasTs ? "incremented" : "copiedFromStandardScales";
  const updated = { ...original, linkedForms, ts };
  result.updatedSections.push({ collectionKey: linksCollectionKey, data: updated });
  result.updateBody.push({ collectionKey: linksCollectionKey, jsonData: JSON.stringify(updated, null, 4).replace(/\n/g, "\r\n") });
  return result;
}

function RemovedSubformStandardScales({ baseUrl, authToken, cookie, onSendToKnd }) {
  const [admitId, setAdmitId] = useState("");
  const [assessmentDate, setAssessmentDate] = useState("");
  const [keyspaceId, setKeyspaceId] = useState("");
  const [componentKey, setComponentKey] = useState("clskldcmn_StandardScales_1_0");
  const [chartDocs, setChartDocs] = useState(null);
  const [formsCount, setFormsCount] = useState(0);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  function toolHeaders() {
    return {
      Authorization: `Bearer ${authToken.trim().replace(/^Bearer\s+/i, "")}`,
      Cookie: cookie.trim(),
    };
  }

  async function fetchChart(e) {
    e.preventDefault();
    setError("");
    setChartDocs(null);
    setPreview(null);
    if (!authToken.trim() || !cookie.trim()) return setError("Set the Bearer token and cookie in Data Correction first.");
    setLoading(true);
    try {
      const response = await executePostmanRequest({
        method: "GET",
        url: `${baseUrl}/cdocp/v1/charts/${encodeURIComponent(admitId.trim())}//fields?n=forms`,
        headers: toolHeaders(),
      });
      if (response.status < 200 || response.status >= 300) throw new Error(`GET Chart returned ${response.status} ${response.statusText || ""}`);
      const body = typeof response.body === "string" ? JSON.parse(response.body) : response.body;
      const docs = Array.isArray(body) ? body : Array.isArray(body?.result) ? body.result : [body];
      const count = chartFormsOnDate(docs, assessmentDate).length;
      setChartDocs(docs);
      setFormsCount(count);
    } catch (err) {
      setError(err.message || "Could not fetch chart forms.");
    } finally {
      setLoading(false);
    }
  }

  async function preparePreview(e) {
    e.preventDefault();
    setError("");
    setPreview(null);
    if (!authToken.trim() || !cookie.trim()) return setError("Set the Bearer token and cookie in Data Correction first.");
    if (!keyspaceId.trim() || !componentKey.trim()) return setError("Keyspace ID and data section key are required.");
    setLoading(true);
    try {
      const response = await executePostmanRequest({
        method: "GET",
        url: `${baseUrl}/cdocp/v1/${encodeURIComponent(keyspaceId.trim())}/docs`,
        headers: toolHeaders(),
      });
      if (response.status < 200 || response.status >= 300) throw new Error(`GET KND returned ${response.status} ${response.statusText || ""}`);
      const body = typeof response.body === "string" ? JSON.parse(response.body) : response.body;
      setPreview(reconcileStandardScales(chartDocs, body, assessmentDate, keyspaceId.trim(), componentKey.trim()));
    } catch (err) {
      setError(err.message || "Could not prepare Standard Scales correction.");
    } finally {
      setLoading(false);
    }
  }

  async function copyOutput(value, kind) {
    try {
      await copyToClipboard(JSON.stringify(value, null, 2));
      setCopied(kind);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <h2 className="text-xl font-bold text-gray-900">Removed Subform Data Correction in KND for Standard Scales</h2>
        <p className="text-sm text-gray-500">Read-only preview. Chart forms and KND are fetched from the selected instance using the Bearer token and cookie in Data Correction. No update is sent.</p>
        <form onSubmit={fetchChart} className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <label className="text-xs font-semibold text-gray-600">Admit ID
            <input required value={admitId} onChange={(e) => { setAdmitId(e.target.value); setChartDocs(null); setPreview(null); }}
              className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
          </label>
          <label className="text-xs font-semibold text-gray-600">Assessment date (matches doc_date)
            <input type="date" required value={assessmentDate} onChange={(e) => { setAssessmentDate(e.target.value); setChartDocs(null); setPreview(null); }}
              className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
          </label>
          <button type="submit" disabled={loading} className="sm:col-span-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50">
            {loading && !chartDocs ? "Fetching chart forms..." : "Fetch chart forms"}
          </button>
        </form>
      </div>
      {chartDocs && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
          <p className="text-sm text-emerald-700 font-medium">{formsCount} chart form(s) found for {assessmentDate}.</p>
          <form onSubmit={preparePreview} className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <label className="text-xs font-semibold text-gray-600">KND keyspace ID
              <input required value={keyspaceId} onChange={(e) => { setKeyspaceId(e.target.value); setPreview(null); }}
                className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
            </label>
            <label className="text-xs font-semibold text-gray-600">Data section key
              <input required value={componentKey} onChange={(e) => { setComponentKey(e.target.value); setPreview(null); }}
                className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
            </label>
            <button type="submit" disabled={loading} className="sm:col-span-2 px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-semibold disabled:opacity-50">
              {loading ? "Fetching KND..." : "Prepare correction preview"}
            </button>
          </form>
        </div>
      )}
      {error && <ErrorBanner message={error} />}
      {preview && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 text-sm text-gray-700">
            {preview.matches.length} linked template(s) filled from {preview.formsCount} date-matched chart form(s).
            {preview.unmatched.length > 0 && (
              <div className="mt-2 text-amber-700">Unmatched: {preview.unmatched.map((item) => `${item.templateId || "(missing ID)"}: ${item.reason}`).join("; ")}</div>
            )}
            {preview.updated && <p className="mt-2 text-xs text-gray-500">The section&apos;s <code className="bg-gray-100 px-1 rounded">ts</code> is already incremented by <strong>+1500</strong> in the generated payload.</p>}
            {!preview.updated && <p className="mt-2 text-amber-700">No matching missing keyspace IDs; no update payload generated.</p>}
          </div>
          {preview.updated && (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {[["Updated Standard Scales d", preview.updated, "data"], ["Update KND body (parsed JSON)", preview.updateBody, "body"]].map(([title, value, kind]) => (
                  <div key={kind} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="font-semibold text-sm text-gray-800">{title}</h3>
                      <button onClick={() => copyOutput(value, kind)} className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium">
                        {copied === kind ? "Copied" : "Copy JSON"}
                      </button>
                    </div>
                    <pre className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-mono text-xs overflow-auto max-h-[32rem]">{JSON.stringify(value, null, 2)}</pre>
                  </div>
                ))}
              </div>
              <button onClick={() => onSendToKnd(keyspaceId.trim(), preview.updateBody, preview.updated)}
                className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 text-white rounded-lg text-sm font-semibold hover:bg-amber-600">
                <Send className="w-4 h-4" /> Update KND — opens the UPDATE KND card prefilled with this payload
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function RemovedSubformKndLinks({ baseUrl, authToken, cookie, onSendToKnd }) {
  const [admitId, setAdmitId] = useState("");
  const [assessmentDate, setAssessmentDate] = useState("");
  const [keyspaceId, setKeyspaceId] = useState("");
  const [scalesKey, setScalesKey] = useState("clskldcmn_StandardScales_1_0");
  const [linksKey, setLinksKey] = useState("clcmn_KndLinks_1_0");
  const [chartDocs, setChartDocs] = useState(null);
  const [formsCount, setFormsCount] = useState(0);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  function toolHeaders() {
    return {
      Authorization: `Bearer ${authToken.trim().replace(/^Bearer\s+/i, "")}`,
      Cookie: cookie.trim(),
    };
  }

  async function fetchChart(e) {
    e.preventDefault();
    setError("");
    setChartDocs(null);
    setPreview(null);
    if (!authToken.trim() || !cookie.trim()) return setError("Set the Bearer token and cookie in Data Correction first.");
    setLoading(true);
    try {
      const response = await executePostmanRequest({
        method: "GET",
        url: `${baseUrl}/cdocp/v1/charts/${encodeURIComponent(admitId.trim())}//fields?n=forms`,
        headers: toolHeaders(),
      });
      if (response.status < 200 || response.status >= 300) throw new Error(`GET Chart returned ${response.status} ${response.statusText || ""}`);
      const body = typeof response.body === "string" ? JSON.parse(response.body) : response.body;
      const docs = Array.isArray(body) ? body : Array.isArray(body?.result) ? body.result : [body];
      const count = chartFormsOnDate(docs, assessmentDate).length;
      setChartDocs(docs);
      setFormsCount(count);
    } catch (err) {
      setError(err.message || "Could not fetch chart forms.");
    } finally {
      setLoading(false);
    }
  }

  async function preparePreview(e) {
    e.preventDefault();
    setError("");
    setPreview(null);
    if (!authToken.trim() || !cookie.trim()) return setError("Set the Bearer token and cookie in Data Correction first.");
    if (!keyspaceId.trim() || !scalesKey.trim() || !linksKey.trim()) return setError("Keyspace ID and both data section keys are required.");
    setLoading(true);
    try {
      const response = await executePostmanRequest({
        method: "GET",
        url: `${baseUrl}/cdocp/v1/${encodeURIComponent(keyspaceId.trim())}/docs`,
        headers: toolHeaders(),
      });
      if (response.status < 200 || response.status >= 300) throw new Error(`GET KND returned ${response.status} ${response.statusText || ""}`);
      const body = typeof response.body === "string" ? JSON.parse(response.body) : response.body;
      setPreview(reconcileKndLinks(chartDocs, body, assessmentDate, keyspaceId.trim(), scalesKey.trim(), linksKey.trim()));
    } catch (err) {
      setError(err.message || "Could not prepare KndLinks correction.");
    } finally {
      setLoading(false);
    }
  }

  async function copyOutput(value, kind) {
    try {
      await copyToClipboard(JSON.stringify(value, null, 2));
      setCopied(kind);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <h2 className="text-xl font-bold text-gray-900">Removed Subform Data Correction in KND for KndLinks</h2>
        <p className="text-sm text-gray-500">Read-only preview. Chart forms and KND are fetched from the selected instance using the Bearer token and cookie in Data Correction. Filled linked templates are pushed into KndLinks linkedForms when the templateId is not already there. No update is sent.</p>
        <form onSubmit={fetchChart} className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <label className="text-xs font-semibold text-gray-600">Admit ID
            <input required value={admitId} onChange={(e) => { setAdmitId(e.target.value); setChartDocs(null); setPreview(null); }}
              className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
          </label>
          <label className="text-xs font-semibold text-gray-600">Assessment date (matches doc_date)
            <input type="date" required value={assessmentDate} onChange={(e) => { setAssessmentDate(e.target.value); setChartDocs(null); setPreview(null); }}
              className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
          </label>
          <button type="submit" disabled={loading} className="sm:col-span-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50">
            {loading && !chartDocs ? "Fetching chart forms..." : "Fetch chart forms"}
          </button>
        </form>
      </div>
      {chartDocs && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
          <p className="text-sm text-emerald-700 font-medium">{formsCount} chart form(s) found for {assessmentDate}.</p>
          <form onSubmit={preparePreview} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <label className="text-xs font-semibold text-gray-600">KND keyspace ID
              <input required value={keyspaceId} onChange={(e) => { setKeyspaceId(e.target.value); setPreview(null); }}
                className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
            </label>
            <label className="text-xs font-semibold text-gray-600">Standard Scales section key
              <input required value={scalesKey} onChange={(e) => { setScalesKey(e.target.value); setPreview(null); }}
                className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
            </label>
            <label className="text-xs font-semibold text-gray-600">KndLinks section key
              <input required value={linksKey} onChange={(e) => { setLinksKey(e.target.value); setPreview(null); }}
                className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
            </label>
            <button type="submit" disabled={loading} className="sm:col-span-3 px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-semibold disabled:opacity-50">
              {loading ? "Fetching KND..." : "Prepare correction preview"}
            </button>
          </form>
        </div>
      )}
      {error && <ErrorBanner message={error} />}
      {preview && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 text-sm text-gray-700">
            {preview.matches.length} linked template(s) filled from {preview.formsCount} date-matched chart form(s); {preview.pushed.length} pushed into linkedForms{preview.alreadyLinked.length ? ` (${preview.alreadyLinked.length} already linked)` : ""}.
            {preview.unmatched.length > 0 && (
              <div className="mt-2 text-amber-700">Unmatched: {preview.unmatched.map((item) => `${item.templateId || "(missing ID)"}: ${item.reason}`).join("; ")}</div>
            )}
            {preview.linksError && <p className="mt-2 text-amber-700">KndLinks not updated: {preview.linksError}</p>}
            {preview.linksTsSource === "copiedFromStandardScales" && <p className="mt-2 text-xs text-gray-500">KndLinks had no <code className="bg-gray-100 px-1 rounded">ts</code>, so the updated Standard Scales <code className="bg-gray-100 px-1 rounded">ts</code> was copied into it instead of adding 1500.</p>}
            {preview.updateBody && <p className="mt-2 text-xs text-gray-500">Each updated section&apos;s <code className="bg-gray-100 px-1 rounded">ts</code> is already incremented by <strong>+1500</strong> in the generated payload.</p>}
            {!preview.updateBody && <p className="mt-2 text-amber-700">No matching missing keyspace IDs; no update payload generated.</p>}
          </div>
          {preview.updateBody && (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {[["Updated sections (parsed array)", preview.updatedSections, "sections"], ["Update KND body (parsed JSON)", preview.updateBody, "body"]].map(([title, value, kind]) => (
                  <div key={kind} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="font-semibold text-sm text-gray-800">{title}</h3>
                      <button onClick={() => copyOutput(value, kind)} className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium">
                        {copied === kind ? "Copied" : "Copy JSON"}
                      </button>
                    </div>
                    <pre className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-mono text-xs overflow-auto max-h-[32rem]">{JSON.stringify(value, null, 2)}</pre>
                  </div>
                ))}
              </div>
              <button onClick={() => onSendToKnd(keyspaceId.trim(), preview.updateBody, preview.updatedSections.map((s) => s.data))}
                className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 text-white rounded-lg text-sm font-semibold hover:bg-amber-600">
                <Send className="w-4 h-4" /> Update KND — opens the UPDATE KND card prefilled with this payload
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function findKndSection(sections, keyspaceId, key) {
  const collectionKey = `${keyspaceId}.${key}`;
  const section = sections.find((item) => item?.k === collectionKey || (item?.k === key && item.d?.CollectionKey === collectionKey));
  if (!section) return { collectionKey, data: null };
  let data;
  try {
    data = typeof section.d === "string" ? JSON.parse(section.d) : section.d;
  } catch {
    throw new Error(`${collectionKey} data is not valid JSON.`);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`${collectionKey} data is not an object.`);
  return { collectionKey, data };
}

// Copy Standard Scales linkedTemplates that already have a keySpaceId and a status into
// KndLinks linkedForms when their templateId is missing there. Only KndLinks is updated.
export function syncKndLinksFromScales(kndBody, keyspaceId, scalesKey, linksKey) {
  const sections = kndBody?.result?.dataSections ?? kndBody?.dataSections;
  if (!Array.isArray(sections)) throw new Error("GET KND response has no dataSections array.");
  const scales = findKndSection(sections, keyspaceId, scalesKey);
  if (!scales.data) throw new Error(`GET KND has no data section ${scales.collectionKey}.`);
  if (!Array.isArray(scales.data.linkedTemplates)) throw new Error("Standard Scales data has no linkedTemplates array.");
  const links = findKndSection(sections, keyspaceId, linksKey);
  if (!links.data) throw new Error(`GET KND has no data section ${links.collectionKey}.`);

  const candidates = scales.data.linkedTemplates.filter((item) =>
    item && item.status && item.templateId && String(item.keySpaceId ?? "").trim()
  );
  const linkedForms = Array.isArray(links.data.linkedForms) ? [...links.data.linkedForms] : [];
  const present = new Set(linkedForms.map((form) => String(form?.templateId ?? "")));
  const pushed = [];
  const alreadyLinked = [];
  for (const item of candidates) {
    if (present.has(String(item.templateId))) {
      alreadyLinked.push(String(item.templateId));
      continue;
    }
    linkedForms.push(item);
    present.add(String(item.templateId));
    pushed.push({ templateId: item.templateId, keySpaceId: item.keySpaceId });
  }
  const result = { candidates: candidates.length, pushed, alreadyLinked, linksTsSource: null, updated: null, updateBody: null };
  if (!pushed.length) return result;

  const isInt = (value) => /^\d+$/.test(String(value ?? ""));
  const hasTs = links.data.ts !== undefined && links.data.ts !== null && String(links.data.ts).trim() !== "";
  let ts;
  if (hasTs) {
    if (!isInt(links.data.ts)) throw new Error("KndLinks ts must be an integer to add 1500.");
    ts = String(BigInt(String(links.data.ts)) + 1500n);
    result.linksTsSource = "incremented";
  } else {
    // No ts in KndLinks: take the Standard Scales ts + 1500 (same value the KndLinks tool writes).
    if (!isInt(scales.data.ts)) throw new Error("KndLinks has no ts and the Standard Scales ts is not an integer to copy.");
    ts = String(BigInt(String(scales.data.ts)) + 1500n);
    result.linksTsSource = "copiedFromStandardScales";
  }
  result.updated = { ...links.data, linkedForms, ts };
  result.updateBody = [{ collectionKey: links.collectionKey, jsonData: JSON.stringify(result.updated, null, 4).replace(/\n/g, "\r\n") }];
  return result;
}

// Input rows: { admit_id, patient_id, patient_name, keyspace_id, linked_forms: [{ keyspace_id, name, template_id, status, create_time }] }.
// A template_id listed more than once keeps the newest create_time.
export function parseLinkedFormEntries(text) {
  const parsed = JSON.parse(text);
  const list = Array.isArray(parsed) ? parsed : [parsed];
  if (!list.length) throw new Error("The JSON array is empty.");
  const seen = new Set();
  const created = (form) => Date.parse(form?.create_time?.$date ?? form?.create_time ?? "") || 0;
  return list.map((row, index) => {
    const keyspaceId = String(row?.keyspace_id ?? row?.keyspaceId ?? "").trim();
    if (!keyspaceId) throw new Error(`Row ${index + 1} needs keyspace_id.`);
    if (seen.has(keyspaceId)) throw new Error(`Row ${index + 1}: keyspace_id ${keyspaceId} appears more than once.`);
    seen.add(keyspaceId);
    const forms = row?.linked_forms ?? row?.linkedForms;
    if (!Array.isArray(forms)) throw new Error(`Row ${index + 1} needs a linked_forms array.`);
    const newest = new Map();
    forms.forEach((form, formIndex) => {
      const templateId = String(form?.template_id ?? form?.templateId ?? "").trim();
      const formKeyspace = String(form?.keyspace_id ?? form?.keySpaceId ?? "").trim();
      if (!templateId || !formKeyspace) throw new Error(`Row ${index + 1}, linked_forms[${formIndex}] needs template_id and keyspace_id.`);
      const current = newest.get(templateId);
      if (!current || created(form) >= created(current.raw)) {
        newest.set(templateId, { templateId, keySpaceId: formKeyspace, status: String(form?.status ?? "").trim(), name: form?.name ?? "", raw: form });
      }
    });
    return {
      admitId: String(row?.admit_id ?? row?.admitId ?? "").trim(),
      patientId: String(row?.patient_id ?? row?.patientId ?? "").trim(),
      patientName: String(row?.patient_name ?? row?.patientName ?? "").trim(),
      keyspaceId,
      date: "",
      linkedForms: [...newest.values()].map(({ raw, ...form }) => form),
      duplicatesDropped: forms.length - newest.size,
    };
  });
}

// Fill empty Standard Scales slots from the given linked forms (matched by templateId), then push
// those entries into KndLinks linkedForms when the templateId is not there yet. ts +1500 on each changed section.
export function reconcileScalesLinksFromList(kndBody, keyspaceId, forms, scalesKey, linksKey) {
  const sections = kndBody?.result?.dataSections ?? kndBody?.dataSections;
  if (!Array.isArray(sections)) throw new Error("GET KND response has no dataSections array.");
  const scales = findKndSection(sections, keyspaceId, scalesKey);
  if (!scales.data) throw new Error(`GET KND has no data section ${scales.collectionKey}.`);
  if (!Array.isArray(scales.data.linkedTemplates)) throw new Error("Standard Scales data has no linkedTemplates array.");
  const links = findKndSection(sections, keyspaceId, linksKey);

  const isInt = (value) => /^\d+$/.test(String(value ?? ""));
  const linkedTemplates = scales.data.linkedTemplates.map((item) => (item && typeof item === "object" ? { ...item } : item));
  const matches = [];
  const alreadyInScales = [];
  const unmatched = [];
  const linkCandidates = [];
  for (const form of forms) {
    const slots = linkedTemplates.filter((item) => item && String(item.templateId ?? "") === form.templateId);
    if (!slots.length) {
      unmatched.push({ templateId: form.templateId, reason: `${form.name || "Template"} is not in Standard Scales linkedTemplates` });
      continue;
    }
    const same = slots.find((item) => String(item.keySpaceId ?? "").trim() === form.keySpaceId);
    if (same) {
      alreadyInScales.push(form.templateId);
      linkCandidates.push(same);
      continue;
    }
    const empty = slots.find((item) => !String(item.keySpaceId ?? "").trim());
    if (!empty) {
      unmatched.push({ templateId: form.templateId, reason: `Slot already filled with ${slots[0].keySpaceId}` });
      continue;
    }
    empty.keySpaceId = form.keySpaceId;
    if (form.status) empty.status = form.status;
    matches.push({ templateId: form.templateId, keySpaceId: form.keySpaceId, status: form.status || null });
    linkCandidates.push(empty);
  }

  const result = { matches, alreadyInScales, unmatched, pushed: [], alreadyLinked: [], linksError: null, linksTsSource: null, updatedSections: [], updateBody: null };
  const body = [];
  let scalesTs = null;
  if (matches.length) {
    if (!isInt(scales.data.ts)) throw new Error("Standard Scales ts must be an integer to add 1500.");
    scalesTs = String(BigInt(String(scales.data.ts)) + 1500n);
    const updated = { ...scales.data, linkedTemplates, ts: scalesTs };
    result.updatedSections.push({ collectionKey: scales.collectionKey, data: updated });
    body.push({ collectionKey: scales.collectionKey, jsonData: JSON.stringify(updated, null, 4).replace(/\n/g, "\r\n") });
  }

  if (!links.data) {
    result.linksError = `GET KND has no data section ${links.collectionKey}.`;
  } else {
    const linkedForms = Array.isArray(links.data.linkedForms) ? [...links.data.linkedForms] : [];
    const present = new Set(linkedForms.map((item) => String(item?.templateId ?? "")));
    for (const item of linkCandidates) {
      const templateId = String(item.templateId);
      if (present.has(templateId)) {
        result.alreadyLinked.push(templateId);
        continue;
      }
      linkedForms.push({ ...item });
      present.add(templateId);
      result.pushed.push({ templateId, keySpaceId: item.keySpaceId });
    }
    if (result.pushed.length) {
      const hasTs = links.data.ts !== undefined && links.data.ts !== null && String(links.data.ts).trim() !== "";
      let ts;
      if (hasTs) {
        if (!isInt(links.data.ts)) throw new Error("KndLinks ts must be an integer to add 1500.");
        ts = String(BigInt(String(links.data.ts)) + 1500n);
        result.linksTsSource = "incremented";
      } else {
        if (!scalesTs && !isInt(scales.data.ts)) throw new Error("KndLinks has no ts and the Standard Scales ts is not an integer to copy.");
        ts = scalesTs || String(BigInt(String(scales.data.ts)) + 1500n);
        result.linksTsSource = "copiedFromStandardScales";
      }
      const updated = { ...links.data, linkedForms, ts };
      result.updatedSections.push({ collectionKey: links.collectionKey, data: updated });
      body.push({ collectionKey: links.collectionKey, jsonData: JSON.stringify(updated, null, 4).replace(/\n/g, "\r\n") });
    }
  }
  result.updateBody = body.length ? body : null;
  return result;
}

export function parseAdmitKeyspaceEntries(text, requireDate = true) {
  const parsed = JSON.parse(text);
  const list = Array.isArray(parsed) ? parsed : [parsed];
  if (!list.length) throw new Error("The JSON array is empty.");
  const seen = new Set();
  return list.map((row, index) => {
    const admitId = String(row?.admit_id ?? row?.admitId ?? "").trim();
    const keyspaceId = String(row?.keyspace_id ?? row?.keyspaceId ?? "").trim();
    const date = String(row?.date ?? row?.doc_date ?? row?.assessmentDate ?? "").trim().slice(0, 10);
    if (!keyspaceId) throw new Error(`Row ${index + 1} needs keyspace_id.`);
    if (requireDate && (!admitId || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
      throw new Error(`Row ${index + 1} needs admit_id, keyspace_id and date (YYYY-MM-DD...).`);
    }
    if (seen.has(keyspaceId)) throw new Error(`Row ${index + 1}: keyspace_id ${keyspaceId} appears more than once.`);
    seen.add(keyspaceId);
    return { admitId, keyspaceId, date };
  });
}

const BULK_STATUS_STYLES = {
  pending: "bg-gray-100 text-gray-600",
  ready: "bg-amber-100 text-amber-800",
  noop: "bg-gray-100 text-gray-600",
  error: "bg-red-100 text-red-700",
  updated: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-700",
  skipped: "bg-gray-100 text-gray-500",
};
const BULK_STATUS_LABELS = {
  pending: "Pending",
  ready: "Ready to update",
  noop: "Nothing to update",
  error: "Preview error",
  updated: "Updated",
  failed: "Update failed",
  skipped: "Skipped",
};

const BULK_MODES = [
  ["kndLinks", "Standard Scales + KndLinks"],
  ["standardScales", "Standard Scales only"],
  ["scalesToLinks", "Copy Standard Scales → KndLinks (no chart / date)"],
  ["listToScalesLinks", "Compare Standard Scales with KND directly (linked_forms list → Standard Scales + KndLinks)"],
];

function BulkRemovedSubformCorrection({ baseUrl, buildHeaders, showProgressToast, initialMode = "kndLinks" }) {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState(initialMode);
  const usesLinks = mode !== "standardScales";
  const usesList = mode === "listToScalesLinks";
  const usesChart = mode !== "scalesToLinks" && !usesList;
  const [scalesKey, setScalesKey] = useState("clskldcmn_StandardScales_1_0");
  const [linksKey, setLinksKey] = useState("clcmn_KndLinks_1_0");
  const [rows, setRows] = useState(null);
  const [phase, setPhase] = useState(null);
  const [openRow, setOpenRow] = useState(null);
  const [error, setError] = useState("");
  const stopRef = useRef(false);
  const running = phase !== null;

  function reset() {
    setRows(null);
    setOpenRow(null);
  }

  function authError(headers) {
    return headers.Authorization && headers.Cookie ? "" : "Set the Bearer token and cookie in Data Correction first.";
  }

  async function getJson(url, label, headers) {
    const response = await executePostmanRequest({ method: "GET", url, headers });
    if (response.status < 200 || response.status >= 300) {
      const err = new Error(`${label} returned ${response.status} ${response.statusText || ""}`.trim());
      err.status = response.status;
      throw err;
    }
    return typeof response.body === "string" ? JSON.parse(response.body) : response.body;
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      setInput(await file.text());
      reset();
    } catch (err) {
      setError(err.message || "Could not read JSON file.");
    }
  }

  async function preparePreview() {
    setError("");
    let entries;
    try {
      entries = usesList ? parseLinkedFormEntries(input) : parseAdmitKeyspaceEntries(input, usesChart);
    } catch (err) {
      return setError(`Invalid input: ${err.message}`);
    }
    if (!scalesKey.trim() || (usesLinks && !linksKey.trim())) return setError("Data section keys are required.");
    const headers = buildHeaders();
    const missingAuth = authError(headers);
    if (missingAuth) return setError(missingAuth);

    stopRef.current = false;
    setPhase("preview");
    setOpenRow(null);
    const next = entries.map((entry) => ({ ...entry, status: "pending" }));
    setRows([...next]);
    const chartCache = new Map();
    for (const [index, entry] of entries.entries()) {
      if (stopRef.current) {
        for (let i = index; i < next.length; i++) next[i] = { ...next[i], status: "skipped", message: "Stopped" };
        break;
      }
      let authFailed = false;
      try {
        if (usesList) {
          const knd = await getJson(`${baseUrl}/cdocp/v1/${encodeURIComponent(entry.keyspaceId)}/docs`, "GET KND", headers);
          const result = reconcileScalesLinksFromList(knd, entry.keyspaceId, entry.linkedForms, scalesKey.trim(), linksKey.trim());
          next[index] = {
            ...entry,
            status: result.updateBody ? "ready" : "noop",
            matches: result.matches,
            alreadyInScales: result.alreadyInScales,
            unmatched: result.unmatched,
            pushed: result.pushed,
            alreadyLinked: result.alreadyLinked,
            linksError: result.linksError,
            linksTsSource: result.linksTsSource,
            message: entry.linkedForms.length ? "" : "No linked_forms given",
            updateBody: result.updateBody,
          };
          setRows([...next]);
          showProgressToast("success", `Preview ${index + 1}/${entries.length}`, `${next.filter((row) => row.status === "ready").length} ready`);
          if (index < entries.length - 1) await new Promise((resolve) => setTimeout(resolve, 100));
          continue;
        }
        if (!usesChart) {
          const knd = await getJson(`${baseUrl}/cdocp/v1/${encodeURIComponent(entry.keyspaceId)}/docs`, "GET KND", headers);
          const result = syncKndLinksFromScales(knd, entry.keyspaceId, scalesKey.trim(), linksKey.trim());
          next[index] = {
            ...entry,
            status: result.updateBody ? "ready" : "noop",
            candidates: result.candidates,
            pushed: result.pushed,
            alreadyLinked: result.alreadyLinked,
            linksTsSource: result.linksTsSource,
            message: result.candidates ? "" : "No Standard Scales linkedTemplates with keySpaceId and status",
            updateBody: result.updateBody,
          };
          setRows([...next]);
          showProgressToast("success", `Preview ${index + 1}/${entries.length}`, `${next.filter((row) => row.status === "ready").length} ready`);
          if (index < entries.length - 1) await new Promise((resolve) => setTimeout(resolve, 100));
          continue;
        }
        let docs = chartCache.get(entry.admitId);
        if (!docs) {
          const body = await getJson(`${baseUrl}/cdocp/v1/charts/${encodeURIComponent(entry.admitId)}//fields?n=forms`, "GET Chart", headers);
          docs = Array.isArray(body) ? body : Array.isArray(body?.result) ? body.result : [body];
          chartCache.set(entry.admitId, docs);
        }
        const knd = await getJson(`${baseUrl}/cdocp/v1/${encodeURIComponent(entry.keyspaceId)}/docs`, "GET KND", headers);
        const result = mode === "kndLinks"
          ? reconcileKndLinks(docs, knd, entry.date, entry.keyspaceId, scalesKey.trim(), linksKey.trim())
          : reconcileStandardScales(docs, knd, entry.date, entry.keyspaceId, scalesKey.trim());
        next[index] = {
          ...entry,
          status: result.updateBody ? "ready" : "noop",
          formsCount: result.formsCount,
          matches: result.matches,
          unmatched: result.unmatched,
          pushed: result.pushed || [],
          alreadyLinked: result.alreadyLinked || [],
          linksError: result.linksError || null,
          linksTsSource: result.linksTsSource || null,
          updateBody: result.updateBody,
        };
      } catch (err) {
        authFailed = err.status === 401 || err.status === 403;
        next[index] = { ...entry, status: "error", message: err.message || "Could not prepare correction." };
      }
      if (authFailed) {
        for (let i = index + 1; i < next.length; i++) next[i] = { ...next[i], status: "skipped", message: "Skipped after authorization failure" };
      }
      setRows([...next]);
      const ready = next.filter((row) => row.status === "ready").length;
      const errors = next.filter((row) => row.status === "error").length;
      showProgressToast(errors && !ready ? "error" : "success", `Preview ${index + 1}/${entries.length}`, `${ready} ready${errors ? ` · ${errors} error(s)` : ""}`);
      if (authFailed) break;
      if (index < entries.length - 1) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    setRows([...next]);
    setPhase(null);
  }

  async function runUpdates() {
    setError("");
    const targets = rows.map((row, index) => ({ row, index })).filter(({ row }) => row.status === "ready");
    if (!targets.length) return;
    const headers = buildHeaders();
    const missingAuth = authError(headers);
    if (missingAuth) return setError(missingAuth);
    if (!window.confirm(`Send UPDATE KND (PUT) for ${targets.length} keyspace(s) to ${baseUrl}?`)) return;

    stopRef.current = false;
    setPhase("update");
    const next = [...rows];
    for (const [position, { row, index }] of targets.entries()) {
      if (stopRef.current) {
        for (const { index: rest } of targets.slice(position)) next[rest] = { ...next[rest], status: "skipped", message: "Stopped before update" };
        break;
      }
      let authFailed = false;
      const url = `${baseUrl}/syncp/v1/knd/${encodeURIComponent(row.keyspaceId)}/comps`;
      try {
        const response = await executePostmanRequest({ method: "PUT", url, headers, body: JSON.stringify(row.updateBody) });
        const ok = response.status >= 200 && response.status < 300;
        authFailed = response.status === 401 || response.status === 403;
        next[index] = {
          ...row,
          status: ok ? "updated" : "failed",
          httpStatus: response.status,
          message: ok ? "" : `UPDATE KND returned ${response.status} ${response.statusText || ""}`.trim(),
          response: response.body,
        };
      } catch (err) {
        next[index] = { ...row, status: "failed", message: err.message || "UPDATE KND request failed." };
      }
      if (authFailed) {
        for (const { index: rest } of targets.slice(position + 1)) next[rest] = { ...next[rest], status: "skipped", message: "Skipped after authorization failure" };
      }
      setRows([...next]);
      const done = next.filter((r) => r.status === "updated").length;
      const failed = next.filter((r) => r.status === "failed").length;
      showProgressToast(failed && !done ? "error" : "success", `${done}/${targets.length} updated`, `${position + 1}/${targets.length} processed${failed ? ` · ${failed} failed` : ""}`);
      if (authFailed) break;
      if (position < targets.length - 1) await new Promise((resolve) => setTimeout(resolve, 200));
    }
    setRows([...next]);
    setPhase(null);
  }

  function downloadReport() {
    const report = rows.map((row) => ({
      admit_id: row.admitId,
      ...(usesList ? { patient_id: row.patientId, patient_name: row.patientName } : {}),
      keyspace_id: row.keyspaceId,
      ...(usesList ? {} : { date: row.date }),
      status: row.status,
      ...(usesChart || usesList ? { filled: (row.matches || []).map((m) => ({ templateId: m.templateId, keySpaceId: m.keySpaceId })) } : { candidates: row.candidates ?? null }),
      ...(usesList ? { alreadyInScales: row.alreadyInScales || [], duplicatesDropped: row.duplicatesDropped || 0 } : {}),
      ...(usesLinks ? { pushed: row.pushed || [], alreadyLinked: row.alreadyLinked || [], linksError: row.linksError || null } : {}),
      unmatched: row.unmatched || [],
      ...(row.linksTsSource ? { linksTsSource: row.linksTsSource } : {}),
      ...(row.httpStatus ? { httpStatus: row.httpStatus } : {}),
      ...(row.message ? { message: row.message } : {}),
      ...(row.updateBody ? { updateBody: row.updateBody } : {}),
    }));
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `bulk_${mode}_correction_report.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  const counts = (rows || []).reduce((acc, row) => ({ ...acc, [row.status]: (acc[row.status] || 0) + 1 }), {});
  const readyCount = counts.ready || 0;

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <h2 className="text-xl font-bold text-gray-900">Bulk Removed Subform Data Correction in KND</h2>
        {usesList ? (
          <p className="text-sm text-gray-500">
            Paste or upload a JSON array of <code className="bg-gray-100 px-1 rounded">{"{ admit_id, patient_id, patient_name, keyspace_id, linked_forms: [{ keyspace_id, name, template_id, status, create_time }] }"}</code>.
            Step 1 fetches the KND, fills each empty Standard Scales <code className="bg-gray-100 px-1 rounded">linkedTemplates</code> slot whose templateId matches a linked form (keySpaceId + status), and adds those entries to KndLinks <code className="bg-gray-100 px-1 rounded">linkedForms</code> when the templateId is missing there; nothing is sent.
            A template_id listed twice keeps the newest create_time. Slots already filled with another keyspace are left alone. Step 2 sends UPDATE KND (Standard Scales + KndLinks) for every row that is ready.
          </p>
        ) : usesChart ? (
          <p className="text-sm text-gray-500">
            Paste or upload a JSON array of <code className="bg-gray-100 px-1 rounded">{"{ admit_id, keyspace_id, date }"}</code>.
            Step 1 fetches the chart forms and KND for every row and builds the payloads; nothing is sent. Step 2 sends UPDATE KND for every row that is ready.
            Each chart is fetched once per admit ID.
          </p>
        ) : (
          <p className="text-sm text-gray-500">
            Paste or upload a JSON array of <code className="bg-gray-100 px-1 rounded">{"{ admit_id, keyspace_id }"}</code> (admit_id is only shown in the report).
            Step 1 fetches the KND for every keyspace and copies each Standard Scales <code className="bg-gray-100 px-1 rounded">linkedTemplates</code> entry that has a <code className="bg-gray-100 px-1 rounded">keySpaceId</code> and <code className="bg-gray-100 px-1 rounded">status</code> into KndLinks <code className="bg-gray-100 px-1 rounded">linkedForms</code> when its templateId is missing there; nothing is sent.
            Step 2 sends UPDATE KND (KndLinks section only) for every row that is ready.
          </p>
        )}
        <div className="flex flex-wrap gap-4 text-sm">
          {BULK_MODES.map(([value, label]) => (
            <label key={value} className="flex items-center gap-2">
              <input type="radio" name="bulk-correction-mode" checked={mode === value} disabled={running} onChange={() => { setMode(value); reset(); }} />
              {label}
            </label>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="text-xs font-semibold text-gray-600">Standard Scales section key
            <input value={scalesKey} disabled={running} onChange={(e) => { setScalesKey(e.target.value); reset(); }}
              className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
          </label>
          {usesLinks && (
            <label className="text-xs font-semibold text-gray-600">KndLinks section key
              <input value={linksKey} disabled={running} onChange={(e) => { setLinksKey(e.target.value); reset(); }}
                className="block w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm" />
            </label>
          )}
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-600">Entries JSON</span>
            <label className="flex items-center gap-1 text-xs text-blue-700 cursor-pointer">
              <FileUp className="w-3.5 h-3.5" /> Upload JSON file
              <input type="file" accept=".json,application/json" className="hidden" disabled={running} onChange={handleFile} />
            </label>
          </div>
          <textarea value={input} disabled={running} onChange={(e) => { setInput(e.target.value); reset(); }} rows={8}
            placeholder={usesList
              ? '[\n  { "admit_id": "15468", "patient_id": "MRN10319", "patient_name": "WILLIAMS, MILENYA", "keyspace_id": "01M67NN5W2KDAWM761V4Z2H764",\n    "linked_forms": [ { "keyspace_id": "01M7AJ3RW14QY1B4KVN6FARMGY", "name": "Braden Scale", "template_id": "100000006", "status": "approved", "create_time": "2026-11-13T13:38:50.801Z" } ] }\n]'
              : usesChart
              ? '[\n  { "admit_id": "15468", "keyspace_id": "01M67NN5W2KDAWM761V4Z2H764", "date": "2026-10-27T00:00:00" }\n]'
              : '[\n  { "admit_id": "15468", "keyspace_id": "01M67NN5W2KDAWM761V4Z2H764" }\n]'}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs" />
        </div>
        <div className="flex flex-wrap gap-3">
          <button onClick={preparePreview} disabled={running || !input.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50">
            {phase === "preview" && <Loader2 className="w-4 h-4 animate-spin" />} 1. Prepare preview (read-only)
          </button>
          <button onClick={runUpdates} disabled={running || !readyCount}
            className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-semibold hover:bg-amber-600 disabled:opacity-50">
            {phase === "update" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} 2. Run UPDATE KND for {readyCount} ready
          </button>
          {running && (
            <button onClick={() => { stopRef.current = true; }} className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-700 rounded-lg text-sm font-semibold">
              <X className="w-4 h-4" /> Stop
            </button>
          )}
          {rows && !running && (
            <button onClick={downloadReport} className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm font-semibold">
              <Download className="w-4 h-4" /> Download report
            </button>
          )}
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {rows && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2 py-1 rounded bg-gray-50 text-gray-700 font-semibold">{rows.length} row(s)</span>
            {Object.entries(counts).map(([status, count]) => (
              <span key={status} className={`px-2 py-1 rounded font-semibold ${BULK_STATUS_STYLES[status]}`}>{BULK_STATUS_LABELS[status]}: {count}</span>
            ))}
          </div>
          <p className="text-xs text-gray-500">Each updated section&apos;s <code className="bg-gray-100 px-1 rounded">ts</code> is incremented by <strong>+1500</strong>{usesLinks ? " (a KndLinks section with no ts gets the Standard Scales ts + 1500)" : ""}. Running the preview again after an update shows those rows as &quot;Nothing to update&quot;.</p>
          <div className="overflow-auto max-h-[36rem] border border-gray-200 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 sticky top-0">
                <tr className="text-left text-gray-600">
                  <th className="px-2 py-2">#</th>
                  <th className="px-2 py-2">Admit</th>
                  <th className="px-2 py-2">Keyspace</th>
                  {usesChart && <th className="px-2 py-2">Date</th>}
                  <th className="px-2 py-2">Status</th>
                  <th className="px-2 py-2">{usesChart || usesList ? "Filled" : "In Scales"}</th>
                  {usesLinks && <th className="px-2 py-2">Pushed</th>}
                  <th className="px-2 py-2">Notes</th>
                  <th className="px-2 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const notes = [
                    row.message,
                    row.linksError && `KndLinks not updated: ${row.linksError}`,
                    row.alreadyLinked?.length ? `${row.alreadyLinked.length} already linked` : "",
                    row.alreadyInScales?.length ? `${row.alreadyInScales.length} already in Standard Scales` : "",
                    row.duplicatesDropped ? `${row.duplicatesDropped} duplicate template(s) dropped (kept newest)` : "",
                    row.linksTsSource === "copiedFromStandardScales" ? "KndLinks had no ts: copied Standard Scales ts" : "",
                    row.unmatched?.length ? `Unmatched: ${row.unmatched.map((u) => `${u.templateId || "(missing ID)"}: ${u.reason}`).join("; ")}` : "",
                  ].filter(Boolean).join(" · ");
                  return (
                    <React.Fragment key={row.keyspaceId}>
                      <tr className="border-t border-gray-100 align-top">
                        <td className="px-2 py-1.5 text-gray-400">{index + 1}</td>
                        <td className="px-2 py-1.5 font-mono">{row.admitId}</td>
                        <td className="px-2 py-1.5 font-mono">{row.keyspaceId}</td>
                        {usesChart && <td className="px-2 py-1.5 font-mono">{row.date}</td>}
                        <td className="px-2 py-1.5">
                          <span className={`px-2 py-0.5 rounded whitespace-nowrap ${BULK_STATUS_STYLES[row.status]}`}>
                            {BULK_STATUS_LABELS[row.status]}{row.httpStatus ? ` (${row.httpStatus})` : ""}
                          </span>
                        </td>
                        <td className="px-2 py-1.5">{usesChart || usesList ? (row.matches ? row.matches.length : "") : (row.candidates ?? "")}</td>
                        {usesLinks && <td className="px-2 py-1.5">{row.pushed ? row.pushed.length : ""}</td>}
                        <td className={`px-2 py-1.5 ${["error", "failed"].includes(row.status) ? "text-red-700" : "text-amber-700"}`}>{notes}</td>
                        <td className="px-2 py-1.5">
                          {row.updateBody && (
                            <button onClick={() => setOpenRow(openRow === row.keyspaceId ? null : row.keyspaceId)} className="text-blue-700 whitespace-nowrap">
                              {openRow === row.keyspaceId ? "Hide" : "Payload"}
                            </button>
                          )}
                        </td>
                      </tr>
                      {openRow === row.keyspaceId && row.updateBody && (
                        <tr>
                          <td colSpan={7 + (usesChart ? 1 : 0) + (usesLinks ? 1 : 0)} className="px-2 pb-2">
                            <pre className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-mono text-xs overflow-auto max-h-80">{JSON.stringify(row.updateBody, null, 2)}</pre>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DataCorrection() {
  const [expandedTool, setExpandedTool] = useState(null);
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
  // GET KND → DocHeader patient name correction
  const [patientMasterText, setPatientMasterText] = useState("");
  const [patientNameOut, setPatientNameOut] = useState(null);
  // GET + UPDATE per record run: results live in a ref (36k+ rows); state only carries progress
  const [pnRun, setPnRun] = useState(null);
  const [pnConcurrency, setPnConcurrency] = useState(3);
  const pnResultsRef = useRef([]);
  const pnStopRef = useRef(false);
  const [kndComponent, setKndComponent] = useState("");
  // GET KND component dropdown: components used before (kept in localStorage)
  const [kndComponentHistory, setKndComponentHistory] = useState(() => {
    try {
      const v = JSON.parse(loadStored(KND_COMPONENT_HISTORY_KEY) || "[]");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  });
  // Expanded "Responses" / component-output panels (collapsed by default so big runs don't freeze)
  const [expandedResponses, setExpandedResponses] = useState({});
  const [componentOutOpen, setComponentOutOpen] = useState(false);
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

  // UPDATE KND raw bodies are [{ collectionKey, jsonData }] — surface the parsed
  // jsonData so the PUT payload can be reviewed before sending.
  const rawBodyParsedSections = useMemo(() => {
    if (expandedCardId !== "updateKnd" || bodyMode !== "raw" || !rawBody.trim()) return null;
    try {
      const parsed = JSON.parse(rawBody.trim());
      const list = Array.isArray(parsed) ? parsed : [parsed];
      if (!list.length || !list.every((item) => item && typeof item === "object" && typeof item.collectionKey === "string" && typeof item.jsonData === "string")) return null;
      return list.map((item) => {
        let data = null;
        try { data = JSON.parse(item.jsonData); } catch {}
        return { collectionKey: item.collectionKey, data };
      });
    } catch {
      return null;
    }
  }, [expandedCardId, bodyMode, rawBody]);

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
      setResponse({ ...res, requestMethod: m, requestUrl: u, ranAt: Date.now() });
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
      if (card.id === "updateChart" && body) {
        body = normalizeChartBody(body, { periodKey: subDocPathKey, indent, lineEnding });
      }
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

  function rememberKndComponent(name) {
    const value = String(name || "").trim();
    if (!value) return;
    setKndComponentHistory((prev) => {
      const next = [value, ...prev.filter((x) => x !== value)].slice(0, KND_COMPONENT_HISTORY_MAX);
      storeValue(KND_COMPONENT_HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }

  async function executeEntries(card, entries, meta = {}) {
    const needsBody = cardNeedsBody(card);
    meta = { ...meta, startedAt: Date.now() };
    setBulkRuns((prev) => ({ ...prev, [card.id]: { ...meta, running: true, results: [] } }));
    setExpandedResponses({});
    setComponentOutOpen(false);
    if (meta.component) rememberKndComponent(meta.component);
    const headers = buildHeaders();
    const results = [];
    let lastFlush = 0;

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
          ranAt: new Date(start).toISOString(),
          method,
          url: fullUrl,
        });
      } catch (err) {
        results.push({ id: entry.id, ok: false, error: err.message, timeMs: Date.now() - start, ranAt: new Date(start).toISOString(), method, url: fullUrl });
      }
      // Re-rendering after every response froze the page on big runs; flush progress at most every BULK_PROGRESS_FLUSH_MS
      if (Date.now() - lastFlush >= BULK_PROGRESS_FLUSH_MS) {
        lastFlush = Date.now();
        setBulkRuns((prev) => ({ ...prev, [card.id]: { ...meta, running: true, results: [...results] } }));
        await new Promise((resolve) => setTimeout(resolve, 0)); // let the browser paint
      }
      if (card.id === "fireKndEvent" && index < entries.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
    setBulkRuns((prev) => ({ ...prev, [card.id]: { ...meta, running: false, finishedAt: Date.now(), results } }));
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
      ranAt: r.ranAt,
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

  // GET KND → DocHeader: build UPDATE KND entries with patientName from the master list and ts + 1500
  function buildPatientNameOutput(run, found, inputEntries, keyField) {
    if (!keyField) {
      setPatientNameOut({ run, error: "Choose the Keyspace ID field of the GET KND input first." });
      return;
    }
    if (!patientMasterText.trim()) {
      setPatientNameOut({ run, error: "Paste or upload the patient master list." });
      return;
    }
    try {
      const { byAdmit, duplicates } = parsePatientMasterList(patientMasterText);
      const out = buildPatientNameUpdates(found, inputEntries, keyField, byAdmit, run.component);
      setPatientNameOut({ run, ...out, masterCount: byAdmit.size, duplicates });
      pushToast(
        out.skipped.length ? "error" : "success",
        "Patient name update",
        `${out.updates.length} to update · ${out.unchanged.length} already correct · ${out.skipped.length} skipped`
      );
    } catch (err) {
      setPatientNameOut({ run, error: `Patient master list: ${err.message}` });
    }
  }

  // For each keyspace ID: one GET KND → for each requested component (the input's "component" field,
  // else the card's component) → new patient name/ID + ts → UPDATE KND only when something changed.
  // Every keyspace/component is logged as modified / no_change / skipped / failed. Safe to re-run:
  // records already corrected come back as no_change and are not updated again.
  async function runPatientNameCorrection(entries, keyField, fallbackComponent) {
    if (!keyField) return pushToast("error", "Patient name update", "Choose the Keyspace ID field first.");
    if (!patientMasterText.trim()) return pushToast("error", "Patient name update", "Paste or upload the patient master list.");
    let byAdmit;
    try {
      byAdmit = parsePatientMasterList(patientMasterText).byAdmit;
    } catch (err) {
      return pushToast("error", "Patient master list", err.message);
    }
    // keyspace ID -> { admitId, components } in input order
    const jobs = new Map();
    let noComponent = 0;
    for (const { item } of entries) {
      if (!isPlainObject(item)) continue;
      const id = item[keyField] == null ? "" : String(item[keyField]).trim();
      if (!id) continue;
      const component = String(item.component || fallbackComponent || "").trim();
      if (!component) { noComponent++; continue; }
      const job = jobs.get(id) || { id, admitId: null, components: new Set() };
      job.components.add(component);
      const admitId = item.admit_id ?? item.admitId;
      if (admitId != null && !job.admitId) job.admitId = String(admitId).trim();
      jobs.set(id, job);
    }
    if (noComponent) return pushToast("error", "Patient name update", `${noComponent} entries have no "component" — add it to the input or enter one on the card.`);
    const list = [...jobs.values()];
    if (!list.length) return pushToast("error", "Patient name update", "No keyspace IDs in the input.");
    const unmapped = [...new Set(list.flatMap((j) => [...j.components]))].filter((c) => !PATIENT_FIELD_MAP[c]);
    if (unmapped.length) return pushToast("error", "Patient name update", `Not in the patient field map: ${unmapped.join(", ")}`);
    const total = list.reduce((n, j) => n + j.components.size, 0);
    const getCard = CARDS.find((c) => c.id === "getKnd");
    const updateCard = CARDS.find((c) => c.id === "updateKnd");
    const headers = buildHeaders();
    const counts = { modified: 0, no_change: 0, skipped: 0, failed: 0 };
    pnResultsRef.current = [];
    pnStopRef.current = false;
    const startedAt = Date.now();
    let done = 0;
    setPnRun({ running: true, total, done: 0, counts: { ...counts }, startedAt });

    const record = (r) => {
      pnResultsRef.current.push(r);
      counts[r.result]++;
    };

    async function processOne(job) {
      const { id, admitId } = job;
      const components = [...job.components];
      const getUrl = `${baseUrl}/${buildPath(getCard, { id })}`;
      let res;
      try {
        res = await executePostmanRequest({ method: "GET", url: getUrl, headers, body: null });
      } catch (err) {
        components.forEach((component) => record({ keyspace_id: id, component, admit_id: admitId, result: "failed", reason: `GET failed: ${err.message}` }));
        return;
      }
      if (!(res.status >= 200 && res.status < 300)) {
        components.forEach((component) => record({ keyspace_id: id, component, admit_id: admitId, result: "failed", reason: `GET ${res.status} ${res.statusText || ""}`.trim() }));
        return;
      }
      for (const component of components) {
        const sections = matchComponentSections(res.body, component);
        if (!sections.length) {
          record({ keyspace_id: id, component, admit_id: admitId, result: "skipped", reason: `No ${component} section in the KND` });
          continue;
        }
        for (const section of sections) {
          const r = patientNameUpdateFor(id, section.d, admitId, byAdmit, component);
          if (r.result !== "modified") {
            record(r);
            continue;
          }
          const { d, ...info } = r;
          try {
            const body = cardBody(updateCard, { keyspace_id: id, d }, id);
            const upd = await executePostmanRequest({ method: updateCard.method, url: `${baseUrl}/${buildPath(updateCard, { id })}`, headers, body });
            if (upd.status >= 200 && upd.status < 300) record({ ...info, update_status: upd.status });
            else record({ ...info, result: "failed", reason: `UPDATE ${upd.status} ${upd.statusText || ""}`.trim(), update_status: upd.status });
          } catch (err) {
            record({ ...info, result: "failed", reason: `UPDATE failed: ${err.message}` });
          }
        }
      }
    }

    let next = 0;
    let jobsDone = 0;
    const workers = Array.from({ length: Math.max(1, Math.min(10, Number(pnConcurrency) || 1)) }, async () => {
      while (!pnStopRef.current && next < list.length) {
        const job = list[next++];
        await processOne(job);
        done += job.components.size;
        jobsDone++;
        if (jobsDone % 5 === 0 || next >= list.length) {
          setPnRun((prev) => ({ ...prev, done, counts: { ...counts } }));
        }
      }
    });
    await Promise.all(workers);
    const stopped = pnStopRef.current;
    setPnRun({ running: false, stopped, total, done, counts: { ...counts }, startedAt, finishedAt: Date.now() });
    pushToast(
      counts.failed ? "error" : "success",
      `Patient name update ${stopped ? "stopped" : "finished"}`,
      `${counts.modified} modified · ${counts.no_change} no change · ${counts.skipped} skipped · ${counts.failed} failed (${done}/${total})`
    );
  }

  function downloadPatientRunResults(filter) {
    const rows = filter === "leftovers"
      ? pnResultsRef.current.filter((r) => r.leftovers?.length)
      : filter ? pnResultsRef.current.filter((r) => r.result === filter) : pnResultsRef.current;
    downloadJson(rows, `patient_name_update_${filter || "all"}_results.json`);
  }

  function handlePatientMasterFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { setPatientMasterText(String(reader.result || "")); setPatientNameOut(null); };
    reader.readAsText(file);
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

  // Prefill UPDATE KND from a correction tool preview, then redirect to the card
  function sendToolPayloadToKnd(keyspaceId, updateBody, parsedList) {
    sendToUpdate("updateKnd", { id: keyspaceId }, parsedList);
    setBodyMode("raw");
    setRawBody(JSON.stringify(updateBody, null, 2));
    getReturnState.current = { tool: expandedTool };
  }

  function backFromCard(cardId) {
    const previous = getReturnState.current;
    getReturnState.current = null;
    if (previous?.tool) {
      setExpandedCardId(null);
    } else if (previous && ["updateChart", "updateKnd"].includes(cardId)) {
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
            {res.ranAt && <span className="text-sm text-gray-600" title="When this request ran">Ran at {fmtRunTime(res.ranAt)}</span>}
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
            {rawBodyParsedSections && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-600">
                  Parsed jsonData for the PUT request — each section&apos;s <code className="bg-gray-100 px-1 rounded">ts</code> must be incremented by <strong>+1500</strong>.
                </p>
                {rawBodyParsedSections.map((section) => (
                  <details key={section.collectionKey} className="border border-gray-200 rounded-lg bg-gray-50">
                    <summary className="px-3 py-2 text-xs font-mono text-gray-700 cursor-pointer select-none">
                      {section.collectionKey}
                      {section.data?.ts != null && <span className="ml-2 text-emerald-700">ts: {String(section.data.ts)}</span>}
                    </summary>
                    <pre className="px-3 pb-3 text-xs font-mono text-gray-700 overflow-auto max-h-80">
                      {section.data === null ? "(jsonData is not valid JSON)" : JSON.stringify(section.data, null, 2)}
                    </pre>
                  </details>
                ))}
              </div>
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

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2"><Database className="w-5 h-5 text-emerald-600" /> Tools</h3>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => setExpandedTool("standardScales")}
              className="w-full sm:w-96 bg-white rounded-xl border border-gray-200 shadow-sm p-4 text-left hover:border-emerald-300 hover:shadow-md transition-all">
              <span className="text-sm font-semibold text-gray-800">Removed Subform Data Correction in KND for Standard Scales</span>
              <span className="block text-xs text-gray-500 mt-2">Fetch chart forms and Standard Scales KND, then prepare a reviewable update payload.</span>
            </button>
            <button onClick={() => setExpandedTool("kndLinks")}
              className="w-full sm:w-96 bg-white rounded-xl border border-gray-200 shadow-sm p-4 text-left hover:border-emerald-300 hover:shadow-md transition-all">
              <span className="text-sm font-semibold text-gray-800">Removed Subform Data Correction in KND for KndLinks</span>
              <span className="block text-xs text-gray-500 mt-2">Fill Standard Scales keyspace IDs and push them into KndLinks linkedForms.</span>
            </button>
            <button onClick={() => setExpandedTool("bulkRemovedSubform")}
              className="w-full sm:w-96 bg-white rounded-xl border border-gray-200 shadow-sm p-4 text-left hover:border-emerald-300 hover:shadow-md transition-all">
              <span className="text-sm font-semibold text-gray-800">Bulk Removed Subform Data Correction (Standard Scales / KndLinks)</span>
              <span className="block text-xs text-gray-500 mt-2">Upload admit_id / keyspace_id / date JSON, preview every row, then run all UPDATE KND calls at once.</span>
            </button>
            <button onClick={() => setExpandedTool("dxDedupe")}
              className="w-full sm:w-96 bg-white rounded-xl border border-gray-200 shadow-sm p-4 text-left hover:border-emerald-300 hover:shadow-md transition-all">
              <span className="text-sm font-semibold text-gray-800">Diagnosis Dedupe — Chart + KND</span>
              <span className="block text-xs text-gray-500 mt-2">Upload admit_id / careperiod_id / keyspace_id JSON. Marks duplicate chart diagnoses deleted and syncs the same list into the KND DiagnosisRecord (ts +1500).</span>
            </button>
            <button onClick={() => setExpandedTool("bulkScalesToLinks")}
              className="w-full sm:w-96 bg-white rounded-xl border border-gray-200 shadow-sm p-4 text-left hover:border-emerald-300 hover:shadow-md transition-all">
              <span className="text-sm font-semibold text-gray-800">Bulk Copy Standard Scales → KndLinks linkedForms</span>
              <span className="block text-xs text-gray-500 mt-2">Upload admit_id / keyspace_id JSON. Copies Standard Scales linked templates with keySpaceId and status into KndLinks when missing.</span>
            </button>
          </div>
        </section>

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
                      {run.startedAt && <span className="text-gray-400"> · {fmtRunTime(run.startedAt)}</span>}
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

      {expandedTool === "standardScales" && (
        <div className="fixed inset-0 z-40 bg-gray-50 overflow-auto">
          <div className="max-w-6xl mx-auto p-8 space-y-5">
            <button onClick={() => setExpandedTool(null)} className="flex items-center gap-2 text-sm text-gray-600 hover:text-emerald-700">
              <ArrowLeft className="w-4 h-4" /> Back to Data Correction
            </button>
            <RemovedSubformStandardScales baseUrl={baseUrl} authToken={authToken} cookie={cookie} onSendToKnd={sendToolPayloadToKnd} />
          </div>
        </div>
      )}

      {expandedTool === "kndLinks" && (
        <div className="fixed inset-0 z-40 bg-gray-50 overflow-auto">
          <div className="max-w-6xl mx-auto p-8 space-y-5">
            <button onClick={() => setExpandedTool(null)} className="flex items-center gap-2 text-sm text-gray-600 hover:text-emerald-700">
              <ArrowLeft className="w-4 h-4" /> Back to Data Correction
            </button>
            <RemovedSubformKndLinks baseUrl={baseUrl} authToken={authToken} cookie={cookie} onSendToKnd={sendToolPayloadToKnd} />
          </div>
        </div>
      )}

      {expandedTool === "bulkRemovedSubform" && (
        <div className="fixed inset-0 z-40 bg-gray-50 overflow-auto">
          <div className="max-w-7xl mx-auto p-8 space-y-5">
            <button onClick={() => setExpandedTool(null)} className="flex items-center gap-2 text-sm text-gray-600 hover:text-emerald-700">
              <ArrowLeft className="w-4 h-4" /> Back to Data Correction
            </button>
            <BulkRemovedSubformCorrection baseUrl={baseUrl} buildHeaders={buildHeaders} showProgressToast={showMetadataProgressToast} />
          </div>
        </div>
      )}

      {expandedTool === "dxDedupe" && (
        <div className="fixed inset-0 z-40 bg-gray-50 overflow-auto">
          <div className="max-w-7xl mx-auto p-8 space-y-5">
            <button onClick={() => setExpandedTool(null)} className="flex items-center gap-2 text-sm text-gray-600 hover:text-emerald-700">
              <ArrowLeft className="w-4 h-4" /> Back to Data Correction
            </button>
            <DxDedupeChartKnd baseUrl={baseUrl} buildHeaders={buildHeaders} showProgressToast={showMetadataProgressToast} />
          </div>
        </div>
      )}

      {expandedTool === "bulkScalesToLinks" && (
        <div className="fixed inset-0 z-40 bg-gray-50 overflow-auto">
          <div className="max-w-7xl mx-auto p-8 space-y-5">
            <button onClick={() => setExpandedTool(null)} className="flex items-center gap-2 text-sm text-gray-600 hover:text-emerald-700">
              <ArrowLeft className="w-4 h-4" /> Back to Data Correction
            </button>
            <BulkRemovedSubformCorrection baseUrl={baseUrl} buildHeaders={buildHeaders} showProgressToast={showMetadataProgressToast} initialMode="scalesToLinks" />
          </div>
        </div>
      )}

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
      {expandedCardId === "patientIdMeta" && (
        <div className="fixed inset-0 z-40 bg-gray-50 overflow-auto">
          <div className="max-w-5xl mx-auto p-8 space-y-5">
            <button onClick={() => setExpandedCardId(null)} className="flex items-center gap-2 text-sm text-gray-600 hover:text-emerald-700">
              <ArrowLeft className="w-4 h-4" /> Back to Data Correction
            </button>
            <PatientIdMetaUpdate baseUrl={baseUrl} authToken={authToken} cookie={cookie} showProgressToast={showMetadataProgressToast} />
          </div>
        </div>
      )}
      {expandedCardId === "ordDateChange" && (
        <div className="fixed inset-0 z-40 bg-gray-50 overflow-auto">
          <div className="max-w-4xl mx-auto p-8 space-y-5">
            <button onClick={() => setExpandedCardId(null)} className="flex items-center gap-2 text-sm text-gray-600 hover:text-emerald-700">
              <ArrowLeft className="w-4 h-4" /> Back to Data Correction
            </button>
            <UpdateKndMetadataEvent
              baseUrl={baseUrl}
              authToken={authToken}
              cookie={cookie}
              showProgressToast={showMetadataProgressToast}
              event="evt_ord_date_change"
              title="Order Date Change (KND event)"
              submitLabel="Fire order date change"
              defaultData={'{\n  "doc_date": "2026-11-17T11:33:00.000Z",\n  "bp_change_required": "false"\n}'}
            />
          </div>
        </div>
      )}
      {expandedCardId === "ordNameChange" && (
        <div className="fixed inset-0 z-40 bg-gray-50 overflow-auto">
          <div className="max-w-4xl mx-auto p-8 space-y-5">
            <button onClick={() => setExpandedCardId(null)} className="flex items-center gap-2 text-sm text-gray-600 hover:text-emerald-700">
              <ArrowLeft className="w-4 h-4" /> Back to Data Correction
            </button>
            <OrderNameChange baseUrl={baseUrl} authToken={authToken} cookie={cookie} showProgressToast={showMetadataProgressToast} />
          </div>
        </div>
      )}
      {expandedCardId && !["kndMetadataEvent", "patientIdMeta", "ordDateChange", "ordNameChange"].includes(expandedCardId) && (() => {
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
        const kndComponentOptions = isKnd
          ? [...new Set([
              ...kndComponentHistory,
              ...(run && !run.running && !run.component ? componentsInResults(run.results) : []),
            ])]
          : [];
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
                    title={getReturnState.current?.tool ? "Back to correction preview" : getReturnState.current && ["updateChart", "updateKnd"].includes(card.id) ? `Back to ${CARDS.find((c) => c.id === getReturnState.current.cardId)?.title}` : "Back to Data Correction"}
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
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    list="knd-component-options"
                                    value={kndComponent}
                                    onChange={(e) => setKndComponent(e.target.value)}
                                    placeholder="Pick or type, e.g. clhhmed_M1311_2_0"
                                    spellCheck={false}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs bg-white"
                                  />
                                  {kndComponent && (
                                    <button
                                      type="button"
                                      onClick={() => setKndComponent("")}
                                      className="p-1.5 text-gray-400 hover:text-gray-600"
                                      title="Clear component"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                                <datalist id="knd-component-options">
                                  {kndComponentOptions.map((c) => (
                                    <option key={c} value={c} />
                                  ))}
                                </datalist>
                                <p className="text-[11px] text-gray-500 mt-1">
                                  Output only {"{ keyspace_id, d }"} for this component. The list shows components you used before
                                  {kndComponentOptions.length > kndComponentHistory.length ? " and the ones found in the last run" : ""}.
                                </p>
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
                  {componentOut.found.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setComponentOutOpen((v) => !v)}
                      className="w-full flex items-center gap-2 px-5 py-2 text-xs text-gray-600 hover:bg-gray-50"
                    >
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${componentOutOpen ? "rotate-180" : ""}`} />
                      {componentOutOpen ? "Hide output" : "View output"}
                    </button>
                  )}
                  {componentOutOpen && componentOut.found.length > COMPONENT_PREVIEW_LIMIT && (
                    <p className="px-5 py-2 text-[11px] text-amber-700 bg-amber-50 border-b border-amber-100">
                      Showing first {COMPONENT_PREVIEW_LIMIT} of {componentOut.found.length} — use Copy or Download for the full output.
                    </p>
                  )}
                  {componentOutOpen && (
                    <pre className="bg-gray-900 text-gray-100 p-4 text-[11px] font-mono overflow-auto max-h-[480px] whitespace-pre-wrap break-all">
                      {JSON.stringify(componentOut.found.slice(0, COMPONENT_PREVIEW_LIMIT), null, 2)}
                    </pre>
                  )}
                </div>
              )}

              {/* GET KND — patient name / ID correction */}
              {isKnd && inputMode === "json" && (() => {
                const pn = run && patientNameOut?.run === run ? patientNameOut : null;
                const pnRunning = !!pnRun?.running;
                const elapsedMin = pnRun ? (((pnRun.finishedAt || Date.now()) - pnRun.startedAt) / 60000).toFixed(1) : 0;
                return (
                  <div className="bg-white rounded-xl border border-amber-200 shadow-sm overflow-hidden">
                    <div className="px-5 py-3 border-b border-amber-200 bg-amber-50">
                      <h3 className="text-sm font-semibold text-gray-800">Patient name / ID update</h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Input: <code>[{"{ keyspace_id, component, admit_id }"}]</code> (no <code>component</code> → the component above is used).
                        Sets the component's patient name / ID fields from the patient master list (matched on <code>admit_id</code>) in the
                        same format the component writes them, and adds {PATIENT_TS_BUMP_MS} ms to <code>ts</code>.
                        <strong> Run GET + UPDATE</strong> does one GET per keyspace ID and calls UPDATE KND only for components that changed.
                        Supports {Object.keys(PATIENT_FIELD_MAP).length} components.
                      </p>
                    </div>
                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-gray-600" htmlFor="patient-master-list">
                          Patient master list (JSON array of {"{ admit_id, profile: { d: { firstName, lastName, patientId } } }"})
                        </label>
                        <label className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-900 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" /> Upload file
                          <input type="file" accept=".json,application/json" className="hidden" onChange={handlePatientMasterFile} />
                        </label>
                      </div>
                      <textarea
                        id="patient-master-list"
                        value={patientMasterText}
                        onChange={(e) => { setPatientMasterText(e.target.value); setPatientNameOut(null); }}
                        rows={6}
                        spellCheck={false}
                        placeholder='[{ "admit_id": "12728", "profile": { "d": { "firstName": "Henry", "lastName": "Ronald", "patientId": "K101245-HH" } } }]'
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                      />
                      <div className="flex items-center gap-3 flex-wrap">
                        <label className="text-xs text-gray-600 flex items-center gap-2">
                          Parallel records
                          <input
                            type="number" min={1} max={10} value={pnConcurrency} disabled={pnRunning}
                            onChange={(e) => setPnConcurrency(e.target.value)}
                            className="w-16 px-2 py-1 border border-gray-300 rounded text-xs"
                          />
                        </label>
                        {!pnRunning ? (
                          <button
                            onClick={() => runPatientNameCorrection(bulk.entries, kndField.field, kndComponent.trim())}
                            disabled={running}
                            className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50"
                          >
                            Run GET + UPDATE ({kndResolved?.entries.length ?? 0} keyspace IDs)
                          </button>
                        ) : (
                          <button
                            onClick={() => { pnStopRef.current = true; }}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700"
                          >
                            Stop
                          </button>
                        )}
                        {componentOut && componentOut.found.length > 0 && PATIENT_FIELD_MAP[run.component] && !pnRunning && (
                          <button
                            onClick={() => buildPatientNameOutput(run, componentOut.found, bulk.entries, kndField.field)}
                            className="px-4 py-2 border border-amber-600 text-amber-700 rounded-lg text-sm font-medium hover:bg-amber-50"
                          >
                            Build update JSON from GET output
                          </button>
                        )}
                      </div>
                      {pnRun && (
                        <div className="space-y-2 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                          <div className="w-full h-2 bg-gray-200 rounded">
                            <div className="h-2 bg-amber-500 rounded" style={{ width: `${pnRun.total ? (pnRun.done / pnRun.total) * 100 : 0}%` }} />
                          </div>
                          <p className="text-xs text-gray-700">
                            {pnRun.running ? "Running" : pnRun.stopped ? "Stopped" : "Finished"} · {pnRun.done}/{pnRun.total} · {elapsedMin} min
                            {" · "}<span className="text-emerald-600 font-medium">{pnRun.counts.modified} modified</span>
                            {" · "}{pnRun.counts.no_change} no change
                            {" · "}<span className="text-amber-600">{pnRun.counts.skipped} skipped</span>
                            {" · "}<span className="text-red-500">{pnRun.counts.failed} failed</span>
                          </p>
                          <div className="flex items-center gap-3 flex-wrap">
                            {[["", "All results"], ["modified", "Modified"], ["no_change", "No change"], ["skipped", "Skipped"], ["failed", "Failed"], ["leftovers", "Old name/ID still present"]].map(([f, label]) => (
                              <button
                                key={label}
                                onClick={() => downloadPatientRunResults(f)}
                                className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-900"
                              >
                                <Download className="w-3.5 h-3.5" /> {label}
                              </button>
                            ))}
                          </div>
                          <p className="text-[11px] text-gray-500">
                            Downloads work during the run too. Re-running is safe: already-corrected records come back as "no change" and are not updated again.
                            Keep this tab open until it finishes — results are kept in the page only.
                          </p>
                        </div>
                      )}
                      {pn?.error && <p className="text-xs text-red-600">{pn.error}</p>}
                      {pn && !pn.error && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-3 flex-wrap">
                            <p className="text-xs text-gray-600">
                              <span className="text-emerald-600 font-medium">{pn.updates.length} to update</span>
                              {" · "}{pn.unchanged.length} already correct
                              {pn.skipped.length > 0 && <span className="text-red-500"> · {pn.skipped.length} skipped</span>}
                              {" · "}{pn.masterCount} patients in master list
                              {pn.duplicates.length > 0 && <span className="text-amber-600"> · duplicate admit_id in master list (last one used): {pn.duplicates.join(", ")}</span>}
                            </p>
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => copyValue(pn.updates, "patient-name-updates")}
                                className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-900"
                              >
                                {copiedResultKey === "patient-name-updates" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                {copiedResultKey === "patient-name-updates" ? "Copied" : "Copy"}
                              </button>
                              <button
                                onClick={() => downloadJson(pn.updates, `${run.component}_patient_name_update.json`)}
                                className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-900"
                              >
                                <Download className="w-3.5 h-3.5" /> Download update JSON
                              </button>
                              {pn.skipped.length > 0 && (
                                <button
                                  onClick={() => downloadJson(pn.skipped, `${run.component}_patient_name_skipped.json`)}
                                  className="flex items-center gap-1 text-xs text-red-600 hover:text-red-800"
                                >
                                  <Download className="w-3.5 h-3.5" /> Download skipped
                                </button>
                              )}
                            </div>
                          </div>
                          {pn.updates.length > COMPONENT_PREVIEW_LIMIT && (
                            <p className="text-[11px] text-amber-700">
                              Showing first {COMPONENT_PREVIEW_LIMIT} of {pn.updates.length} — use Copy or Download for the full output.
                            </p>
                          )}
                          <pre className="bg-gray-900 text-gray-100 p-4 text-[11px] font-mono overflow-auto max-h-[480px] whitespace-pre-wrap break-all rounded-lg">
                            {JSON.stringify(pn.updates.slice(0, COMPONENT_PREVIEW_LIMIT), null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Results */}
              {run && run.results.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 bg-gray-50">
                    <div className="flex items-center gap-3">
                      <h3 className="text-sm font-semibold text-gray-800">Results</h3>
                      <span className="text-xs text-gray-500">
                        {run.startedAt && <span title="When this run started / finished">{run.running ? `Started ${fmtRunTime(run.startedAt)}` : `Ran ${fmtRunTime(run.startedAt)} → ${fmtRunTime(run.finishedAt).split(", ").pop()} (${Math.round(((run.finishedAt || run.startedAt) - run.startedAt) / 1000)} s)`} · </span>}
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
                        {isGet && (
                          <button
                            onClick={() => downloadJson(
                              run.results.map((r) => (r.ok
                                ? { id: r.id, ranAt: r.ranAt, response: r.sections ?? r.response }
                                : { id: r.id, ranAt: r.ranAt, status: r.status, error: r.error || `${r.status} ${r.statusText || ""}` })),
                              `${card.id}_output.json`
                            )}
                            className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-900"
                          >
                            <Download className="w-3.5 h-3.5" /> Download all
                          </button>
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
                    // Collapsed by default: stringifying every full KND at once froze the page
                    const expanded = !!expandedResponses[key];
                    return (
                      <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className={`flex items-center justify-between gap-3 px-4 py-2.5 bg-gray-50 ${expanded ? "border-b border-gray-200" : ""}`}>
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => setExpandedResponses((prev) => ({ ...prev, [key]: !prev[key] }))}
                              className="flex-shrink-0 p-0.5 text-gray-500 hover:text-gray-800"
                              title={expanded ? "Collapse" : "Expand"}
                            >
                              <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? "" : "-rotate-90"}`} />
                            </button>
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
                        {expanded && (
                          <>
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
                          </>
                        )}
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
