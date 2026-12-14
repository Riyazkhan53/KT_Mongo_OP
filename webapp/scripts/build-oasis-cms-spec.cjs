#!/usr/bin/env node
/*
 * Builds client/src/data/oasisCmsSpec.json from the CMS OASIS "Detailed Data
 * Specifications" HTML export (the folder that holds oi_*.html item pages and
 * oe_*.html edit pages).
 *
 * Usage:
 *   node scripts/build-oasis-cms-spec.cjs "C:/Users/<you>/Desktop/OASIS_XML"
 */
const fs = require("fs");
const path = require("path");

const srcDir = process.argv[2];
if (!srcDir || !fs.existsSync(srcDir)) {
  console.error("Pass the folder that contains the CMS oi_*.html and oe_*.html files.");
  process.exit(1);
}
const outFile = path.join(__dirname, "..", "client", "src", "data", "oasisCmsSpec.json");

const decode = (s) =>
  s
    .replace(/<BR\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    // The export is Windows-1252: map its smart quotes and dashes to plain ASCII.
    .replace(/[\x93\x94]/g, '"')
    .replace(/[\x91\x92]/g, "'")
    .replace(/[\x96\x97]/g, "-")
    .replace(/[\x95\xb7]/g, "•")
    .replace(/[ \t\r]+/g, " ")
    .replace(/\n\s*/g, "\n")
    .trim();

function tableRows(html) {
  const rows = [];
  for (const m of html.matchAll(/<TR[^>]*>([\s\S]*?)<\/TR>/gi)) {
    const cells = [...m[1].matchAll(/<T[DH][^>]*>([\s\S]*?)(?=<T[DH][\s>]|$)/gi)].map((c) => decode(c[1]).trim());
    rows.push(cells);
  }
  return rows;
}
const title = (html) => decode((html.match(/<TITLE>([\s\S]*?)<\/TITLE>/i) || [])[1] || "");

const items = {};
const edits = {};
let specVersion = "";

for (const file of fs.readdirSync(srcDir).filter((f) => f.endsWith(".html"))) {
  const html = fs.readFileSync(path.join(srcDir, file), "latin1");

  if (/^oi_.*\.html$/.test(file) && !/^oi_(index|item_summary)\.html$/.test(file)) {
    const prop = {};
    const values = [];
    let section = "";
    for (const row of tableRows(html)) {
      if (row.length === 1 && /^Item (Values|Edits|Subsets)$/i.test(row[0])) {
        section = row[0].toLowerCase();
        continue;
      }
      if ((section === "" || section === "item subsets") && row.length === 2) prop[row[0]] = row[1];
      if (section === "item values" && row.length >= 3 && row[0] !== "Value") {
        values.push({ v: row[0], t: row[row.length - 1] });
      }
    }
    if (prop.Type === "Filler") continue;
    specVersion = specVersion || prop["Data Specs"] || "";
    const name = title(html);
    const item = {
      d: prop.Description || "",
      type: prop.Type,
      group: prop.Group,
      pos: parseInt(prop["Fixed Start-End"], 10) || 0,
      len: parseInt(prop.Length, 10) || 0,
      active: (prop.Active || "").split(",").map((s) => s.trim()).filter(Boolean),
      values,
    };
    const min = values.find((v) => /^Minimum value$/i.test(v.t));
    const max = values.find((v) => /^Maximum value$/i.test(v.t));
    if (min) item.min = Number(min.v);
    if (max) item.max = Number(max.v);
    items[name] = item;
  }

  if (/^oe_-?\d+\.html$/.test(file)) {
    const prop = {};
    const list = [];
    let inList = false;
    for (const row of tableRows(html)) {
      if (row.length === 1 && /^Item List$/i.test(row[0])) {
        inList = true;
        continue;
      }
      if (!inList && row.length === 2) prop[row[0]] = row[1];
      if (inList && row.length === 2 && row[0] !== "Item ID") list.push(row[0]);
    }
    const id = title(html);
    edits[id] = {
      type: prop["Edit Type"] || "",
      severity: prop.Severity || "",
      text: prop["Edit Text"] || "",
      items: list,
    };
  }
}

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(
  outFile,
  JSON.stringify({ specVersion, generated: new Date().toISOString().slice(0, 10), items, edits })
);
console.log(`Wrote ${outFile}`);
console.log(`  ${Object.keys(items).length} items, ${Object.keys(edits).length} edits (spec ${specVersion})`);
