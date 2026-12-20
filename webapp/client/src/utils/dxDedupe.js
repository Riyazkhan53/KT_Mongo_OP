// Diagnosis dedupe for Chart + KND.
// Per row { admit_id, careperiod_id, keyspace_id }:
//   1. GET Chart diagnosis for the care period, mark duplicate diagnoses isDeleted (ts + bump).
//   2. GET KND, set clskldcmn_DiagnosisRecord_1_0 diagnosis to the deduped chart list, KND ts + bump.
// Everything here is pure (no requests) so the plan can be previewed and tested.
import { markDuplicatesDeleted } from "./dedupRecords.js";

export const DX_COMPONENT = "clskldcmn_DiagnosisRecord_1_0";
export const DX_TS_BUMP = 1500;
export const DX_MATCH_FIELDS = "code,description";

const ALIASES = {
  admitId: ["admit_id", "admitId", "admitid", "AdmitId"],
  carePeriodId: ["careperiod_id", "carePeriodId", "care_period_id", "careperiodId", "careperiod", "episodeId", "episode_id", "EpisodeId"],
  keyspaceId: ["keyspace_id", "keyspaceId", "keySpaceId", "keyspace", "ks_id"],
};

const pick = (obj, keys) => {
  for (const k of keys) {
    const v = obj?.[k];
    if (v !== undefined && v !== null && String(v).trim()) return String(v).trim();
  }
  return "";
};

// Input JSON → [{ admitId, carePeriodId, keyspaceId, index }] + errors
export function parseDxInput(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return { rows: [], error: `Invalid JSON: ${err.message}` };
  }
  if (!Array.isArray(data)) data = [data];
  const rows = [];
  const problems = [];
  data.forEach((item, index) => {
    const row = {
      index,
      admitId: pick(item, ALIASES.admitId),
      carePeriodId: pick(item, ALIASES.carePeriodId),
      keyspaceId: pick(item, ALIASES.keyspaceId),
    };
    const hasChart = Boolean(row.admitId || row.carePeriodId);
    if (hasChart && !(row.admitId && row.carePeriodId)) problems.push(`Row ${index + 1}: chart needs both admit_id and careperiod_id`);
    else if (!hasChart && !row.keyspaceId) problems.push(`Row ${index + 1}: give admit_id + careperiod_id, a keyspace_id, or all three`);
    // both: chart + KND (KND copies the chart list) · chart: chart only · knd: dedupe the KND list itself
    row.mode = hasChart && row.keyspaceId ? "both" : hasChart ? "chart" : "knd";
    rows.push(row);
  });
  return { rows, error: problems.length ? problems.slice(0, 5).join("; ") + (problems.length > 5 ? ` (+${problems.length - 5} more)` : "") : "" };
}

export function tsMs(ts) {
  let n = 0;
  if (typeof ts === "number") n = Number.isFinite(ts) ? Math.trunc(ts) : 0;
  else if (typeof ts === "string" && /^\s*\d+\s*$/.test(ts)) n = parseInt(ts, 10);
  if (!(n > 0)) return 0;
  return n < 100000000000 ? n * 1000 : n;
}

const isDx = (x) => x && typeof x === "object" && !Array.isArray(x) && ("code" in x || "discp" in x);

// Finds the diagnosis list in a GET Chart response: a "diagnosis" array first, else the
// first array of diagnosis-like objects. Returns { list, path } or null.
export function findChartDiagnosis(body) {
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return null;
    }
  }
  if (Array.isArray(body) && (body.length === 0 || body.some(isDx))) return { list: body, path: "$" };
  const queue = [[body, "$"]];
  let fallback = null;
  while (queue.length) {
    const [node, path] = queue.shift();
    if (!node || typeof node !== "object") continue;
    for (const [k, v] of Object.entries(node)) {
      const p = Array.isArray(node) ? `${path}[${k}]` : `${path}.${k}`;
      if (Array.isArray(v)) {
        if (k === "diagnosis" && (v.length === 0 || v.some(isDx))) return { list: v, path: p };
        if (!fallback && v.some(isDx)) fallback = { list: v, path: p };
      }
      if (v && typeof v === "object") queue.push([v, p]);
    }
  }
  return fallback;
}

// The DiagnosisRecord section of a GET KND response → { k, d } or null
export function findKndDiagnosisSection(body, component = DX_COMPONENT) {
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return null;
    }
  }
  const sections = body?.result?.dataSections || body?.dataSections || [];
  if (!Array.isArray(sections)) return null;
  const s = sections.find((x) =>
    String(x?.k || "").split(".").includes(component) || String(x?.d?.CollectionKey || "").split(".").includes(component));
  return s ? { k: s.k || s.d?.CollectionKey, d: s.d } : null;
}

const stringify4 = (obj) => JSON.stringify(obj, null, 4).replace(/\n/g, "\r\n");
const brief = (x) => ({ id: x.id, code: x.code, status: x.status, isDeleted: x.isDeleted === true, ts: x.ts });

// Marks duplicates in one diagnosis list (newest/oldest kept, others isDeleted + ts bump).
function dedupeList(list, { matchFields, keep, bump }) {
  const { data: after, report } = markDuplicatesDeleted(list, { matchFields, keep, tsBump: bump });
  const top = report.arrays.find((a) => a.path === "$");
  const groups = (top?.groups || []).map((g) => ({ key: g.key, keptId: g.keptId, deletedIds: g.deletedIds }));
  const changedIds = new Set(groups.flatMap((g) => g.deletedIds));
  return { after, groups, changedItems: after.filter((x) => changedIds.has(x.id)) };
}

// Builds the full plan for one row from the GET responses.
// mode "both": dedupe chart, KND diagnosis = deduped chart list. "chart": chart only. "knd": dedupe the KND list itself.
export function planDxFix({ row, chartBody, kndBody, matchFields = DX_MATCH_FIELDS, keep = "newest", bump = DX_TS_BUMP, component = DX_COMPONENT }) {
  const mode = row.mode || (row.admitId && row.carePeriodId ? (row.keyspaceId ? "both" : "chart") : "knd");
  const plan = { ...row, mode, status: "error", message: "", chart: null, knd: null, chartUpdateBody: null, kndUpdateBody: null };
  const opts = { matchFields, keep, bump };
  const parts = [];

  let chartAfter = null;
  if (mode !== "knd") {
    const found = findChartDiagnosis(chartBody);
    if (!found) return { ...plan, message: "No diagnosis list in the GET Chart response." };
    const chartBefore = found.list;
    const r = dedupeList(chartBefore, opts);
    chartAfter = r.after;
    plan.chart = {
      path: found.path,
      count: chartBefore.length,
      alreadyDeleted: chartBefore.filter((x) => x?.isDeleted === true).length,
      duplicateGroups: r.groups,
      markedDeleted: r.changedItems.length,
      after: chartAfter.map(brief),
    };
    if (r.changedItems.length) {
      plan.chartUpdateBody = r.changedItems.map((item) => ({
        collectionKey: String(item.id),
        jsonData: stringify4(item),
        subDocPathParams: { EpisodeId: row.carePeriodId },
      }));
      parts.push(`chart: ${r.changedItems.length} marked deleted`);
    }
  }

  if (mode !== "chart") {
    const section = findKndDiagnosisSection(kndBody, component);
    if (!section) return { ...plan, message: `No ${component} section in the GET KND response.` };
    const d = section.d || {};
    const kndBefore = Array.isArray(d.diagnosis) ? d.diagnosis : [];
    let kndAfter;
    let groups = [];
    if (mode === "both") kndAfter = chartAfter;
    else {
      const r = dedupeList(kndBefore, opts);
      kndAfter = r.after;
      groups = r.groups;
    }
    const beforeIds = new Set(kndBefore.map((x) => x?.id));
    const afterIds = new Set(kndAfter.map((x) => x?.id));
    const beforeById = new Map(kndBefore.map((x) => [x?.id, x]));
    const oldTs = tsMs(d.ts);
    plan.knd = {
      collectionKey: section.k,
      countBefore: kndBefore.length,
      countAfter: kndAfter.length,
      duplicateGroups: groups,
      removedIds: [...beforeIds].filter((id) => !afterIds.has(id)),
      addedIds: [...afterIds].filter((id) => !beforeIds.has(id)),
      changedIds: kndAfter.filter((x) => beforeIds.has(x.id) && JSON.stringify(beforeById.get(x.id)) !== JSON.stringify(x)).map((x) => x.id),
      oldTs: d.ts ?? null,
      newTs: null,
    };
    if (JSON.stringify(kndBefore) !== JSON.stringify(kndAfter)) {
      if (!oldTs) return { ...plan, message: `KND ts missing or unreadable (${JSON.stringify(d.ts)}).` };
      const nextTs = oldTs + bump;
      const newD = { ...d, diagnosis: JSON.parse(JSON.stringify(kndAfter)), ts: typeof d.ts === "number" ? nextTs : String(nextTs) };
      plan.knd.newTs = newD.ts;
      plan.kndUpdateBody = [{ collectionKey: String(d.CollectionKey || section.k), jsonData: stringify4(newD) }];
      parts.push(mode === "both" ? `KND: set to chart list (${kndBefore.length} → ${kndAfter.length})` : `KND: ${plan.knd.changedIds.length} marked deleted`);
    }
  }

  if (!plan.chartUpdateBody && !plan.kndUpdateBody) {
    const msg = { both: "Chart has no duplicates and KND already matches the chart.", chart: "Chart has no duplicates.", knd: "KND has no duplicates." }[mode];
    return { ...plan, status: "no_change", message: msg };
  }
  return { ...plan, status: "ready", message: parts.join(" · ") };
}
