// Shared JSON stringify/wrap helpers used by the JSON Stringifier tool
// and the Data Correction page.

export function getItemId(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return "";
  return String(item.id || item.CollectionKey || item.collectionKey || "");
}

export function escapeJsonItem(item, indent = 4, lineEnding = "\\r\\n") {
  const pretty = JSON.stringify(item, null, indent);
  const eol = lineEnding === "\\r\\n" ? "\r\n" : "\n";
  const rejoined = pretty.split("\n").join(eol);
  const escaped = JSON.stringify(rejoined);
  return escaped.slice(1, -1);
}

export function buildWrappedEntry(item, escaped, {
  wrapKey = "",
  useCollectionKey = false,
  collectionKey = "",
  autoId = "",
  useSubDocPath = false,
  subDocPathKey = "",
  subDocPathValue = "",
  indent = 4,
} = {}) {
  const key = wrapKey.trim();
  const hasWrapper = key || useCollectionKey || useSubDocPath;
  if (!hasWrapper) return `"${escaped}"`;

  const obj = {};
  if (useCollectionKey) {
    const itemId = getItemId(item);
    // Use the manual collectionKey only if user typed something different from autoId
    const manualKey = collectionKey.trim();
    const isManualOverride = manualKey && manualKey !== autoId;
    obj.collectionKey = isManualOverride ? manualKey : (itemId || autoId || "");
  }
  obj[key || "jsonData"] = "__ESCAPED_JSON_PLACEHOLDER__";
  if (useSubDocPath && subDocPathKey.trim()) {
    obj.subDocPathParams = { [subDocPathKey.trim()]: subDocPathValue.trim() };
  }
  const raw = JSON.stringify(obj, null, indent);
  return raw.replace('"__ESCAPED_JSON_PLACEHOLDER__"', `"${escaped}"`);
}

export function buildKndBulkBody(body, keyspaceId) {
  const wrappers = JSON.parse(body);
  if (!Array.isArray(wrappers) || !wrappers.length) {
    throw new Error("UPDATE KND body must be a nonempty array of component wrappers.");
  }
  return JSON.stringify(wrappers.map((wrapper) => {
    const oldKey = wrapper?.collectionKey;
    const dot = typeof oldKey === "string" ? oldKey.indexOf(".") : -1;
    if (dot < 1 || dot === oldKey.length - 1) {
      throw new Error("collectionKey must include both keyspace ID and component key (e.g. ID.component_key).");
    }
    const collectionKey = `${keyspaceId}.${oldKey.slice(dot + 1)}`;
    let jsonData = wrapper.jsonData;
    if (typeof jsonData === "string") {
      try {
        const data = JSON.parse(jsonData);
        if (data && typeof data === "object" && !Array.isArray(data) &&
            (data.CollectionKey === oldKey || data.CollectionKey === oldKey.slice(0, dot))) {
          jsonData = JSON.stringify({ ...data, CollectionKey: collectionKey }, null, 4).replace(/\n/g, "\r\n");
        }
      } catch {}
    }
    return { ...wrapper, collectionKey, jsonData };
  }));
}

export function buildStringifiedOutput(items, options = {}) {
  if (!items.length) return "";
  const wrappers = items.map((item) =>
    buildWrappedEntry(
      item,
      escapeJsonItem(item, options.indent, options.lineEnding),
      options
    )
  );
  if (wrappers.length === 1 && !options.alwaysArray) return wrappers[0];
  return `[\n${wrappers
    .map((w) => w.split("\n").map((l) => `  ${l}`).join("\n"))
    .join(",\n")}\n]`;
}
