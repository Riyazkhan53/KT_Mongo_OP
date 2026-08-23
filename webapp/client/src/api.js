const BASE = "/api";

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Server returned invalid JSON: ${text.slice(0, 200)}`);
  }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function testConnection(uri, database) {
  return request("/connect", {
    method: "POST",
    body: JSON.stringify({ uri, database }),
  });
}

export function getDatabases(uri) {
  const params = uri ? `?uri=${encodeURIComponent(uri)}` : "";
  return request(`/databases${params}`);
}

export function getCollections(uri, database) {
  const params = new URLSearchParams();
  if (uri) params.set("uri", uri);
  if (database) params.set("database", database);
  return request(`/collections?${params}`);
}

export function fetchTemplates({ uri, database, collection, query, projection, limit }) {
  return request("/templates/fetch", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, query, projection, limit }),
  });
}

export function fetchTemplatesByIds({ uri, database, collection, templateIds }) {
  return request("/templates/by-ids", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, templateIds }),
  });
}

export function fetchTemplatesByCategory({ uri, database, collection, category, careType, isTest, purpose, componentCid, componentVer, customFields }) {
  return request("/templates/by-category", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, category, careType, isTest, purpose, componentCid, componentVer, customFields }),
  });
}

export function searchTemplatesByName({ uri, database, collection, searchText, limit }) {
  return request("/templates/search-by-name", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, searchText, limit }),
  });
}

export function fetchComponents({ uri, database, collection, templateIds }) {
  return request("/templates/components", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, templateIds }),
  });
}

export function getTemplateDetail(id, uri, database, collection) {
  const params = new URLSearchParams();
  if (uri) params.set("uri", uri);
  if (database) params.set("database", database);
  if (collection) params.set("collection", collection);
  return request(`/template/${id}?${params}`);
}

export function getStats({ uri, database, collection }) {
  return request("/templates/stats", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection }),
  });
}

export function exportToFiles({ uri, database, collection, templateIds, outputDir, collectionTarget }) {
  return request("/templates/export-files", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, templateIds, outputDir, collectionTarget }),
  });
}

export function previewExportScript({ uri, database, collection, templateId }) {
  return request("/templates/export-files/preview", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, templateId }),
  });
}

// ─── Tools APIs ──────────────────────────────────────────────────────────────

export function extractJsonKeys(jsonData, flatten = false) {
  return request("/tools/json-extract-keys", {
    method: "POST",
    body: JSON.stringify({ jsonData, flatten }),
  });
}

export function jsonToTable(jsonData, columnMap, flatten = false, nestedArraySelections = {}) {
  return request("/tools/json-to-table", {
    method: "POST",
    body: JSON.stringify({ jsonData, columnMap, flatten, nestedArraySelections }),
  });
}

export function generateLinkedTemplates({ uri, database, collection, category, includeOldFormId, templateIds, customQuery }) {
  return request("/tools/linked-templates", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, category, includeOldFormId, templateIds, customQuery }),
  });
}

export function extractRuleKeys(rulesJson) {
  return request("/tools/rule-keys", {
    method: "POST",
    body: JSON.stringify({ rulesJson }),
  });
}

export function fetchComponentDataByKeyspace({ uri, keyspaceId, orgId, componentName, componentLib, componentVer }) {
  return request("/tools/component-data-by-keyspace", {
    method: "POST",
    body: JSON.stringify({ uri, keyspaceId, orgId, componentName, componentLib, componentVer }),
  });
}

// ─── Mongo Write Operations ─────────────────────────────────────────────────

export function mongoUpdateFields({ uri, database, collection, filter, updateFields, upsert }) {
  return request("/mongo/update-fields", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, filter, updateFields, upsert }),
  });
}

export function mongoAddFields({ uri, database, collection, filter, newFields }) {
  return request("/mongo/add-fields", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, filter, newFields }),
  });
}

export function mongoRemoveFields({ uri, database, collection, filter, fieldNames }) {
  return request("/mongo/remove-fields", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, filter, fieldNames }),
  });
}

export function mongoInsert({ uri, database, collection, documents }) {
  return request("/mongo/insert", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, documents }),
  });
}

export function mongoDelete({ uri, database, collection, filter, deleteOne }) {
  return request("/mongo/delete", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, filter, deleteOne }),
  });
}

export function mongoRawQuery({ uri, database, collection, operation, filter, update, document, options }) {
  return request("/mongo/raw-query", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, operation, filter, update, document, options }),
  });
}

export function mongoFindPreview({ uri, database, collection, filter, limit }) {
  return request("/mongo/find-preview", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, filter, limit }),
  });
}

// ─── Predefined Queries ─────────────────────────────────────────────────────

export function executePredefined({ uri, database, collection, operations }) {
  return request("/predefined/execute", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, operations }),
  });
}

// ─── Google Sheet Export ─────────────────────────────────────────────────────

export function exportToGoogleSheet({ spreadsheetId, sheetName, rows, createNew, mergeInstructions, values, rowCount }) {
  return request("/export/google-sheet", {
    method: "POST",
    body: JSON.stringify({ spreadsheetId, sheetName, rows, createNew, mergeInstructions, values, rowCount }),
  });
}

export function readGoogleSheet({ spreadsheetId, sheetName }) {
  return request("/import/google-sheet", {
    method: "POST",
    body: JSON.stringify({ spreadsheetId, sheetName }),
  });
}

export function listGoogleSheetTabs(spreadsheetId) {
  return request("/import/google-sheet", {
    method: "POST",
    body: JSON.stringify({ spreadsheetId, listOnly: true }),
  });
}

// ─── MongoDB Explorer ───────────────────────────────────────────────────────

export function searchRules({ uri, database, collection, ruleKey }) {
  return request("/templates/search-rules", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, ruleKey }),
  });
}

export function explorerListDatabases(uri) {
  return request("/explorer/databases", { method: "POST", body: JSON.stringify({ uri }) });
}

export function explorerListCollections(uri, database) {
  return request("/explorer/collections", { method: "POST", body: JSON.stringify({ uri, database }) });
}

export function explorerFind({ uri, database, collection, query, projection, sort, skip, limit }) {
  return request("/explorer/find", { method: "POST", body: JSON.stringify({ uri, database, collection, query, projection, sort, skip, limit }) });
}

export function explorerGetDocument({ uri, database, collection, documentId }) {
  return request("/explorer/document", { method: "POST", body: JSON.stringify({ uri, database, collection, documentId }) });
}

export function explorerUpdateDocument({ uri, database, collection, documentId, update }) {
  return request("/explorer/update", { method: "POST", body: JSON.stringify({ uri, database, collection, documentId, update }) });
}

export function explorerInsertDocument({ uri, database, collection, document }) {
  return request("/explorer/insert", { method: "POST", body: JSON.stringify({ uri, database, collection, document }) });
}

export function explorerDeleteDocument({ uri, database, collection, documentId }) {
  return request("/explorer/delete", { method: "POST", body: JSON.stringify({ uri, database, collection, documentId }) });
}

export function explorerCount({ uri, database, collection, query }) {
  return request("/explorer/count", { method: "POST", body: JSON.stringify({ uri, database, collection, query }) });
}

export function explorerAggregate({ uri, database, collection, pipeline }) {
  return request("/explorer/aggregate", { method: "POST", body: JSON.stringify({ uri, database, collection, pipeline }) });
}

export function executeDefaultQuery({ uri, database, collection, queryType, params }) {
  return request("/mongo/execute-default-query", {
    method: "POST",
    body: JSON.stringify({ uri, database, collection, queryType, params }),
  });
}

export function previewKndTemplate({ baseUrl, templateId, cookies }) {
  return request("/proxy/knd-preview", {
    method: "POST",
    body: JSON.stringify({ baseUrl, templateId, cookies }),
  });
}
