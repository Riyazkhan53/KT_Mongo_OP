// Synthetic test: extract chartFormsOnDate + reconcileStandardScales from DataCorrection.jsx
const fs = require("fs");
const path = require("path");

const src = fs.readFileSync(
  path.join(__dirname, "..", "client", "src", "pages", "DataCorrection.jsx"),
  "utf8"
);

function extract(name) {
  const start = src.indexOf(`export function ${name}(`);
  if (start < 0) throw new Error(`${name} not found`);
  let i = src.indexOf("{", start), depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") { depth--; if (!depth) break; }
  }
  return src.slice(start + "export ".length, i + 1);
}

eval(extract("chartFormsOnDate"));
eval(extract("reconcileStandardScales"));
eval(extract("reconcileKndLinks"));

let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) { pass++; } else { fail++; console.error("FAIL:", name); } };
const throws = (fn, re, name) => { try { fn(); fail++; console.error("FAIL (no throw):", name); } catch (e) { re.test(e.message) ? pass++ : (fail++, console.error("FAIL (msg):", name, e.message)); } };

// ── fetch-extraction parity: docs extraction used by fetchChart ──
const extractDocs = (body) =>
  Array.isArray(body) ? body : Array.isArray(body?.result) ? body.result : [body];

const forms = [
  { keySpaceId: "ks1", template_id: "tplA", doc_date: "2026-07-10", doc_created_date: "2026-07-10T10:00:00Z" },
  { keySpaceId: "ks2", template_id: "tplA", doc_date: "2026-07-10", doc_created_date: "2026-07-10T12:00:00Z" },
  { keySpaceId: "ks3", template_id: "tplB", doc_date: "2026-07-10" },
  { keySpaceId: "other", template_id: "tplA", doc_date: "2026-07-11" },
];

// shape 1: body is array of form docs
let docs = extractDocs(forms);
ok(chartFormsOnDate(docs, "2026-07-10").length === 3, "array body → 3 dated forms");

// shape 2: { result: [...] }
docs = extractDocs({ result: forms });
ok(chartFormsOnDate(docs, "2026-07-10").length === 3, "result array → 3 dated forms");

// shape 3: { result: { forms: [...] } }
docs = extractDocs({ result: { forms } });
ok(chartFormsOnDate(docs, "2026-07-10").length === 3, "result.forms → 3 dated forms");

// shape 4: { forms: [...] }
docs = extractDocs({ forms });
ok(chartFormsOnDate(docs, "2026-07-10").length === 3, "forms field → 3 dated forms");

// ── reconcile ──
const sectionData = {
  ts: "1000",
  linkedTemplates: [
    { templateId: "tplA", status: "active" },
    { templateId: "tplB", status: "active", keySpaceId: "already" },
    { templateId: "tplZ", status: "active" },
    { status: "active" },
    { templateId: "tplSkip", status: "" },
  ],
};
const knd = { result: { dataSections: [{ k: "K1.clskldcmn_StandardScales_1_0", d: JSON.stringify(sectionData) }] } };
const p = reconcileStandardScales(docs, knd, "2026-07-10", "K1", "clskldcmn_StandardScales_1_0");

ok(p.matches.length === 1 && p.matches[0].keySpaceId === "ks2", "latest tplA form picked (ks2)");
ok(p.unmatched.length === 2, "tplZ + missing templateId reported unmatched");
const parsed = JSON.parse(p.updateBody[0].jsonData);
ok(parsed.ts === "2500", "ts incremented by 1500");
ok(parsed.linkedTemplates[0].keySpaceId === "ks2", "missing keySpaceId filled");
ok(!("keyspaceId" in parsed.linkedTemplates[0]), "no lowercase keyspaceId written");
ok(parsed.linkedTemplates[1].keySpaceId === "already", "existing keySpaceId preserved");

// lowercase keyspaceId does NOT count as filled; id/keyspace_id fallbacks work
const stale = {
  ts: "1",
  linkedTemplates: [
    { templateId: "tplA", status: "x", keyspaceId: "stale-lowercase" },
    { templateId: "tplB", status: "x" },
  ],
};
const staleKnd = { result: { dataSections: [{ k: "K1.clskldcmn_StandardScales_1_0", d: JSON.stringify(stale) }] } };
const ps = reconcileStandardScales(docs, staleKnd, "2026-07-10", "K1", "clskldcmn_StandardScales_1_0");
const staleParsed = JSON.parse(ps.updateBody[0].jsonData);
ok(ps.matches.length === 2, "lowercase keyspaceId treated as missing");
ok(staleParsed.linkedTemplates[0].keySpaceId === "ks2", "keySpaceId written alongside stale lowercase");
ok(staleParsed.linkedTemplates[1].keySpaceId === "ks3", "keySpaceId from subform doc");

// fallback: form with only id (no keySpaceId field)
const fbForms = [{ id: "fb1", template_id: "tplA", doc_date: "2026-07-10" }];
const fbKnd = { result: { dataSections: [{ k: "K1.clskldcmn_StandardScales_1_0", d: JSON.stringify({ ts: "5", linkedTemplates: [{ templateId: "tplA", status: "x" }] }) }] } };
const pf = reconcileStandardScales(fbForms, fbKnd, "2026-07-10", "K1", "clskldcmn_StandardScales_1_0");
ok(JSON.parse(pf.updateBody[0].jsonData).linkedTemplates[0].keySpaceId === "fb1", "id fallback fills keySpaceId");
ok(p.updateBody[0].collectionKey === "K1.clskldcmn_StandardScales_1_0", "collectionKey shape");
ok(!p.updateBody[0].jsonData.includes("\n") || p.updateBody[0].jsonData.includes("\r\n"), "CRLF line endings");

// no matches → no update body
const p2 = reconcileStandardScales([{ template_id: "tplX", doc_date: "2026-07-10" }], knd, "2026-07-10", "K1", "clskldcmn_StandardScales_1_0");
ok(p2.updated === null && p2.updateBody === null, "no matches → read-only, no payload");

// error paths
throws(() => reconcileStandardScales(docs, { result: {} }, "2026-07-10", "K1", "clskldcmn_StandardScales_1_0"), /dataSections/, "missing dataSections");
throws(() => reconcileStandardScales(docs, knd, "2026-07-10", "K1", "nope"), /no data section/, "missing section");
throws(() => chartFormsOnDate([], "2026-07-10"), /No forms/, "no forms");
throws(() => chartFormsOnDate(docs, "2026-07-12"), /doc_date/, "no date match");
const badTs = { result: { dataSections: [{ k: "K1.clskldcmn_StandardScales_1_0", d: JSON.stringify({ ...sectionData, ts: "abc" }) }] } };
throws(() => reconcileStandardScales(docs, badTs, "2026-07-10", "K1", "clskldcmn_StandardScales_1_0"), /ts must be an integer/, "non-integer ts");

// ── reconcileKndLinks ──
const SS = "clskldcmn_StandardScales_1_0";
const KL = "clcmn_KndLinks_1_0";
const linksSection = (linkedForms, ts = "500") => ({
  k: `K1.${KL}`,
  d: JSON.stringify({ ts, linkedForms }),
});
const kndBoth = (scalesD, linksD) => ({
  result: { dataSections: [{ k: `K1.${SS}`, d: JSON.stringify(scalesD) }, linksD] },
});

// happy path: tplA match → pushed into empty linkedForms; both sections updated
let r = reconcileKndLinks(docs, kndBoth(sectionData, linksSection([])), "2026-07-10", "K1", SS, KL);
ok(r.pushed.length === 1 && r.pushed[0].templateId === "tplA" && r.pushed[0].keySpaceId === "ks2", "KL: one object pushed");
ok(r.updatedSections.length === 2, "KL: both sections in parsed array");
ok(r.updateBody.length === 2, "KL: updateBody has both entries");
ok(r.updateBody[0].collectionKey === `K1.${SS}` && r.updateBody[1].collectionKey === `K1.${KL}`, "KL: collectionKeys");
const klParsed = JSON.parse(r.updateBody[1].jsonData);
ok(klParsed.ts === "2000", "KL: ts 500 → 2000");
ok(klParsed.linkedForms.length === 1 && klParsed.linkedForms[0].keySpaceId === "ks2", "KL: pushed object has filled keySpaceId");
ok(r.updatedSections[1].data.linkedForms[0].templateId === "tplA", "KL: parsed section has templateId");

// dedup: templateId already in linkedForms → not pushed, KndLinks omitted from body
r = reconcileKndLinks(docs, kndBoth(sectionData, linksSection([{ templateId: "tplA", keySpaceId: "old" }])), "2026-07-10", "K1", SS, KL);
ok(r.pushed.length === 0 && r.alreadyLinked.length === 1 && r.alreadyLinked[0] === "tplA", "KL: already-linked skipped");
ok(r.updateBody.length === 1 && r.updateBody[0].collectionKey === `K1.${SS}`, "KL: only scales entry in body");

// missing KndLinks section → scales still returned, linksError set
r = reconcileKndLinks(docs, { result: { dataSections: [{ k: `K1.${SS}`, d: JSON.stringify(sectionData) }] } }, "2026-07-10", "K1", SS, KL);
ok(r.linksError && r.linksError.includes("no data section"), "KL: missing section → linksError");
ok(r.updateBody.length === 1, "KL: scales update still produced");

// no linkedForms field → treated as empty array
r = reconcileKndLinks(docs, kndBoth(sectionData, { k: `K1.${KL}`, d: JSON.stringify({ ts: "7" }) }), "2026-07-10", "K1", SS, KL);
ok(r.pushed.length === 1 && r.updateBody.length === 2, "KL: missing linkedForms treated as []");

// non-integer KndLinks ts → linksError, scales still updated
r = reconcileKndLinks(docs, kndBoth(sectionData, linksSection([], "abc")), "2026-07-10", "K1", SS, KL);
ok(r.linksError && /ts must be an integer/.test(r.linksError) && r.pushed.length === 0, "KL: bad ts → linksError");
ok(r.updateBody.length === 1, "KL: bad ts → scales only");

// no scales matches → nothing at all
r = reconcileKndLinks([{ template_id: "tplX", doc_date: "2026-07-10" }], kndBoth(sectionData, linksSection([])), "2026-07-10", "K1", SS, KL);
ok(r.updateBody === null && r.updatedSections === null && r.pushed.length === 0, "KL: no matches → no payload");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
