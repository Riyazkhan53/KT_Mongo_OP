/*
 * Reads OASIS submission XML into flat records: { ITEM_NAME: "value" }.
 * Each <ASSESSMENT> element is one record; a file without <ASSESSMENT> is read as one record.
 * Only leaf elements are read. Empty elements are kept as "" (treated as blank [^]).
 */

const decode = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&");

function checkWellFormed(text) {
  if (typeof DOMParser === "undefined") return null;
  const doc = new DOMParser().parseFromString(text, "application/xml");
  const err = doc.getElementsByTagName("parsererror")[0];
  return err ? err.textContent.split("\n").filter(Boolean).slice(0, 2).join(" ") : null;
}

function readLeaves(block) {
  const record = {};
  const duplicates = [];
  const body = block.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, c) => c.replace(/</g, "&lt;"));
  for (const m of body.matchAll(/<([A-Za-z_][\w.-]*)(?:\s[^>]*)?(?:\/>|>([^<]*)<\/\1\s*>)/g)) {
    const name = m[1].toUpperCase();
    const value = m[2] === undefined ? "" : decode(m[2]).trim();
    if (Object.prototype.hasOwnProperty.call(record, name)) duplicates.push(name);
    record[name] = value;
  }
  return { record, duplicates };
}

/** @returns {{ records: Array<{index, record, duplicates}>, error: string|null }} */
export function parseOasisXml(text) {
  const clean = String(text || "").replace(/^﻿/, "").trim();
  if (!clean) return { records: [], error: "The file is empty." };
  if (!clean.startsWith("<")) return { records: [], error: "This does not look like an XML file." };
  const error = checkWellFormed(clean);
  if (error) return { records: [], error: `XML is not well-formed: ${error}` };

  const blocks = [...clean.matchAll(/<ASSESSMENT(?:\s[^>]*)?>([\s\S]*?)<\/ASSESSMENT\s*>/gi)].map((m) => m[1]);
  const sources = blocks.length ? blocks : [clean.replace(/<\?xml[^>]*\?>/, "")];
  const records = sources
    .map((b, index) => ({ index, ...readLeaves(b) }))
    .filter((r) => Object.keys(r.record).length);
  return { records, error: records.length ? null : "No OASIS items were found in the XML." };
}
