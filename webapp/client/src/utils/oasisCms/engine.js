/*
 * Mock CMS (iQIES) OASIS validation engine.
 *
 * Works from the CMS "Detailed Data Specifications" (see scripts/build-oasis-cms-spec.cjs):
 *   - Format edits are applied per item from its type, length and Item Values table.
 *   - Consistency / skip-pattern edits are compiled from the CMS edit text by a small
 *     sentence parser; the irregular ones are hand-coded in CUSTOM below.
 *   - Edits that need the iQIES national database are reported as "not evaluated".
 *
 * A record is a plain object { ITEM_NAME: "value" }. Missing or empty items are read as "^".
 */

export const TIMEPOINTS = {
  "01": "Start of Care (SOC)",
  "03": "Resumption of Care (ROC)",
  "04": "Recertification",
  "05": "Other Follow-up",
  "06": "Transfer - Not Discharged",
  "07": "Transfer - Discharged",
  "08": "Death at Home",
  "09": "Discharge from Agency",
  XX: "Inactivation",
};

// Edits that cannot be checked without the iQIES national database or submission context.
export const NOT_EVALUATED = {
  "-3160": "Needs the iQIES provider table (HHA_AGENCY_ID lookup).",
  "-3162": "Needs the submitting user's iQIES authorization.",
  "-3170": "Needs the CCN stored in the national database.",
  "-3200": "Needs the previously accepted record's correction number.",
  "-4690": "Needs to know whether the agency has branches.",
  "-4700": "Needs to know whether the agency has branches.",
  "-7050": "Needs the previously accepted record (modify/inactivate locator).",
  "-9080": "Needs the patient's episode history.",
};

// Typos in the CMS edit text, corrected before parsing.
const TEXT_FIXES = {
  "-5421": [["M1311_NSTG_DEEP_TSUE_F=", "M1311_NSTG_DEEP_TSUE_F1="]],
  "-6170": [["through O0110C4C", "through O0110O4C"]],
};

const BLANK = "^";
const isNum = (v) => /^\d+$/.test(v);
const asNum = (v) => (isNum(v) ? Number(v) : NaN);

/** Compare a submitted value with a value token from the spec text ([0], [00], [UK], [^], [-]). */
export function valueMatches(value, token) {
  const t = String(token).trim();
  if (t === BLANK || t === "-") return value === t;
  if (isNum(value) && isNum(t)) return Number(value) === Number(t);
  return value.toUpperCase() === t.toUpperCase();
}
const inList = (value, list) => list.some((t) => valueMatches(value, t));
const parseList = (s) => s.split(",").map((x) => x.trim()).filter((x) => x !== "");

/* ------------------------------------------------------------------ */
/* Spec helpers                                                         */
/* ------------------------------------------------------------------ */

export function createContext(spec, record) {
  const items = spec.items;
  // Form order: by OASIS item code (M1307 < M1311), then by record position.
  const ordered = Object.keys(items)
    .filter((n) => items[n].group === "Asmt" || items[n].group === "Control")
    .sort((a, b) => {
      const ca = itemCode(a);
      const cb = itemCode(b);
      return ca === cb ? items[a].pos - items[b].pos : ca < cb ? -1 : 1;
    });
  const isc = record.ITM_SBST_CD && record.ITM_SBST_CD !== BLANK ? String(record.ITM_SBST_CD).trim() : deriveIsc(record);

  const ctx = {
    spec,
    record,
    isc,
    get(name) {
      const raw = record[name];
      if (raw === undefined || raw === null) return BLANK;
      const v = String(raw).trim();
      return v === "" ? BLANK : v;
    },
    submitted: (name) => Object.prototype.hasOwnProperty.call(record, name),
    exists: (name) => Boolean(items[name]),
    isActive(name) {
      const it = items[name];
      return Boolean(it && it.active.includes(isc));
    },
    range(from, to) {
      const a = items[from];
      const b = items[to];
      if (!a || !b) throw new Error(`Unknown item in range ${from} through ${to}`);
      const i = ordered.indexOf(from);
      const j = ordered.indexOf(to);
      let list = ordered.slice(Math.min(i, j), Math.max(i, j) + 1);
      // Within one item code, keep to the same column/family: O0110A2A..O0110A10A must not
      // pick up O0110A2C, and K0520A1..K0520D1 must not pick up K0520A4.
      if (itemCode(from) === itemCode(to)) {
        let p = 0;
        while (p < from.length && from[p] === to[p]) p++;
        let s = 0;
        while (s < from.length - p && s < to.length - p && from[from.length - 1 - s] === to[to.length - 1 - s]) s++;
        const prefix = from.slice(0, p);
        const suffix = s ? from.slice(from.length - s) : "";
        list = list.filter((n) => n.startsWith(prefix) && n.endsWith(suffix));
      }
      return list;
    },
  };
  return ctx;
}

export function deriveIsc(record) {
  const trans = String(record.TRANS_TYPE_CD ?? "").trim();
  const reason = String(record.M0100_ASSMT_REASON ?? "").trim();
  if (trans === "3") return "XX";
  return TIMEPOINTS[reason] ? reason : "";
}

/* ------------------------------------------------------------------ */
/* Sentence parser for consistency / skip-pattern edit text             */
/* ------------------------------------------------------------------ */

function normalize(text) {
  return text
    .replace(/\s+/g, " ")
    .replace(/\((?:inactivate existing record|new record|contains a valid date)\)/gi, "")
    .replace(/\(i\.e\.,[^)]*\)/gi, "")
    .replace(/\bis NOT equal to\b/gi, "!=")
    .replace(/\bis not equal to\b/gi, "!=")
    .replace(/\bare all equal to\b/gi, "are all =")
    .replace(/\bis equal to\b/gi, "=")
    .replace(/\bmust not be equal to\b/gi, "must not equal")
    .replace(/\bshould\b/gi, "must")
    .replace(/\bmust be equal to\b/gi, "must equal")
    .replace(/\bcannot be equal to\b|\bcannot equal\b|\bcan not equal\b/gi, "must not equal")
    .replace(/\bcan be equal to\b/gi, "must equal")
    .replace(/\bmust be greater than\b|\bmust be >/gi, "must >")
    .replace(/\bis greater than\b/gi, ">")
    .replace(/\bmust be \[/gi, "must equal [")
    .replace(/\s*=\s*/g, "=")
    .replace(/\s*!=\s*/g, " != ")
    .replace(/\s*>\s*/g, " > ")
    .replace(/\ball active item from\b/gi, "all active items from")
    .replace(/ to (?=[A-Z][A-Z0-9_]+\b)/g, " through ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.$/, "");
}

function findItems(ctx, s) {
  const out = [];
  for (const m of s.matchAll(/\b[A-Z][A-Z0-9_]{2,}\b/g)) if (ctx.exists(m[0])) out.push(m[0]);
  return out;
}

function parseCondAtom(ctx, s, groups) {
  s = s.trim().replace(/^if\s+/i, "").replace(/^the\s+/i, "");
  let m;
  if ((m = s.match(/^__GROUP(\d+)__$/))) return groups[Number(m[1])];
  if ((m = s.match(/^any item from (\S+) through (\S+?)\s*=\s*\[([^\]]*)\]$/i))) {
    return { kind: "any", items: ctx.range(m[1], m[2]), vals: parseList(m[3]) };
  }
  if ((m = s.match(/^(.*?) are all\s*=\s*\[([^\]]*)\]$/i))) {
    const items = findItems(ctx, m[1]);
    if (!items.length) return null;
    return { kind: "all", items, vals: parseList(m[2]) };
  }
  if ((m = s.match(/^([A-Z][A-Z0-9_]+)\s*(=|!=)\s*\[([^\]]*)\]$/))) {
    if (!ctx.exists(m[1])) return null;
    return { kind: m[2] === "=" ? "eq" : "neq", item: m[1], vals: parseList(m[3]) };
  }
  if ((m = s.match(/^([A-Z][A-Z0-9_]+) > \[?(\d+)\]?$/))) {
    if (!ctx.exists(m[1])) return null;
    return { kind: "gt", item: m[1], n: Number(m[2]) };
  }
  return null;
}

function parseCondition(ctx, s) {
  if (s.includes("(")) return null;
  // "X, Y and Z are all = [..]" is one atom: lift it out before splitting on and/or.
  const groups = [];
  s = s.replace(/((?:[A-Z][A-Z0-9_]+(?:,\s*|,?\s+and\s+))+[A-Z][A-Z0-9_]+) are all\s*=\s*\[([^\]]*)\]/g, (whole, list, v) => {
    const items = findItems(ctx, list);
    groups.push(items.length ? { kind: "all", items, vals: parseList(v) } : null);
    return `__GROUP${groups.length - 1}__`;
  });
  const atoms = [];
  let joiner = null;
  const parts = s.split(/,?\s+\b(and|or)\b\s+(?:if\s+)?/i);
  // parts = [atom, joiner, atom, joiner, atom...]
  for (let i = 0; i < parts.length; i += 2) {
    const atom = parseCondAtom(ctx, parts[i], groups);
    if (!atom) return null;
    atoms.push(atom);
    if (i + 1 < parts.length) {
      const j = parts[i + 1].toLowerCase();
      if (joiner && joiner !== j) return null;
      joiner = j;
    }
  }
  return { join: joiner || "and", atoms };
}

function parseTargets(ctx, s, prev) {
  s = s.trim().replace(/^the\s+other item$/i, "__OTHER__");
  if (/^(it|these items)$/i.test(s)) return prev ? prev.slice() : null;
  let m;
  if ((m = s.match(/(\S+) through (\S+)$/))) {
    if (ctx.exists(m[1]) && ctx.exists(m[2])) return ctx.range(m[1], m[2]);
  }
  const found = findItems(ctx, s);
  return found.length ? found : null;
}

function parseConsequence(ctx, s, prev) {
  s = s.trim().replace(/^then\s+/i, "");
  let m;
  // "if X is active[,] it must ..."
  if ((m = s.match(/^if ([A-Z][A-Z0-9_]+) is active,? (it .*)$/))) {
    return parseConsequence(ctx, m[2], [m[1]]);
  }
  const listTail = s.match(/:\s*([^:]+)$/);
  const tailItems = listTail ? findItems(ctx, listTail[1]) : null;
  const body = listTail ? s.slice(0, listTail.index) : s;

  // Split "A must ... and B must ..." into parts, but keep "X, Y, and Z must ..." together.
  const pieces = body.split(/,?\s+and\s+(?=(?:it must|all |at least |the remaining|all remaining|the rest|the other item|[A-Z][A-Z0-9_]+ must))/);
  const parts = [];
  for (const p of pieces) {
    if (parts.length && !/\bmust\b/.test(parts[parts.length - 1])) parts[parts.length - 1] += ` and ${p}`;
    else parts.push(p);
  }
  const checks = [];
  let last = prev;
  for (let raw of parts) {
    raw = raw.trim();
    let q = "all";
    let targetText;
    let rest;
    if ((m = raw.match(/^none of (.*?) must (equal .*)$/i))) {
      q = "none";
      targetText = m[1];
      rest = m[2];
    } else if ((m = raw.match(/^at least one (?:active item |item |of )?(.*?)\s*must (.*)$/i))) {
      q = "atLeast";
      targetText = m[1].replace(/^(?:the following (?:active )?items|the active items from|active items from|items from|from)\s*/i, "");
      rest = m[2];
    } else if ((m = raw.match(/^(?:all |the )?(?:remaining|rest of the) (?:active )?items must equal \[([^\]]*)\]$/i)) || (m = raw.match(/^the other item must equal \[([^\]]*)\]$/i))) {
      const prevAtLeast = [...checks].reverse().find((c) => c.q === "atLeast");
      if (!prevAtLeast) return null;
      prevAtLeast.remaining = parseList(m[1]);
      continue;
    } else if ((m = raw.match(/^(.*?)\s*must (.*)$/i))) {
      targetText = m[1].replace(/^(?:all (?:active )?items from|all items from|the following (?:active )?items)\s*/i, "");
      rest = m[2];
    } else return null;

    let targets = targetText.trim() === "" && tailItems ? tailItems : parseTargets(ctx, targetText, last);
    if (!targets && tailItems) targets = tailItems;
    if (!targets) return null;

    let op;
    let vals;
    if ((m = rest.match(/^(not )?equal \[([^\]]*)\]$/i))) {
      op = m[1] ? "notIn" : "in";
      vals = parseList(m[2]);
    } else if ((m = rest.match(/^> \[?(\d+)\]?$/))) {
      op = "gt";
      vals = [m[1]];
    } else return null;
    checks.push({ q, targets, op, vals });
    last = targets;
  }
  return checks.length ? checks : null;
}

/** Split an edit's text into clause strings: "(a) ...", "a) ...", or the whole sentence. */
function clauses(text) {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const out = [];
  for (const l of lines) {
    for (const part of l.split(/\s+(?=\(?[a-f]\)\s)/)) {
      const m = part.match(/^\(?([a-f])\)\s+(.*)$/);
      out.push(m ? { label: m[1], text: m[2] } : { label: "", text: part });
    }
  }
  return out.filter((c) => /\bmust\b|\bshould\b|\bcannot\b|\bcan be\b/i.test(c.text));
}

export function compileClause(ctx, text) {
  const t = normalize(text);
  let m;
  if ((m = t.match(/^If (.*?),? then (.*)$/))) {
    const cond = parseCondition(ctx, m[1]);
    if (!cond) return null;
    const checks = parseConsequence(ctx, m[2], null);
    if (!checks) return null;
    return { cond, checks };
  }
  const checks = parseConsequence(ctx, t, null);
  return checks ? { cond: null, checks } : null;
}

/* ------------------------------------------------------------------ */
/* Evaluation                                                           */
/* ------------------------------------------------------------------ */

function evalAtom(ctx, a) {
  if (a.kind === "eq" || a.kind === "neq" || a.kind === "gt") {
    if (!ctx.isActive(a.item)) return null; // inactive item: clause does not apply
    const v = ctx.get(a.item);
    if (a.kind === "eq") return inList(v, a.vals);
    if (a.kind === "neq") return !inList(v, a.vals);
    return isNum(v) && Number(v) > a.n;
  }
  const active = a.items.filter((n) => ctx.isActive(n));
  if (!active.length) return null;
  if (a.kind === "any") return active.some((n) => inList(ctx.get(n), a.vals));
  return active.every((n) => inList(ctx.get(n), a.vals));
}

function evalCondition(ctx, cond) {
  if (!cond) return true;
  const results = cond.atoms.map((a) => evalAtom(ctx, a));
  if (cond.join === "or") return results.some((r) => r === true);
  return results.every((r) => r === true);
}

const passes = (v, op, vals) =>
  op === "in" ? inList(v, vals) : op === "notIn" ? !inList(v, vals) : isNum(v) && Number(v) > Number(vals[0]);

const describe = (op, vals) =>
  op === "in" ? `[${vals.join(",")}]` : op === "notIn" ? `not [${vals.join(",")}]` : `> ${vals[0]}`;

/** Returns a list of failure details (empty when the clause passes or does not apply). */
function evalChecks(ctx, checks) {
  const failures = [];
  for (const c of checks) {
    const targets = c.targets.filter((n) => ctx.isActive(n));
    if (!targets.length) continue;
    const values = targets.map((n) => [n, ctx.get(n)]);
    if (c.q === "all") {
      for (const [n, v] of values) {
        if (!passes(v, c.op, c.vals)) failures.push({ item: n, value: v, expected: describe(c.op, c.vals) });
      }
    } else if (c.q === "none") {
      for (const [n, v] of values) {
        if (inList(v, c.vals)) failures.push({ item: n, value: v, expected: `not [${c.vals.join(",")}]` });
      }
    } else {
      const hit = values.some(([, v]) => passes(v, c.op, c.vals));
      if (!hit) {
        failures.push({
          items: values,
          expected: `at least one ${describe(c.op, c.vals)}`,
        });
      }
      if (c.remaining) {
        const allowed = [...new Set([...c.vals, ...c.remaining])];
        for (const [n, v] of values) {
          if (!inList(v, allowed)) failures.push({ item: n, value: v, expected: `[${allowed.join(",")}]` });
        }
      }
    }
  }
  return failures;
}

/* ------------------------------------------------------------------ */
/* Date helpers                                                         */
/* ------------------------------------------------------------------ */

export function isValidDate(v) {
  if (!/^\d{8}$/.test(v)) return false;
  const y = +v.slice(0, 4);
  const mo = +v.slice(4, 6);
  const d = +v.slice(6, 8);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d && y >= 1800;
}
const toDate = (v) => new Date(Date.UTC(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8)));
const dayDiff = (a, b) => Math.round((toDate(a) - toDate(b)) / 86400000);
const todayYmd = () => new Date().toISOString().slice(0, 10).replace(/-/g, "");

/* ------------------------------------------------------------------ */
/* Hand-coded edits                                                     */
/* ------------------------------------------------------------------ */

const ICD_PAIRS = [
  ["M1021_PRIMARY_DIAG_ICD", "M1021_PRIMARY_DIAG_SEVERITY"],
  ...[1, 2, 3, 4, 5].map((n) => [`M1023_OTH_DIAG${n}_ICD`, `M1023_OTH_DIAG${n}_SEVERITY`]),
];
const BIMS = ["C0200", "C0300A", "C0300B", "C0300C", "C0400A", "C0400B", "C0400C"];
const PHQ2 = ["A", "B", "C", "D", "E", "F", "G", "H", "I"].map((l) => `D0150${l}2`);
const reasonIs = (ctx, list) => list.includes(ctx.get("M0100_ASSMT_REASON"));
const fail = (label, message, items) => ({ label, message, items });
const vals = (ctx, names) => names.map((n) => [n, ctx.get(n)]);

function dateOrder(ctx, list) {
  const present = list.filter((n) => ctx.isActive(n) && ctx.get(n) !== BLANK && /^\d{4,8}$/.test(ctx.get(n)));
  const out = [];
  for (let i = 0; i < present.length; i++) {
    for (let j = i + 1; j < present.length; j++) {
      const a = ctx.get(present[i]);
      const b = ctx.get(present[j]);
      const len = Math.min(a.length, b.length);
      if (a.slice(0, len) > b.slice(0, len)) {
        out.push(fail("", `${present[i]} (${a}) must not be later than ${present[j]} (${b}).`, [[present[i], a], [present[j], b]]));
      }
    }
  }
  return out;
}

function dateGap(ctx, reason, later, earlier, maxDays) {
  if (!reasonIs(ctx, reason)) return [];
  if (![later, earlier].every((n) => ctx.isActive(n) && isValidDate(ctx.get(n)))) return [];
  const diff = dayDiff(ctx.get(later), ctx.get(earlier));
  if (diff >= 0 && diff <= maxDays) return [];
  return [
    fail("", `${later} minus ${earlier} is ${diff} days; expected 0 to ${maxDays}.`, vals(ctx, [later, earlier])),
  ];
}

function socrocCompare(ctx, one, two) {
  // "If X1 > 0 and X2 is active, then X2 must be <= X1 or equal to dash"
  if (!ctx.isActive(two) || !isNum(ctx.get(one)) || Number(ctx.get(one)) <= 0) return [];
  const v2 = ctx.get(two);
  if (v2 === "-" || (isNum(v2) && Number(v2) <= Number(ctx.get(one)))) return [];
  return [fail("", `${two} must be less than or equal to ${one}, or [-].`, vals(ctx, [one, two]))];
}

export const CUSTOM = {
  "-3240": (ctx) => {
    const expected = deriveIsc(ctx.record);
    const sub = ctx.get("ITM_SBST_CD");
    return expected && sub !== expected
      ? [fail("", `ITM_SBST_CD should be ${expected} for this TRANS_TYPE_CD / M0100_ASSMT_REASON.`, vals(ctx, ["ITM_SBST_CD", "TRANS_TYPE_CD", "M0100_ASSMT_REASON"]))]
      : [];
  },
  "-3261": (ctx) =>
    ctx.get("M0032_ROC_DT") === BLANK
      ? dateOrder(ctx, ["M0066_PAT_BIRTH_DT", "M1005_INP_DISCHARGE_DT", "M0102_PHYSN_ORDRD_SOCROC_DT", "M0030_START_CARE_DT", "M1307_OLDST_STG2_ONST_DT", "M0906_DC_TRAN_DTH_DT", "M0090_INFO_COMPLETED_DT"])
      : [],
  "-3271": (ctx) =>
    ctx.get("M0032_ROC_DT") !== BLANK
      ? dateOrder(ctx, ["M0066_PAT_BIRTH_DT", "M0030_START_CARE_DT", "M1005_INP_DISCHARGE_DT", "M0102_PHYSN_ORDRD_SOCROC_DT", "M0032_ROC_DT", "M1307_OLDST_STG2_ONST_DT", "M0906_DC_TRAN_DTH_DT", "M0090_INFO_COMPLETED_DT"])
      : [],
  "-3280": (ctx) => dateGap(ctx, ["01"], "M0030_START_CARE_DT", "M1005_INP_DISCHARGE_DT", 14),
  "-3290": (ctx) => dateGap(ctx, ["03"], "M0032_ROC_DT", "M1005_INP_DISCHARGE_DT", 14),
  "-3300": (ctx) => dateGap(ctx, ["01"], "M0090_INFO_COMPLETED_DT", "M0030_START_CARE_DT", 5),
  "-3310": (ctx) => dateGap(ctx, ["03"], "M0090_INFO_COMPLETED_DT", "M0032_ROC_DT", 2),
  "-3320": (ctx) => dateGap(ctx, ["09"], "M0090_INFO_COMPLETED_DT", "M0906_DC_TRAN_DTH_DT", 2),
  "-3330": (ctx) => {
    const done = ctx.get("M0090_INFO_COMPLETED_DT");
    if (ctx.get("TRANS_TYPE_CD") !== "1" || !isValidDate(done)) return [];
    const diff = dayDiff(todayYmd(), done);
    if (diff <= 30) return [];
    // The real submission date is unknown here, so this is a heads-up, not a CMS warning.
    return [
      {
        ...fail("", `If submitted today, that would be ${diff} days after M0090_INFO_COMPLETED_DT. CMS warns when it is more than 30 days.`, vals(ctx, ["M0090_INFO_COMPLETED_DT"])),
        severity: "Info",
      },
    ];
  },
  "-3390": (ctx) => {
    const b = ctx.get("M0066_PAT_BIRTH_DT");
    const done = ctx.get("M0090_INFO_COMPLETED_DT");
    if (!/^\d{4}(\d{2}(\d{2})?)?$/.test(b) || !isValidDate(done)) return [];
    const by = +b.slice(0, 4);
    const bm = b.length >= 6 ? +b.slice(4, 6) : 7;
    const bd = b.length === 8 ? +b.slice(6, 8) : b.length === 6 ? 15 : 2;
    let age = +done.slice(0, 4) - by;
    const dm = +done.slice(4, 6);
    const dd = +done.slice(6, 8);
    if (dm < bm || (dm === bm && dd < bd)) age -= 1;
    if (age > 140) return [fail("a", `Patient age ${age} is more than 140.`, vals(ctx, ["M0066_PAT_BIRTH_DT", "M0090_INFO_COMPLETED_DT"]))];
    if (age < 18) return [fail("b", `Patient age ${age} is less than 18.`, vals(ctx, ["M0066_PAT_BIRTH_DT", "M0090_INFO_COMPLETED_DT"]))];
    return [];
  },
  "-3410": (ctx) => {
    const b = ctx.get("M0016_BRANCH_ID");
    if (!ctx.isActive("M0016_BRANCH_ID") || b === BLANK || ["N", "P"].includes(b.toUpperCase())) return [];
    return ctx.get("M0014_BRANCH_STATE") === BLANK
      ? [fail("", "M0016_BRANCH_ID holds a branch ID, so M0014_BRANCH_STATE must not be blank.", vals(ctx, ["M0016_BRANCH_ID", "M0014_BRANCH_STATE"]))]
      : [];
  },
  "-4710": (ctx) => {
    const b = ctx.get("M0016_BRANCH_ID");
    if (!ctx.isActive("M0016_BRANCH_ID")) return [];
    if (["N", "P"].includes(b) || /^[0-9A-Z]{2}Q[0-9A-Z]{4}\d{3}$/.test(b)) return [];
    return [fail("", "M0016_BRANCH_ID must be N, P, or a standard branch ID (e.g. 12Q3456001). The branch table lookup is not checked.", vals(ctx, ["M0016_BRANCH_ID"]))];
  },
  "-5001": (ctx) => {
    if (!reasonIs(ctx, ["01", "03"])) return [];
    const codes = ICD_PAIRS.map(([icd]) => icd).filter((n) => ctx.isActive(n) && ctx.get(n) !== BLANK);
    const seen = {};
    const out = [];
    for (const n of codes) {
      const v = ctx.get(n).toUpperCase();
      if (seen[v]) out.push(fail("", `${n} duplicates ${seen[v]} (${ctx.get(n)}).`, vals(ctx, [seen[v], n])));
      else seen[v] = n;
    }
    return out;
  },
  "-5201": (ctx) =>
    !reasonIs(ctx, ["01", "03"])
      ? []
      : ICD_PAIRS.filter(([icd, sev]) => ctx.isActive(icd) && /^[V-Zv-z]/.test(ctx.get(icd)) && ctx.get(sev) !== BLANK).map(([icd, sev]) =>
          fail("", `${icd} starts with V-Z, so ${sev} must be blank [^].`, vals(ctx, [icd, sev]))
        ),
  "-5211": (ctx) =>
    !reasonIs(ctx, ["01", "03"])
      ? []
      : ICD_PAIRS.filter(([icd, sev]) => ctx.isActive(icd) && ctx.get(icd) !== BLANK && !/^[V-Zv-z]/.test(ctx.get(icd)) && ctx.get(sev) === BLANK).map(
          ([icd, sev]) => fail("", `${icd} does not start with V-Z, so ${sev} must not be blank.`, vals(ctx, [icd, sev]))
        ),
  "-5221": (ctx) =>
    !reasonIs(ctx, ["01", "03"])
      ? []
      : ICD_PAIRS.filter(([icd, sev]) => ctx.isActive(icd) && ctx.get(icd) === BLANK && ctx.get(sev) !== BLANK).map(([icd, sev]) =>
          fail("", `${icd} is blank, so ${sev} must be blank [^].`, vals(ctx, [icd, sev]))
        ),
  "-5340": (ctx) => physicianReferral(ctx, "01", "M0030_START_CARE_DT"),
  "-5350": (ctx) => physicianReferral(ctx, "03", "M0032_ROC_DT"),
  "-5372": (ctx) => socrocCompare(ctx, "M1311_NBR_PRSULC_STG2_A1", "M1311_NBR_ULC_SOCROC_STG2_A2"),
  "-5382": (ctx) => socrocCompare(ctx, "M1311_NBR_PRSULC_STG3_B1", "M1311_NBR_ULC_SOCROC_STG3_B2"),
  "-5392": (ctx) => socrocCompare(ctx, "M1311_NBR_PRSULC_STG4_C1", "M1311_NBR_ULC_SOCROC_STG4_C2"),
  "-5402": (ctx) => socrocCompare(ctx, "M1311_NSTG_DRSG_D1", "M1311_NSTG_DRSG_SOCROC_D2"),
  "-5412": (ctx) => socrocCompare(ctx, "M1311_NSTG_CVRG_E1", "M1311_NSTG_CVRG_SOCROC_E2"),
  "-5422": (ctx) => socrocCompare(ctx, "M1311_NSTG_DEEP_TSUE_F1", "M1311_NSTG_DEEP_TSUE_SOCROC_F2"),
  "-5460": (ctx) => {
    const ver = ctx.get("SPEC_VRSN_CD");
    const done = ctx.get("M0090_INFO_COMPLETED_DT");
    const entry = (ctx.spec.items.SPEC_VRSN_CD?.values || []).find((v) => v.v === ver);
    if (!entry || !isValidDate(done)) return [];
    const dates = [...entry.t.matchAll(/(\d{2})\/(\d{2})\/(\d{4})/g)].map((m) => `${m[3]}${m[1]}${m[2]}`);
    const from = dates[0];
    const to = /on or after/i.test(entry.t) ? "99991231" : dates[1];
    if (!from || (done >= from && done <= to)) return [];
    return [fail("", `M0090_INFO_COMPLETED_DT ${done} is outside the range for SPEC_VRSN_CD ${ver} (${entry.t}).`, vals(ctx, ["SPEC_VRSN_CD", "M0090_INFO_COMPLETED_DT"]))];
  },
  "-5800": (ctx) => {
    if (!ctx.isActive("C0500")) return [];
    const items = BIMS.filter((n) => ctx.isActive(n));
    if (items.length !== BIMS.length) return [];
    const v = items.map((n) => ctx.get(n));
    const c0500 = ctx.get("C0500");
    const shown = vals(ctx, [...BIMS, "C0500"]);
    const dashes = v.filter((x) => x === "-").length;
    if (v.every(isNum)) {
      const sum = v.reduce((s, x) => s + Number(x), 0);
      const zeros = v.filter((x) => Number(x) === 0).length;
      const ok = valueMatches(c0500, String(sum)) || (zeros >= 4 && c0500 === "99");
      return ok ? [] : [fail(zeros >= 4 ? "b" : "a", `C0500 must equal the BIMS sum ${sum}${zeros >= 4 ? " or 99" : ""}.`, shown)];
    }
    if (dashes === v.length) return c0500 === "-" ? [] : [fail("d", "All BIMS items are [-], so C0500 must be [-].", shown)];
    if (dashes > 0) return c0500 === "99" ? [] : [fail("c", "Some BIMS items are [-], so C0500 must be 99.", shown)];
    return [];
  },
  "-7060": (ctx) => {
    const out = [];
    const a2 = ctx.get("D0150A2");
    const b2 = ctx.get("D0150B2");
    const a1 = ctx.get("D0150A1");
    const b1 = ctx.get("D0150B1");
    const rest = ["C", "D", "E", "F", "G", "H", "I"].map((l) => `D0150${l}1`).filter((n) => ctx.isActive(n));
    if (!rest.length) return out;
    const blank = (want) => rest.filter((n) => (ctx.get(n) === BLANK) !== want);
    const zeroOne = (x) => ["0", "1"].includes(x);
    const check = (label, cond, mustBeBlank, why) => {
      if (!cond) return;
      const bad = blank(mustBeBlank);
      if (bad.length) out.push(fail(label, `${why} D0150C1-I1 must ${mustBeBlank ? "be blank [^]" : "not be blank"}.`, vals(ctx, ["D0150A1", "D0150A2", "D0150B1", "D0150B2", ...bad])));
    };
    check("a", zeroOne(a2) && zeroOne(b2), true, "A2 and B2 are 0/1, so");
    check("b", a1 === "-" || b1 === "-", false, "A1 or B1 is [-], so");
    check("c", a1 === "9" && b1 === "9", true, "A1 and B1 are 9, so");
    check("d", (a2 === BLANK && zeroOne(b2)) || (zeroOne(a2) && b2 === BLANK), false, "Only one of A2/B2 is answered 0/1, so");
    check("e", ["2", "3"].includes(a2) || ["2", "3"].includes(b2), false, "A2 or B2 is 2/3, so");
    check("f", a2 === "-" || b2 === "-", false, "A2 or B2 is [-], so");
    return out;
  },
  "-7061": (ctx) => {
    if (!ctx.isActive("D0160")) return [];
    const d0160 = ctx.get("D0160");
    const shown = vals(ctx, ["D0150A1", "D0150B1", ...PHQ2, "D0160"]);
    const a2 = ctx.get("D0150A2");
    const b2 = ctx.get("D0150B2");
    if (ctx.get("D0150A1") === "9" && ctx.get("D0150B1") === "9") {
      return d0160 === BLANK ? [] : [fail("a", "A1 and B1 are 9, so D0160 must be blank [^].", shown)];
    }
    if (["0", "1"].includes(a2) && ["0", "1"].includes(b2)) {
      const sum = Number(a2) + Number(b2);
      return valueMatches(d0160, String(sum)) ? [] : [fail("b", `D0160 must equal A2 + B2 = ${sum}.`, shown)];
    }
    const v = PHQ2.map((n) => ctx.get(n));
    const missing = v.filter((x) => x === "-" || x === BLANK).length;
    const sum = v.filter(isNum).reduce((s, x) => s + Number(x), 0);
    let expected;
    let label;
    if (missing === 0) [expected, label] = [sum, "c"];
    else if (missing === 1) [expected, label] = [Math.round(sum * 1.125), "d"];
    else if (missing === 2) [expected, label] = [Math.round(sum * (9 / 7)), "e"];
    else [expected, label] = [99, "f"];
    return valueMatches(d0160, String(expected)) ? [] : [fail(label, `D0160 must equal ${expected} (${missing} PHQ item(s) missing).`, shown)];
  },
};

function physicianReferral(ctx, reason, startItem) {
  const r = ctx.get("M0104_PHYSN_RFRL_DT");
  if (!reasonIs(ctx, [reason]) || r === BLANK || !isValidDate(r)) return [];
  const out = [];
  const start = ctx.get(startItem);
  const birth = ctx.get("M0066_PAT_BIRTH_DT");
  if (isValidDate(start) && r > start) out.push(fail("", `M0104_PHYSN_RFRL_DT must be on or before ${startItem}.`, vals(ctx, ["M0104_PHYSN_RFRL_DT", startItem])));
  if (/^\d{4,8}$/.test(birth) && r.slice(0, birth.length) <= birth) out.push(fail("", "M0104_PHYSN_RFRL_DT must be after M0066_PAT_BIRTH_DT.", vals(ctx, ["M0104_PHYSN_RFRL_DT", "M0066_PAT_BIRTH_DT"])));
  return out;
}

/* ------------------------------------------------------------------ */
/* Format edits                                                         */
/* ------------------------------------------------------------------ */

const TEXT_RULES = {
  M0010_CCN: [["-5280", (v) => v.length === 6, "must be exactly 6 characters"], ["-3120", (v) => /^[0-9A-Za-z]+$/.test(v), "may contain only letters and digits"]],
  M0018_PHYSICIAN_ID: [["-3010", (v, it) => v.length === it.len, "must be exactly 10 characters"], ["-3110", (v) => /^\d+$/.test(v), "may contain only digits"]],
  M0040_PAT_FNAME: [["-3130", (v) => /^[0-9A-Za-z\-@'/+,._]+( [0-9A-Za-z\-@'/+,._]+)*$/.test(v), "contains characters CMS does not accept"]],
  M0040_PAT_LNAME: [["-3130", (v) => /^[0-9A-Za-z\-@'/+,._]+( [0-9A-Za-z\-@'/+,._]+)*$/.test(v), "contains characters CMS does not accept"]],
  M0040_PAT_SUFFIX: [["-3130", (v) => /^[0-9A-Za-z\-@'/+,._]+( [0-9A-Za-z\-@'/+,._]+)*$/.test(v), "contains characters CMS does not accept"]],
  M0040_PAT_MI: [["-3140", (v) => /^[0-9A-Za-z@'/+,._]+$/.test(v), "contains characters CMS does not accept"]],
  M0060_PAT_ZIP: [["-3110", (v) => /^\d+$/.test(v), "may contain only digits"], ["-3430", (v) => v.length === 5 || v.length === 9, "must be 5 or 9 digits (no dash)"]],
  M0063_MEDICARE_NUM: [
    ["-3120", (v) => /^[0-9A-Za-z]+$/.test(v), "may contain only letters and digits"],
    ["-5710", (v) => /^[1-9][AC-HJKMNP-RT-Y][AC-HJKMNP-RT-Y0-9]\d[AC-HJKMNP-RT-Y][AC-HJKMNP-RT-Y0-9]\d[AC-HJKMNP-RT-Y]{2}\d{2}$/i.test(v), "is not a valid MBI (11 characters, e.g. 1EG4TE5MK73)"],
  ],
  M0064_SSN: [
    ["-3010", (v, it) => v.length === it.len, "must be exactly 9 digits"],
    ["-3110", (v) => /^\d+$/.test(v), "may contain only digits"],
    ["-3020", (v) => !v.startsWith("000"), "must not start with 000"],
    ["-3030", (v) => !["111111111", "333333333", "123456789", "999999999"].includes(v), "is a disallowed SSN"],
  ],
  M0065_MEDICAID_NUM: [["-3120", (v) => /^[0-9A-Za-z]+$/.test(v), "may contain only letters and digits"]],
  A1110A: [["-3250", (v) => /^[0-9A-Za-z\-&@'/+,._]+( [0-9A-Za-z\-&@'/+,._]+)*$/.test(v), "contains characters CMS does not accept"]],
  SFW_PROD_NAME: [["-3250", (v) => /^[0-9A-Za-z\-&@'/+,._]+( [0-9A-Za-z\-&@'/+,._]+)*$/.test(v), "contains characters CMS does not accept"]],
  SFW_ID: [["-3010", (v, it) => v.length === it.len, "must be exactly 9 digits"], ["-3110", (v) => /^\d+$/.test(v), "may contain only digits"]],
  SFW_EMAIL_ADR: [["-3150", (v) => /^[^'",;:\\()<>\s[\]]+@[^'",;:\\()<>\s[\]]+$/.test(v), "is not a valid email address"]],
};

function formatChecks(ctx, name, it) {
  const v = ctx.get(name);
  const out = [];
  const isSpecial = (x) => it.values.some((s) => s.v === x);
  const missing = !ctx.submitted(name);
  const push = (edit, message, expected) =>
    out.push({ edit, item: name, value: v, message: missing ? `${name} is missing from the XML (read as blank [^]). ${message}` : message, expected });

  switch (it.type) {
    case "Code":
    case "Checklist": {
      const allowed = it.values.map((x) => x.v);
      const edit = name === "SPEC_VRSN_CD" || name === "ITM_SET_VRSN_CD" ? "-5360" : "-3060";
      if (!allowed.includes(v)) push(edit, `${name} = [${v}] is not an allowed value.`, `[${allowed.join(",")}]`);
      break;
    }
    case "Number": {
      if (isSpecial(v)) break;
      if (!isNum(v)) {
        push("-3100", `${name} = [${v}] is not a positive whole number or allowed special value.`, specialsText(it));
      } else if (v.length > it.len || (it.min !== undefined && Number(v) < it.min) || (it.max !== undefined && Number(v) > it.max)) {
        push("-3090", `${name} = [${v}] is outside ${it.min ?? 0}-${it.max ?? "max"} or longer than ${it.len}.`, specialsText(it));
      }
      break;
    }
    case "Date": {
      if (isSpecial(v)) break;
      if (name === "M0066_PAT_BIRTH_DT") {
        const ok = isValidDate(v) || /^\d{4}$/.test(v) || (/^\d{6}$/.test(v) && +v.slice(4) >= 1 && +v.slice(4) <= 12);
        if (!ok) push("-3080", `${name} = [${v}] must be YYYYMMDD, YYYYMM or YYYY.`, "valid date");
      } else if (!isValidDate(v)) {
        const blankOk = it.values.some((x) => x.v === BLANK);
        push("-3070", `${name} = [${v}] is not a valid YYYYMMDD date${blankOk ? " or [^]" : ""}.`, "YYYYMMDD");
      }
      break;
    }
    case "ICD": {
      if (v === BLANK) break;
      if (!/^[A-Za-z][0-9A-Za-z]{2}\.[0-9A-Za-z^]{4}$/.test(v) || /\^[^^]/.test(v.slice(4))) {
        push("-7045", `${name} = [${v}] must be 8 characters like A12.34^^ (letter, 2 alphanumerics, '.', then 4 characters padded with ^).`, "A99.9999");
      } else if (name === "M1021_PRIMARY_DIAG_ICD" && /^[V-Yv-y]/.test(v)) {
        push("-4900", `${name} = [${v}] must not start with V, W, X or Y.`, "not V-Y");
      }
      break;
    }
    case "Text": {
      if (v === BLANK) {
        // Blank is allowed exactly when [^] is in the item's Item Values table.
        // M0016_BRANCH_ID blank is reported by -4710.
        if (isSpecial(BLANK) || name === "M0016_BRANCH_ID") break;
        if (name === "HHA_AGENCY_ID") push("-3180", `${name} is required.`, "non-blank text");
        else if (name === "M0060_PAT_ZIP") push("-3430", `${name} must be 5 or 9 digits.`, "5 or 9 digits");
        else push("-3210", `${name} must not be blank.`, `text${it.values.length > 1 ? ` or ${it.values.filter((x) => x.v !== "Text").map((x) => x.v).join(", ")}` : ""}`);
        break;
      }
      if (isSpecial(v)) break;
      if (v.length > it.len) push("-3210", `${name} is ${v.length} characters; maximum is ${it.len}.`, `≤ ${it.len} chars`);
      for (const [edit, ok, msg] of TEXT_RULES[name] || []) if (!ok(v, it)) push(edit, `${name} = [${v}] ${msg}.`, "");
      break;
    }
    default:
      break;
  }
  return out;
}
const specialsText = (it) =>
  `${it.min ?? 0}-${it.max ?? ""}${it.values.filter((x) => !/^(Minimum|Maximum) value$/i.test(x.t)).map((x) => `, ${x.v}`).join("")}`;

/* ------------------------------------------------------------------ */
/* Compilation cache + main entry                                       */
/* ------------------------------------------------------------------ */

let compiledFor = null;
let compiled = null;

/** Compile every consistency / skip-pattern edit once per spec. Returns { id: {kind, clauses|reason} }. */
export function compileEdits(spec) {
  if (compiledFor === spec) return compiled;
  const ctx = createContext(spec, {});
  const out = {};
  for (const [id, e] of Object.entries(spec.edits)) {
    if (/THIS EDIT WAS DELETED/i.test(e.text)) continue;
    if (NOT_EVALUATED[id]) {
      out[id] = { kind: "skipped", reason: NOT_EVALUATED[id] };
      continue;
    }
    if (CUSTOM[id]) {
      out[id] = { kind: "custom" };
      continue;
    }
    if (!/Consistency|Skip pattern|None of above/i.test(e.type)) continue;
    let text = e.text;
    for (const [a, b] of TEXT_FIXES[id] || []) text = text.split(a).join(b);
    const list = [];
    let ok = true;
    for (const c of clauses(text)) {
      let rule = null;
      try {
        rule = compileClause(ctx, c.text);
      } catch {
        rule = null;
      }
      if (!rule) {
        ok = false;
        list.push({ label: c.label, text: c.text, rule: null });
      } else list.push({ label: c.label, text: c.text, rule });
    }
    out[id] = list.length ? { kind: ok ? "parsed" : "partial", clauses: list } : { kind: "skipped", reason: "No checkable rule text." };
  }
  compiledFor = spec;
  compiled = out;
  return out;
}

const severityOf = (e) => (/fatal/i.test(e.severity) ? "Fatal" : /warn/i.test(e.severity) ? "Warning" : "Info");

/**
 * Validate one record.
 * @returns {{ isc, status: 'ACCEPTED'|'ACCEPTED_WITH_WARNINGS'|'REJECTED', findings, notEvaluated, stats }}
 */
export function validateRecord(spec, record) {
  const ctx = createContext(spec, record);
  const findings = [];
  const notEvaluated = [];
  const editInfo = (id) => spec.edits[id] || { type: "Format", severity: "Fatal", text: "" };
  const add = (id, f) => {
    const e = editInfo(id);
    const items = f.items || [];
    findings.push({
      edit: id,
      type: e.type || "Format",
      severity: f.severity || severityOf(e),
      label: f.label || "",
      message: f.message,
      items,
      // items that break the rule (the rest are shown for context)
      failing: f.failing || (items.length ? [items[items.length - 1][0]] : []),
      details: f.details || [],
      ruleText: e.text,
    });
  };

  if (!ctx.isc) {
    findings.push({
      edit: "-3240",
      type: "Consistency",
      severity: "Fatal",
      label: "",
      message: "Cannot tell the assessment timepoint: ITM_SBST_CD and M0100_ASSMT_REASON are missing or invalid.",
      items: [["ITM_SBST_CD", ctx.get("ITM_SBST_CD")], ["M0100_ASSMT_REASON", ctx.get("M0100_ASSMT_REASON")]],
      failing: ["ITM_SBST_CD", "M0100_ASSMT_REASON"],
      details: [],
      ruleText: editInfo("-3240").text,
    });
    return finish(spec, ctx, findings, notEvaluated, []);
  }

  // Format edits on every active assessment / control item
  const unknown = [];
  for (const [name, it] of Object.entries(spec.items)) {
    if (it.group !== "Asmt" && it.group !== "Control") continue;
    if (!it.active.includes(ctx.isc)) continue;
    for (const f of formatChecks(ctx, name, it)) {
      add(f.edit, {
        message: f.message,
        items: [[name, f.value]],
        failing: [name],
        details: f.expected ? [`Allowed: ${f.expected}`] : [],
      });
    }
  }
  for (const name of Object.keys(record)) {
    const it = spec.items[name];
    if (!it) unknown.push(name);
    else if ((it.group === "Asmt" || it.group === "Control") && !it.active.includes(ctx.isc) && ctx.get(name) !== BLANK) {
      findings.push({
        edit: "INACTIVE",
        type: "Information",
        severity: "Info",
        label: "",
        message: `${name} is not active for ITM_SBST_CD ${ctx.isc}; CMS ignores it.`,
        items: [[name, ctx.get(name)]],
        failing: [name],
        details: [],
        ruleText: "",
      });
    }
  }

  // Consistency / skip pattern edits
  const compiledEdits = compileEdits(spec);
  for (const [id, c] of Object.entries(compiledEdits)) {
    const e = spec.edits[id];
    const relevant = !e.items.length || e.items.some((n) => ctx.isActive(n)) || c.kind === "custom";
    if (!relevant) continue;
    if (c.kind === "skipped") {
      notEvaluated.push({ edit: id, type: e.type, severity: severityOf(e), reason: c.reason, ruleText: e.text });
      continue;
    }
    if (c.kind === "custom") {
      for (const f of CUSTOM[id](ctx)) add(id, f);
      continue;
    }
    for (const cl of c.clauses) {
      if (!cl.rule) {
        notEvaluated.push({ edit: id, type: e.type, severity: severityOf(e), reason: `Clause ${cl.label ? `(${cl.label}) ` : ""}not automated: ${cl.text}`, ruleText: e.text });
        continue;
      }
      if (!evalCondition(ctx, cl.rule.cond)) continue;
      const fails = evalChecks(ctx, cl.rule.checks);
      if (!fails.length) continue;
      const items = [];
      for (const f of fails) {
        if (f.items) items.push(...f.items);
        else items.push([f.item, f.value]);
      }
      // condition items help explain the failure
      const condItems = (cl.rule.cond?.atoms || []).flatMap((a) => (a.item ? [a.item] : a.items || [])).filter((n) => ctx.isActive(n));
      const shown = [...condItems.map((n) => [n, ctx.get(n)]), ...items.filter(([n]) => !condItems.includes(n))];
      add(id, {
        label: cl.label,
        message: `${cl.label ? `(${cl.label}) ` : ""}${cl.text}`,
        items: dedupe(shown),
        failing: [...new Set(fails.flatMap((f) => (f.item ? [f.item] : f.items.map(([n]) => n))))],
        details: fails.map((f) =>
          f.item ? `${f.item} is [${f.value}]; expected ${f.expected}` : `Expected ${f.expected} among ${f.items.map(([n]) => n).join(", ")}`
        ),
      });
    }
  }

  return finish(spec, ctx, findings, notEvaluated, unknown);
}

const dedupe = (pairs) => {
  const seen = new Set();
  return pairs.filter(([n]) => (seen.has(n) ? false : seen.add(n)));
};

function finish(spec, ctx, findings, notEvaluated, unknown) {
  const fatal = findings.filter((f) => f.severity === "Fatal").length;
  const warning = findings.filter((f) => f.severity === "Warning").length;
  const info = findings.filter((f) => f.severity === "Info").length;
  return {
    isc: ctx.isc,
    timepoint: TIMEPOINTS[ctx.isc] || "Unknown",
    status: fatal ? "REJECTED" : warning ? "ACCEPTED_WITH_WARNINGS" : "ACCEPTED",
    findings,
    notEvaluated,
    unknownItems: unknown,
    stats: { fatal, warning, info, submittedItems: Object.keys(ctx.record).length },
  };
}

/** Group an item name under its OASIS code (O0110A1A -> O0110, M1311_NBR_... -> M1311). */
export function itemCode(name) {
  const m = String(name).match(/^([A-Z]{1,2}\d{4})/);
  return m ? m[1] : "CONTROL";
}
