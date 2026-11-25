// Find duplicate records inside arrays anywhere in a JSON payload and mark the
// non-kept copies as deleted (isDeleted: true, ts bumped) — used before copying
// chart sections like diagnosis, medications, allergies, careplans.

export const DEFAULT_MATCH_FIELDS = "code,description | allergyClassId,description";
export const DEFAULT_TS_BUMP = 1500;

// "code,description | name" -> [["code","description"],["name"]]
// Multiple field-sets can be supplied; the first set that produces duplicate
// groups in an array is the one applied to that array.
export function parseMatchFieldSets(text) {
  if (Array.isArray(text)) {
    if (text.every((t) => Array.isArray(t))) {
      return text.map((g) => g.map(String).filter(Boolean)).filter((g) => g.length);
    }
    const flat = text.map(String).filter(Boolean);
    return flat.length ? [flat] : [];
  }
  return String(text || "")
    .split("|")
    .map((part) => part.split(",").map((s) => s.trim()).filter(Boolean))
    .filter((g) => g.length);
}

function recordTs(rec) {
  const n = Number(rec && rec.ts);
  return Number.isFinite(n) ? n : 0;
}

// All match fields must be present and non-empty for a record to be grouped.
function keyOf(rec, fields) {
  const parts = [];
  for (const f of fields) {
    const v = rec[f];
    if (v === undefined || v === null || String(v).trim() === "") return null;
    parts.push(String(v).trim().toLowerCase());
  }
  return parts.join(" | ");
}

function groupIndexes(arr, fields) {
  const groups = new Map();
  arr.forEach((rec, i) => {
    if (!rec || typeof rec !== "object" || Array.isArray(rec)) return;
    if (rec.isDeleted === true) return;
    const k = keyOf(rec, fields);
    if (k === null) return;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(i);
  });
  return groups;
}

function isBetter(arr, candidateIdx, bestIdx, keep) {
  const tc = recordTs(arr[candidateIdx]);
  const tb = recordTs(arr[bestIdx]);
  if (tc !== tb) return keep === "oldest" ? tc < tb : tc > tb;
  return keep === "oldest" ? candidateIdx < bestIdx : candidateIdx > bestIdx;
}

function dedupArray(arr, fieldSets, keep, tsBump) {
  let usedFields = null;
  let dupGroups = null;
  for (const fields of fieldSets) {
    const groups = [...groupIndexes(arr, fields).entries()].filter(([, idxs]) => idxs.length > 1);
    if (groups.length) {
      usedFields = fields;
      dupGroups = groups;
      break;
    }
  }
  if (!usedFields) return { marked: 0, usedFields: null, groups: [] };

  const groupsReport = [];
  let marked = 0;
  for (const [key, idxs] of dupGroups) {
    const keptIdx = idxs.reduce(
      (best, i) => (isBetter(arr, i, best, keep) ? i : best),
      idxs[0]
    );
    const deletedIds = [];
    for (const i of idxs) {
      if (i === keptIdx) continue;
      const rec = arr[i];
      rec.isDeleted = true;
      const t = Number(rec.ts);
      rec.ts = String(Number.isFinite(t) ? t + tsBump : Date.now());
      deletedIds.push(rec.id ?? `idx:${i}`);
      marked++;
    }
    groupsReport.push({
      key,
      keptIndex: keptIdx,
      keptId: arr[keptIdx].id ?? `idx:${keptIdx}`,
      deletedIndexes: idxs.filter((i) => i !== keptIdx),
      deletedIds,
    });
  }
  return { marked, usedFields, groups: groupsReport };
}

// Deep-walks `data`, dedups every array of record-like objects it finds, and
// returns { data, report }. The input is cloned — never mutated.
// report: { marked, arrays: [{ path, recordCount, matchFields, marked, groups }] }
export function markDuplicatesDeleted(data, options = {}) {
  const fieldSets = parseMatchFieldSets(
    options.matchFields === undefined ? DEFAULT_MATCH_FIELDS : options.matchFields
  );
  const keep = options.keep === "oldest" ? "oldest" : "newest";
  const tsBump = Number.isFinite(Number(options.tsBump)) ? Number(options.tsBump) : DEFAULT_TS_BUMP;

  const clone = data === undefined ? null : JSON.parse(JSON.stringify(data));
  const report = { marked: 0, arrays: [], fieldSets, keep, tsBump };
  if (!fieldSets.length) return { data: clone, report };

  function walk(node, path) {
    if (Array.isArray(node)) {
      if (node.length >= 2 && node.some((el) => el && typeof el === "object" && !Array.isArray(el))) {
        const res = dedupArray(node, fieldSets, keep, tsBump);
        if (res.marked) {
          report.marked += res.marked;
          report.arrays.push({
            path,
            recordCount: node.length,
            matchFields: res.usedFields,
            marked: res.marked,
            groups: res.groups,
          });
        }
      }
      node.forEach((el, i) => walk(el, `${path}[${i}]`));
    } else if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        walk(v, path === "$" ? `$.${k}` : `${path}.${k}`);
      }
    }
  }

  walk(clone, "$");
  return { data: clone, report };
}

// Scan-only helper — same traversal, no mutation, returns the report of what
// would be marked (useful for a "find duplicates" preview).
export function findDuplicates(data, options = {}) {
  return markDuplicatesDeleted(data, options).report;
}
