const express = require("express");
const cors = require("cors");
const { MongoClient, ObjectId, Int32 } = require("mongodb");
const fs = require("fs");
const path = require("path");
const { google } = require("googleapis");

// Google Sheets service account key — resolve relative to project root
const GSHEET_KEY_FILE = path.join(__dirname, "..", "..", "storied-phalanx-457910-a2-4b6a9f58194a.json");

const app = express();
app.use(cors());
app.use(express.json({ limit: "50mb" }));

// MongoDB connection config — defaults, overridable via request body
const DEFAULT_URI = "mongodb://192.168.7.164:27017";
const DEFAULT_DB = "wrk-cdp_plt_ds";
const DEFAULT_COLLECTION = "knd_templates";

// ─── Helper: get a Mongo client + collection ────────────────────────────────
async function getConnection(uri, dbName, collName) {
  const client = new MongoClient(uri || DEFAULT_URI);
  await client.connect();
  const collection = client.db(dbName || DEFAULT_DB).collection(collName || DEFAULT_COLLECTION);
  return { client, collection };
}

// ─── GET /api/health ─────────────────────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// ─── POST /api/connect  — test connection ────────────────────────────────────
app.post("/api/connect", async (req, res) => {
  const { uri, database } = req.body;
  let client;
  try {
    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();
    const admin = client.db(database || DEFAULT_DB).admin();
    const dbs = await client.db().admin().listDatabases();
    res.json({ success: true, databases: dbs.databases.map(d => d.name) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── GET /api/databases ──────────────────────────────────────────────────────
app.get("/api/databases", async (req, res) => {
  let client;
  try {
    const uri = req.query.uri || DEFAULT_URI;
    client = new MongoClient(uri);
    await client.connect();
    const dbs = await client.db().admin().listDatabases();
    res.json(dbs.databases.map(d => d.name));
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── GET /api/collections ────────────────────────────────────────────────────
app.get("/api/collections", async (req, res) => {
  let client;
  try {
    const uri = req.query.uri || DEFAULT_URI;
    const dbName = req.query.database || DEFAULT_DB;
    client = new MongoClient(uri);
    await client.connect();
    const cols = await client.db(dbName).listCollections().toArray();
    res.json(cols.map(c => c.name));
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/templates/fetch  — main fetch templates endpoint ──────────────
app.post("/api/templates/fetch", async (req, res) => {
  const { uri, database, collection, query, projection, limit } = req.body;
  let client;
  try {
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    let mongoQuery = {};
    if (query) {
      try {
        mongoQuery = JSON.parse(query);
      } catch {
        mongoQuery = query;
      }
    }

    let mongoProjection = null;
    if (projection) {
      try {
        mongoProjection = JSON.parse(projection);
      } catch {
        mongoProjection = projection;
      }
    }

    let cursor = conn.collection.find(mongoQuery);
    if (mongoProjection) cursor = cursor.project(mongoProjection);
    if (limit) cursor = cursor.limit(Number(limit));

    const templates = await cursor.toArray();
    res.json({ count: templates.length, data: templates });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/templates/by-ids  — fetch by template_id list ─────────────────
app.post("/api/templates/by-ids", async (req, res) => {
  const { uri, database, collection, templateIds } = req.body;
  let client;
  try {
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    const ids = Array.isArray(templateIds) ? templateIds : templateIds.split(",").map(s => s.trim());
    const templates = await conn.collection.find({ template_id: { $in: ids } }).toArray();
    res.json({ count: templates.length, data: templates });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/templates/search-by-name  — autocomplete search by name ───────
app.post("/api/templates/search-by-name", async (req, res) => {
  const { uri, database, collection, searchText, limit } = req.body;
  let client;
  try {
    if (!searchText || !searchText.trim()) return res.json({ count: 0, data: [] });
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    // Escape special regex chars, then replace spaces with .* for flexible matching
    const escaped = searchText.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = escaped.replace(/\s+/g, ".*");

    // Support searching by template_id (numeric or comma-separated) or by name
    const trimmed = searchText.trim();
    const looksLikeIds = /^[\d\s,]+$/.test(trimmed);
    let query;
    if (looksLikeIds) {
      const ids = trimmed.split(/[\s,]+/).filter(Boolean);
      query = { $or: [{ template_id: { $in: ids } }, { name: { $regex: pattern, $options: "i" } }] };
    } else {
      query = { $or: [{ name: { $regex: pattern, $options: "i" } }, { template_id: { $regex: pattern, $options: "i" } }, { purpose: { $regex: pattern, $options: "i" } }] };
    }
    const maxResults = Math.min(Number(limit) || 50, 200);

    const templates = await conn.collection
      .find(query, { projection: { template_id: 1, name: 1, purpose: 1, care_type: 1, category: 1, lob: 1, oldFormId: 1, fuid: 1, version: 1, co: 1, parentTemplateId: 1 } })
      .limit(maxResults)
      .toArray();

    const formatted = templates.map(t => ({
      _id: t._id,
      template_id: t.template_id || "",
      name: t.name || "",
      purpose: t.purpose || "",
      care_type: t.care_type || "",
      category: t.category,
      lob: Array.isArray(t.lob) ? t.lob.join(", ") : t.lob || "",
      oldFormId: t.oldFormId || "",
      fuid: t.fuid || "",
      version: t.version || "1.0",
      parentTemplateId: t.parentTemplateId || "",
      componentCount: Array.isArray(t.co) ? t.co.length : 0
    }));

    res.json({ count: formatted.length, data: formatted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/templates/by-category  — fetch by category / filters ──────────
app.post("/api/templates/by-category", async (req, res) => {
  const { uri, database, collection, category, careType, isTest, purpose, componentCid, componentVer, customFields } = req.body;
  let client;
  try {
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    const query = {};
    if (category !== undefined && category !== "") query.category = Number(category);
    if (careType) query.care_type = careType;
    if (isTest === false || isTest === "false") query.isTest = { $ne: true };
    if (purpose) query.purpose = { $regex: purpose, $options: "i" };
    if (componentCid) query["co.cid"] = componentCid;
    if (componentVer) query["co.ver"] = componentVer;

    // Custom field filters
    if (Array.isArray(customFields)) {
      customFields.forEach(cf => {
        if (!cf.field || cf.value === undefined || cf.value === "") return;
        const field = cf.field.trim();
        const val = cf.value.trim();
        const op = cf.operator || "eq";
        switch (op) {
          case "eq": query[field] = isNaN(val) ? val : Number(val); break;
          case "ne": query[field] = { $ne: isNaN(val) ? val : Number(val) }; break;
          case "regex": query[field] = { $regex: val, $options: "i" }; break;
          case "gt": query[field] = { $gt: isNaN(val) ? val : Number(val) }; break;
          case "gte": query[field] = { $gte: isNaN(val) ? val : Number(val) }; break;
          case "lt": query[field] = { $lt: isNaN(val) ? val : Number(val) }; break;
          case "lte": query[field] = { $lte: isNaN(val) ? val : Number(val) }; break;
          case "exists": query[field] = { $exists: val === "true" }; break;
          case "in": query[field] = { $in: val.split(",").map(v => v.trim()) }; break;
          default: query[field] = val;
        }
      });
    }

    const templates = await conn.collection.find(query).toArray();

    // Collect custom field paths to include in output
    const extraPaths = Array.isArray(customFields) ? customFields.filter(cf => cf.field && cf.showInResult).map(cf => cf.field.trim()) : [];

    const formatted = templates.map(t => {
      const row = {
        _id: t._id,
        template_id: t.template_id || "",
        name: t.name || "",
        purpose: t.purpose || "",
        care_type: t.care_type || "",
        category: t.category,
        lob: Array.isArray(t.lob) ? t.lob.join(", ") : t.lob || "",
        oldFormId: t.oldFormId || "",
        componentCount: Array.isArray(t.co) ? t.co.length : 0
      };
      // Resolve nested field paths like "co.init" or "meta.version"
      extraPaths.forEach(path => {
        const val = path.split(".").reduce((obj, key) => {
          if (obj === null || obj === undefined) return undefined;
          if (Array.isArray(obj)) return obj.map(item => item?.[key]);
          return obj[key];
        }, t);
        row[path] = val !== undefined ? (typeof val === "object" ? JSON.stringify(val) : val) : "";
      });
      return row;
    });

    res.json({ count: formatted.length, data: formatted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/templates/components  — extract components from templates ─────
app.post("/api/templates/components", async (req, res) => {
  const { uri, database, collection, templateIds } = req.body;
  let client;
  try {
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    const ids = Array.isArray(templateIds) ? templateIds : templateIds.split(",").map(s => s.trim());
    const templates = await conn.collection.find({ template_id: { $in: ids } }).toArray();

    // Unique components
    const compMap = new Map();
    templates.forEach(t => {
      const tid = String(t.template_id);
      if (!Array.isArray(t.co)) return;
      t.co.forEach(c => {
        if (!c.cid || !c.ver) return;
        const key = `${c.cid}::${c.ver}::${c.lib || ""}`;
        if (!compMap.has(key)) {
          compMap.set(key, { cid: c.cid, ver: c.ver, lib: c.lib || "", usedBy: new Set() });
        }
        compMap.get(key).usedBy.add(tid);
      });
    });

    const components = [...compMap.values()].map(item => ({
      cid: item.cid,
      ver: item.ver,
      lib: item.lib,
      usedBy: [...item.usedBy]
    }));

    res.json({ templateCount: templates.length, componentCount: components.length, data: components });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── GET /api/template/:id  — single template full detail ───────────────────
app.get("/api/template/:id", async (req, res) => {
  let client;
  try {
    const conn = await getConnection(req.query.uri, req.query.database, req.query.collection);
    client = conn.client;
    const template = await conn.collection.findOne({ template_id: req.params.id });
    if (!template) return res.status(404).json({ error: "Template not found" });
    res.json(template);
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/templates/stats  — aggregate stats ───────────────────────────
app.post("/api/templates/stats", async (req, res) => {
  const { uri, database, collection } = req.body;
  let client;
  try {
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    const [totalCount, categoryStats, careTypeStats] = await Promise.all([
      conn.collection.countDocuments({}),
      conn.collection.aggregate([
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]).toArray(),
      conn.collection.aggregate([
        { $group: { _id: "$care_type", count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]).toArray()
    ]);

    res.json({
      total: totalCount,
      byCategory: categoryStats.map(s => ({ category: s._id, count: s.count })),
      byCareType: careTypeStats.map(s => ({ careType: s._id || "N/A", count: s.count }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── Mongo Shell Stringify (matches TemplateFetch.js format) ──────────────────
function formatISOWithOffset(date) {
  return date.toISOString().replace("Z", "+0000");
}

function mongoShellStringify(obj, indent = 2, depth = 0) {
  const pad = " ".repeat(depth * indent);
  const nextPad = " ".repeat((depth + 1) * indent);

  if (obj === null) return "null";
  if (obj instanceof ObjectId) return `ObjectId("${obj.toHexString()}")`;
  if (obj instanceof Date) return `ISODate("${formatISOWithOffset(obj)}")`;
  if (typeof obj === "number" && Number.isInteger(obj)) return `NumberInt(${obj})`;
  if (typeof obj === "string") return `"${obj.replace(/"/g, '\\"')}"`;
  if (typeof obj === "boolean") return obj.toString();

  if (Array.isArray(obj)) {
    if (!obj.length) return "[]";
    return `[\n${obj
      .map(v => `${nextPad}${mongoShellStringify(v, indent, depth + 1)}`)
      .join(",\n")}\n${pad}]`;
  }

  if (typeof obj === "object") {
    const entries = Object.entries(obj);
    if (!entries.length) return "{}";
    return `{\n${entries
      .map(([k, v]) => `${nextPad}"${k}" : ${mongoShellStringify(v, indent, depth + 1)}`)
      .join(",\n")}\n${pad}}`;
  }

  return "null";
}

// ─── POST /api/templates/export-files  — export as mongo shell .txt files ────
app.post("/api/templates/export-files", async (req, res) => {
  const { uri, database, collection, templateIds, outputDir, collectionTarget } = req.body;
  let client;
  try {
    if (!outputDir) return res.status(400).json({ error: "outputDir is required" });
    if (!templateIds || !templateIds.length) return res.status(400).json({ error: "templateIds are required" });

    const ids = Array.isArray(templateIds) ? templateIds : templateIds.split(",").map(s => s.trim()).filter(Boolean);
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    const templates = await conn.collection.find({
      template_id: { $in: ids }
    }).toArray();

    if (!templates.length) {
      return res.json({ success: false, message: "No templates found", exported: 0 });
    }

    // Ensure output folder exists
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const targetCol = collectionTarget || collection || DEFAULT_COLLECTION;
    const exportedFiles = [];

    for (const template of templates) {
      const objectId = template._id;
      const mongoDoc = mongoShellStringify(template);

      const updateScript = `db.${targetCol}.update(
  { "_id" : ObjectId("${objectId.toHexString()}") },
  { $set : ${mongoDoc} },
  { upsert : true }
);`;

      const fileName = `${template.template_id || objectId.toHexString()}.txt`;
      const filePath = path.join(outputDir, fileName);

      fs.writeFileSync(filePath, updateScript, "utf8");
      exportedFiles.push({ templateId: template.template_id, name: template.name, file: fileName });
    }

    res.json({
      success: true,
      exported: exportedFiles.length,
      outputDir,
      files: exportedFiles
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── GET /api/templates/export-files/preview  — preview mongo shell output ───
app.post("/api/templates/export-files/preview", async (req, res) => {
  const { uri, database, collection, templateId } = req.body;
  let client;
  try {
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    const template = await conn.collection.findOne({ template_id: templateId });
    if (!template) return res.status(404).json({ error: "Template not found" });

    const objectId = template._id;
    const mongoDoc = mongoShellStringify(template);
    const targetCol = collection || DEFAULT_COLLECTION;

    const updateScript = `db.${targetCol}.update(
  { "_id" : ObjectId("${objectId.toHexString()}") },
  { $set : ${mongoDoc} },
  { upsert : true }
);`;

    res.json({ templateId: template.template_id, name: template.name, script: updateScript });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── Flatten helper ──────────────────────────────────────────────────────────
function flattenObject(obj, prefix = "", result = {}) {
  if (obj === null || obj === undefined) {
    result[prefix] = obj;
    return result;
  }
  if (Array.isArray(obj)) {
    if (obj.length === 0) {
      result[prefix] = "[]";
    } else {
      obj.forEach((item, i) => {
        flattenObject(item, prefix ? `${prefix}[${i}]` : `[${i}]`, result);
      });
    }
    return result;
  }
  if (typeof obj === "object") {
    const keys = Object.keys(obj);
    if (keys.length === 0) {
      result[prefix] = "{}";
    } else {
      keys.forEach(k => {
        flattenObject(obj[k], prefix ? `${prefix}.${k}` : k, result);
      });
    }
    return result;
  }
  result[prefix] = obj;
  return result;
}

// ─── POST /api/tools/json-extract-keys  — extract keys from JSON ─────────────
app.post("/api/tools/json-extract-keys", (req, res) => {
  try {
    const { jsonData, flatten } = req.body;
    if (!jsonData) return res.status(400).json({ error: "jsonData is required" });

    let parsed;
    if (typeof jsonData === "string") {
      parsed = JSON.parse(jsonData);
    } else {
      parsed = jsonData;
    }

    const arr = Array.isArray(parsed) ? parsed : [parsed];
    if (!arr.length) return res.json({ keys: [], sampleRow: {} });

    if (flatten) {
      // Flatten all objects and collect unique dot-notation keys
      const keySet = new Set();
      const flatSample = flattenObject(arr[0]);
      arr.forEach(obj => {
        if (obj && typeof obj === "object") {
          const flat = flattenObject(obj);
          Object.keys(flat).forEach(k => keySet.add(k));
        }
      });
      const keys = [...keySet];
      res.json({ keys, sampleRow: flatSample, totalRows: arr.length, flattened: true });
    } else {
      // Collect all unique keys across all objects (flat top-level)
      const keySet = new Set();
      const arrayObjectFieldMeta = {};

      function mergeAllKeys(path, allKeys) {
        if (!arrayObjectFieldMeta[path]) {
          arrayObjectFieldMeta[path] = allKeys;
        } else {
          const merged = new Set([...arrayObjectFieldMeta[path], ...allKeys]);
          arrayObjectFieldMeta[path] = [...merged];
        }
      }

      function scanObjectForArrayMeta(obj, prefix = "") {
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;

        Object.entries(obj).forEach(([key, value]) => {
          const path = prefix ? `${prefix}.${key}` : key;

          if (Array.isArray(value)) {
            const objectItems = value.filter(item => item && typeof item === "object" && !Array.isArray(item));
            if (!objectItems.length) return;

            const keySet = new Set();
            objectItems.forEach(item => {
              Object.keys(item).forEach(childKey => keySet.add(childKey));
            });
            const allKeys = [...keySet];
            mergeAllKeys(path, allKeys);

            // Recursively inspect each object item for deeper array-of-objects.
            objectItems.forEach(item => scanObjectForArrayMeta(item, path));
            return;
          }

          if (value && typeof value === "object" && !Array.isArray(value)) {
            scanObjectForArrayMeta(value, path);
          }
        });
      }

      arr.forEach(obj => {
        if (!obj || typeof obj !== "object") return;
        Object.keys(obj).forEach(k => keySet.add(k));
        scanObjectForArrayMeta(obj);
      });
      const keys = [...keySet];
      const sampleRow = arr[0];
      res.json({
        keys,
        sampleRow,
        totalRows: arr.length,
        flattened: false,
        arrayObjectFieldMeta,
      });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/tools/json-to-table  — transform JSON with renames ────────────
app.post("/api/tools/json-to-table", (req, res) => {
  try {
    const { jsonData, columnMap, nestedArraySelections } = req.body;
    // columnMap: { originalKey: { include: true, rename: "New Name" } }

    if (!jsonData) return res.status(400).json({ error: "jsonData is required" });

    let parsed;
    if (typeof jsonData === "string") {
      parsed = JSON.parse(jsonData);
    } else {
      parsed = jsonData;
    }

    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const map = columnMap || {};

    const isFlattened = req.body.flatten === true;
    const nestedSelections = nestedArraySelections && typeof nestedArraySelections === "object" ? nestedArraySelections : {};

    function toFlatCellValue(value) {
      if (value === undefined || value === null) return "";
      if (typeof value !== "object") return String(value);
      if (Array.isArray(value)) {
        return value.map(v => toFlatCellValue(v)).join(" | ");
      }
      const flat = flattenObject(value);
      return Object.entries(flat)
        .map(([k, v]) => `${k}=${v === undefined || v === null ? "" : String(v)}`)
        .join("; ");
    }

    function mergeRowFragments(baseFragments, addFragments) {
      const merged = [];
      baseFragments.forEach(base => {
        addFragments.forEach(add => {
          merged.push({ ...base, ...add });
        });
      });
      return merged;
    }

    function getSelectionForArrayPath(arrayPath, objectItems) {
      const configured = nestedSelections[arrayPath];
      if (configured && Array.isArray(configured.keys) && configured.keys.length) {
        return configured.keys;
      }
      const keySet = new Set();
      objectItems.forEach(item => {
        Object.keys(item || {}).forEach(k => keySet.add(k));
      });
      return [...keySet];
    }

    function getRenameForArrayPath(arrayPath, childKey) {
      return nestedSelections[arrayPath]?.renames?.[childKey] || childKey;
    }

    function expandNodeToFragments(value, outputPrefix, sourcePath) {
      if (value === undefined || value === null) return [{ [outputPrefix]: "" }];

      if (Array.isArray(value)) {
        const objectItems = value.filter(item => item && typeof item === "object" && !Array.isArray(item));
        if (!objectItems.length) {
          return [{ [outputPrefix]: toFlatCellValue(value) }];
        }

        const selectedKeys = getSelectionForArrayPath(sourcePath, objectItems);
        if (!selectedKeys.length) return [{ [outputPrefix]: "" }];

        // Array of objects => one (or more) output row fragments per item.
        const fragments = [];
        objectItems.forEach(item => {
          let itemFragments = [{}];
          selectedKeys.forEach(childKey => {
            const childVal = item?.[childKey];
            const childOutputPrefix = `${outputPrefix}.${getRenameForArrayPath(sourcePath, childKey)}`;
            const childSourcePath = `${sourcePath}.${childKey}`;
            const childFragments = expandNodeToFragments(childVal, childOutputPrefix, childSourcePath);
            itemFragments = mergeRowFragments(itemFragments, childFragments);
          });
          if (!Object.keys(item).length) {
            itemFragments = [{ [outputPrefix]: "" }];
          }
          fragments.push(...itemFragments);
        });
        return fragments.length ? fragments : [{ [outputPrefix]: "" }];
      }

      if (typeof value === "object") {
        const entries = Object.entries(value);
        if (!entries.length) return [{ [outputPrefix]: "" }];
        let fragments = [{}];
        entries.forEach(([childKey, childVal]) => {
          const childPrefix = `${outputPrefix}.${childKey}`;
          const childSourcePath = `${sourcePath}.${childKey}`;
          const childFragments = expandNodeToFragments(childVal, childPrefix, childSourcePath);
          fragments = mergeRowFragments(fragments, childFragments);
        });
        return fragments;
      }

      return [{ [outputPrefix]: String(value) }];
    }

    const rows = [];
    const rowGroups = [];
    const parentColumns = new Set();

    arr.forEach((obj, groupIndex) => {
      const source = isFlattened ? flattenObject(obj) : obj;
      const baseRow = {};
      const arrayExpansions = [];

      Object.entries(map).forEach(([origKey, config]) => {
        if (config.include === false) return;

        const selectedArrayKeys = Array.isArray(config.arrayKeys) ? config.arrayKeys : [];
        const sourceVal = source[origKey];
        const isArrayObjectField =
          !isFlattened &&
          Array.isArray(sourceVal) &&
          selectedArrayKeys.length > 0;

        if (isArrayObjectField) {
          const parentLabel = config.rename || origKey;
          arrayExpansions.push({
            origKey,
            parentLabel,
            arrayItems: sourceVal.filter(item => item && typeof item === "object" && !Array.isArray(item)),
            selectedArrayKeys,
            arrayKeyRenames: config.arrayKeyRenames || {},
          });
          return;
        }

        const colName = config.rename || origKey;
        const val = toFlatCellValue(sourceVal);
        baseRow[colName] = val;
      });

      let expandedRows = [{ ...baseRow }];

      arrayExpansions.forEach(exp => {
        const items = exp.arrayItems.length ? exp.arrayItems : [{}];
        const nextRows = [];
        expandedRows.forEach(existingRow => {
          items.forEach(item => {
            let fragments = [{}];
            exp.selectedArrayKeys.forEach(childKey => {
              const finalCol = exp.arrayKeyRenames?.[childKey] || `${exp.parentLabel}.${childKey}`;
              const sourcePath = `${exp.origKey}.${childKey}`;
              const childFragments = expandNodeToFragments(item?.[childKey], finalCol, sourcePath);
              fragments = mergeRowFragments(fragments, childFragments);
            });
            fragments.forEach(fragment => {
              nextRows.push({ ...existingRow, ...fragment });
            });
          });
        });
        expandedRows = nextRows;
      });

      Object.keys(baseRow).forEach(col => parentColumns.add(col));

      expandedRows.forEach(row => {
        rows.push(row);
        rowGroups.push(groupIndex);
      });
    });

    res.json({ rows, count: rows.length, rowGroups, parentColumns: [...parentColumns] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/tools/linked-templates  — generate linked templates array ─────
app.post("/api/tools/linked-templates", async (req, res) => {
  const { uri, database, collection, category, includeOldFormId, templateIds, customQuery } = req.body;
  let client;
  try {
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    let query = {};
    if (customQuery) {
      // Custom query takes highest priority
      query = typeof customQuery === "string" ? JSON.parse(customQuery) : customQuery;
    } else if (templateIds && templateIds.length) {
      // Template IDs filter
      const ids = Array.isArray(templateIds) ? templateIds : templateIds.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
      query.template_id = { $in: ids };
    } else if (category !== undefined && category !== "") {
      query.category = Number(category);
    }

    const templates = await conn.collection.find(query).toArray();

    const formatted = templates.map(t => {
      const obj = {
        purpose: t.purpose || "",
        docDesc: t.oldFormId ? `${t.name || ""} (${t.oldFormId})` : (t.name || ""),
        templateId: String(t.template_id || ""),
        instancemode: 1,
      };
      if (includeOldFormId) obj.VN_ID = t.oldFormId || "";
      return obj;
    });

    // Mongo shell format
    const mongoText = formatted.map(obj => {
      const lines = Object.entries(obj).map(([k, v]) => {
        if (k === "instancemode") return `  "${k}": NumberInt(${v})`;
        return `  "${k}": "${v}"`;
      });
      return `{\n${lines.join(",\n")}\n}`;
    }).join(",\n");

    const fileContent = `[\n${mongoText}\n]`;

    res.json({
      count: formatted.length,
      data: formatted,
      mongoShellOutput: fileContent,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/tools/rule-keys  — extract rule keys from rules JSON ──────────
app.post("/api/tools/rule-keys", (req, res) => {
  try {
    const { rulesJson } = req.body;
    if (!rulesJson) return res.status(400).json({ error: "rulesJson is required" });

    let parsed;
    if (typeof rulesJson === "string") {
      parsed = JSON.parse(rulesJson);
    } else {
      parsed = rulesJson;
    }

    const keys = Object.keys(parsed);

    // Extract structured info from each rule
    const ruleDetails = keys.map(key => {
      const rule = parsed[key];
      const hasAction = !!(rule && rule.action);
      const evalType = rule && rule.eval && rule.eval[0] ? rule.eval[0] : "";
      const message = hasAction && rule.action.print ? rule.action.print.message || "" : "";
      const printType = hasAction && rule.action.print ? rule.action.print.printType || "" : "";
      return { ruleKey: key, evalType, hasAction, message, printType };
    });

    res.json({ count: keys.length, keys, details: ruleDetails });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/tools/component-data-by-keyspace  — fetch component data object ─
app.post("/api/tools/component-data-by-keyspace", async (req, res) => {
  const { uri, keyspaceId, orgId, componentName, componentLib, componentVer } = req.body;
  let client;
  try {
    if (!keyspaceId || !String(keyspaceId).trim()) {
      return res.status(400).json({ error: "keyspaceId is required" });
    }
    if (!orgId || !String(orgId).trim()) {
      return res.status(400).json({ error: "orgId is required" });
    }
    if (!componentName || !String(componentName).trim()) {
      return res.status(400).json({ error: "componentName is required" });
    }

    const lib = String(componentLib || "clskldcmn").trim();
    const ver = String(componentVer || "1_0").trim();
    const trimmedKeyspaceId = String(keyspaceId).trim();
    const trimmedOrgId = String(orgId).trim();
    const dbName = `wrk-cdp_docs_ds-${trimmedOrgId}`;
    const collectionName = "knd_form";
    const collectionKey = `${trimmedKeyspaceId}.${lib}_${String(componentName).trim()}_${ver}`;

    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();

    const docs = await client
      .db(dbName)
      .collection(collectionName)
      .find({ keyspace_id: trimmedKeyspaceId })
      .sort({ _id: -1 })
      .limit(25)
      .toArray();

    if (!docs.length) {
      return res.status(404).json({
        error: `No documents found in ${dbName}.${collectionName} for keyspace_id ${trimmedKeyspaceId}`,
      });
    }

    function findComponentNode(obj, expectedKey) {
      if (!obj || typeof obj !== "object") return null;

      const objectMatches =
        (obj.n === "co" && obj.k === expectedKey && obj.d && typeof obj.d === "object") ||
        (obj.d && typeof obj.d === "object" && obj.d.CollectionKey === expectedKey);
      if (objectMatches) return obj;

      if (Array.isArray(obj)) {
        for (const item of obj) {
          const match = findComponentNode(item, expectedKey);
          if (match) return match;
        }
        return null;
      }

      for (const value of Object.values(obj)) {
        const match = findComponentNode(value, expectedKey);
        if (match) return match;
      }
      return null;
    }

    let matchedNode = null;
    for (const doc of docs) {
      matchedNode = findComponentNode(doc, collectionKey);
      if (matchedNode) break;
    }

    if (!matchedNode || !matchedNode.d || typeof matchedNode.d !== "object") {
      return res.status(404).json({
        error: `Component data not found for CollectionKey ${collectionKey}`,
      });
    }

    const cleaned = { ...matchedNode.d };
    delete cleaned.ts;
    delete cleaned.CollectionKey;
    delete cleaned.linkedTemplates;

    return res.json({
      success: true,
      dbName,
      collection: collectionName,
      collectionKey,
      data: cleaned,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// MONGO WRITE OPERATIONS
// ═══════════════════════════════════════════════════════════════════════════════

// ─── POST /api/mongo/update-fields  — update specific fields on a document ───
app.post("/api/mongo/update-fields", async (req, res) => {
  const { uri, database, collection, filter, updateFields, upsert } = req.body;
  let client;
  try {
    if (!filter) return res.status(400).json({ error: "filter is required" });
    if (!updateFields || !Object.keys(updateFields).length)
      return res.status(400).json({ error: "updateFields is required" });

    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    let parsedFilter = typeof filter === "string" ? JSON.parse(filter) : filter;
    // Support ObjectId in _id
    if (parsedFilter._id && typeof parsedFilter._id === "string" && /^[a-f\d]{24}$/i.test(parsedFilter._id)) {
      parsedFilter._id = new ObjectId(parsedFilter._id);
    }

    let parsedUpdate = typeof updateFields === "string" ? JSON.parse(updateFields) : updateFields;

    const result = await conn.collection.updateMany(
      parsedFilter,
      { $set: parsedUpdate },
      { upsert: !!upsert }
    );

    res.json({
      success: true,
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
      upsertedCount: result.upsertedCount || 0,
      upsertedId: result.upsertedId || null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/mongo/add-fields  — add new fields to matching documents ──────
app.post("/api/mongo/add-fields", async (req, res) => {
  const { uri, database, collection, filter, newFields } = req.body;
  let client;
  try {
    if (!filter) return res.status(400).json({ error: "filter is required" });
    if (!newFields || !Object.keys(newFields).length)
      return res.status(400).json({ error: "newFields is required" });

    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    let parsedFilter = typeof filter === "string" ? JSON.parse(filter) : filter;
    if (parsedFilter._id && typeof parsedFilter._id === "string" && /^[a-f\d]{24}$/i.test(parsedFilter._id)) {
      parsedFilter._id = new ObjectId(parsedFilter._id);
    }

    let parsedFields = typeof newFields === "string" ? JSON.parse(newFields) : newFields;

    const result = await conn.collection.updateMany(
      parsedFilter,
      { $set: parsedFields }
    );

    res.json({
      success: true,
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/mongo/remove-fields  — unset fields from matching documents ───
app.post("/api/mongo/remove-fields", async (req, res) => {
  const { uri, database, collection, filter, fieldNames } = req.body;
  let client;
  try {
    if (!filter) return res.status(400).json({ error: "filter is required" });
    if (!fieldNames || !fieldNames.length)
      return res.status(400).json({ error: "fieldNames array is required" });

    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    let parsedFilter = typeof filter === "string" ? JSON.parse(filter) : filter;
    if (parsedFilter._id && typeof parsedFilter._id === "string" && /^[a-f\d]{24}$/i.test(parsedFilter._id)) {
      parsedFilter._id = new ObjectId(parsedFilter._id);
    }

    const unsetObj = {};
    fieldNames.forEach(f => { unsetObj[f] = ""; });

    const result = await conn.collection.updateMany(parsedFilter, { $unset: unsetObj });

    res.json({
      success: true,
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/mongo/insert  — insert one or many documents ─────────────────
app.post("/api/mongo/insert", async (req, res) => {
  const { uri, database, collection, documents } = req.body;
  let client;
  try {
    if (!documents) return res.status(400).json({ error: "documents is required" });

    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    let docs = typeof documents === "string" ? JSON.parse(documents) : documents;
    if (!Array.isArray(docs)) docs = [docs];

    const result = await conn.collection.insertMany(docs);

    res.json({
      success: true,
      insertedCount: result.insertedCount,
      insertedIds: Object.values(result.insertedIds).map(id => id.toString()),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/mongo/delete  — delete documents ─────────────────────────────
app.post("/api/mongo/delete", async (req, res) => {
  const { uri, database, collection, filter, deleteOne } = req.body;
  let client;
  try {
    if (!filter) return res.status(400).json({ error: "filter is required" });

    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    let parsedFilter = typeof filter === "string" ? JSON.parse(filter) : filter;
    if (parsedFilter._id && typeof parsedFilter._id === "string" && /^[a-f\d]{24}$/i.test(parsedFilter._id)) {
      parsedFilter._id = new ObjectId(parsedFilter._id);
    }

    let result;
    if (deleteOne) {
      result = await conn.collection.deleteOne(parsedFilter);
    } else {
      result = await conn.collection.deleteMany(parsedFilter);
    }

    res.json({
      success: true,
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/mongo/raw-query  — execute a raw mongo operation ──────────────
app.post("/api/mongo/raw-query", async (req, res) => {
  const { uri, database, collection, operation, filter, update, document, options } = req.body;
  let client;
  try {
    if (!operation) return res.status(400).json({ error: "operation is required" });

    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    let parsedFilter = filter ? (typeof filter === "string" ? JSON.parse(filter) : filter) : {};
    let parsedUpdate = update ? (typeof update === "string" ? JSON.parse(update) : update) : {};
    let parsedDoc = document ? (typeof document === "string" ? JSON.parse(document) : document) : {};
    let parsedOpts = options ? (typeof options === "string" ? JSON.parse(options) : options) : {};

    // Handle ObjectId in filter
    if (parsedFilter._id && typeof parsedFilter._id === "string" && /^[a-f\d]{24}$/i.test(parsedFilter._id)) {
      parsedFilter._id = new ObjectId(parsedFilter._id);
    }

    let result;
    switch (operation.toLowerCase()) {
      case "findone":
        result = await conn.collection.findOne(parsedFilter);
        return res.json({ success: true, operation, data: result });

      case "find":
        result = await conn.collection.find(parsedFilter).limit(parsedOpts.limit || 50).toArray();
        return res.json({ success: true, operation, count: result.length, data: result });

      case "updateone":
        result = await conn.collection.updateOne(parsedFilter, parsedUpdate, parsedOpts);
        return res.json({ success: true, operation, matchedCount: result.matchedCount, modifiedCount: result.modifiedCount, upsertedId: result.upsertedId || null });

      case "updatemany":
        result = await conn.collection.updateMany(parsedFilter, parsedUpdate, parsedOpts);
        return res.json({ success: true, operation, matchedCount: result.matchedCount, modifiedCount: result.modifiedCount, upsertedCount: result.upsertedCount || 0 });

      case "insertone":
        result = await conn.collection.insertOne(parsedDoc);
        return res.json({ success: true, operation, insertedId: result.insertedId.toString() });

      case "insertmany": {
        let docs = Array.isArray(parsedDoc) ? parsedDoc : [parsedDoc];
        result = await conn.collection.insertMany(docs);
        return res.json({ success: true, operation, insertedCount: result.insertedCount });
      }

      case "deleteone":
        result = await conn.collection.deleteOne(parsedFilter);
        return res.json({ success: true, operation, deletedCount: result.deletedCount });

      case "deletemany":
        result = await conn.collection.deleteMany(parsedFilter);
        return res.json({ success: true, operation, deletedCount: result.deletedCount });

      case "count":
        result = await conn.collection.countDocuments(parsedFilter);
        return res.json({ success: true, operation, count: result });

      case "distinct": {
        const field = parsedOpts.field || "";
        result = await conn.collection.distinct(field, parsedFilter);
        return res.json({ success: true, operation, field, count: result.length, values: result });
      }

      case "replaceone":
        result = await conn.collection.replaceOne(parsedFilter, parsedDoc, parsedOpts);
        return res.json({ success: true, operation, matchedCount: result.matchedCount, modifiedCount: result.modifiedCount });

      default:
        return res.status(400).json({ error: `Unsupported operation: ${operation}` });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/mongo/find-preview  — preview docs matching a filter ──────────
app.post("/api/mongo/find-preview", async (req, res) => {
  const { uri, database, collection, filter, limit } = req.body;
  let client;
  try {
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    let parsedFilter = filter ? (typeof filter === "string" ? JSON.parse(filter) : filter) : {};
    if (parsedFilter._id && typeof parsedFilter._id === "string" && /^[a-f\d]{24}$/i.test(parsedFilter._id)) {
      parsedFilter._id = new ObjectId(parsedFilter._id);
    }

    const docs = await conn.collection.find(parsedFilter).limit(limit || 10).toArray();
    const total = await conn.collection.countDocuments(parsedFilter);

    res.json({ count: docs.length, total, data: docs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// PREDEFINED QUERIES — execute complex saved queries with user-supplied params
// ═══════════════════════════════════════════════════════════════════════════════

app.post("/api/predefined/execute", async (req, res) => {
  const { uri, database, collection, operations } = req.body;
  // operations is an array of { type, filter, update, options, document }
  // Each is already a fully-formed JSON object (substituted on the frontend).
  let client;
  try {
    if (!operations || !operations.length)
      return res.status(400).json({ error: "operations array is required" });

    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    const results = [];

    for (const op of operations) {
      let parsedFilter = op.filter ? (typeof op.filter === "string" ? JSON.parse(op.filter) : op.filter) : {};
      let parsedUpdate = op.update ? (typeof op.update === "string" ? JSON.parse(op.update) : op.update) : {};
      let parsedDoc = op.document ? (typeof op.document === "string" ? JSON.parse(op.document) : op.document) : {};
      let parsedOpts = op.options ? (typeof op.options === "string" ? JSON.parse(op.options) : op.options) : {};

      // Handle ObjectId strings in filter._id
      if (parsedFilter._id && typeof parsedFilter._id === "string" && /^[a-f\d]{24}$/i.test(parsedFilter._id)) {
        parsedFilter._id = new ObjectId(parsedFilter._id);
      }

      // Handle ObjectId() wrapper pattern in filter._id
      if (parsedFilter._id && typeof parsedFilter._id === "object" && parsedFilter._id.$oid) {
        parsedFilter._id = new ObjectId(parsedFilter._id.$oid);
      }

      const type = (op.type || "").toLowerCase();
      let result;

      switch (type) {
        case "find": {
          let cursor = conn.collection.find(parsedFilter);
          if (parsedOpts.projection) cursor = cursor.project(parsedOpts.projection);
          if (parsedOpts.sort) cursor = cursor.sort(parsedOpts.sort);
          cursor = cursor.limit(parsedOpts.limit || 50);
          result = await cursor.toArray();
          results.push({ type, count: result.length, data: result });
          break;
        }
        case "findone":
          result = await conn.collection.findOne(parsedFilter);
          results.push({ type, data: result });
          break;
        case "updateone":
          result = await conn.collection.updateOne(parsedFilter, parsedUpdate, parsedOpts);
          results.push({ type, matchedCount: result.matchedCount, modifiedCount: result.modifiedCount });
          break;
        case "updatemany":
          result = await conn.collection.updateMany(parsedFilter, parsedUpdate, parsedOpts);
          results.push({ type, matchedCount: result.matchedCount, modifiedCount: result.modifiedCount });
          break;
        case "insertone":
          result = await conn.collection.insertOne(parsedDoc);
          results.push({ type, insertedId: result.insertedId.toString() });
          break;
        case "insertmany": {
          let docs = Array.isArray(parsedDoc) ? parsedDoc : [parsedDoc];
          result = await conn.collection.insertMany(docs);
          results.push({ type, insertedCount: result.insertedCount });
          break;
        }
        case "deleteone":
          result = await conn.collection.deleteOne(parsedFilter);
          results.push({ type, deletedCount: result.deletedCount });
          break;
        case "deletemany":
          result = await conn.collection.deleteMany(parsedFilter);
          results.push({ type, deletedCount: result.deletedCount });
          break;
        case "aggregate":
          result = await conn.collection.aggregate(Array.isArray(parsedFilter) ? parsedFilter : [parsedFilter]).toArray();
          results.push({ type, count: result.length, data: result });
          break;
        case "foreachupdate": {
          // Find docs, apply a JS-like transform, then updateOne each
          // op.forEach: { field, match, transform }
          const docs = await conn.collection.find(parsedFilter).toArray();
          let modified = 0;
          for (const doc of docs) {
            let changed = false;
            if (op.forEach && op.forEach.type === "edeps-append") {
              // For each doc, check components, then modify edeps
              const coMatch = op.forEach.coMatch || {};
              const edepsField = op.forEach.edepsField || "edeps";
              const edepsMatch = op.forEach.edepsMatch || {};
              const appendField = op.forEach.appendField || "data";
              const appendValue = op.forEach.appendValue || "";
              const hasComponent = (doc.co || []).some(c => {
                return Object.entries(coMatch).every(([k, v]) => c[k] === v);
              });
              if (hasComponent && doc[edepsField]) {
                doc[edepsField].forEach(dep => {
                  const matches = Object.entries(edepsMatch).every(([k, v]) => dep[k] === v);
                  if (matches && dep[appendField] && !dep[appendField].includes(appendValue)) {
                    dep[appendField] += "," + appendValue;
                    changed = true;
                  }
                });
              }
              if (changed) {
                await conn.collection.updateOne({ _id: doc._id }, { $set: { [edepsField]: doc[edepsField] } });
                modified++;
              }
            }
          }
          results.push({ type: "foreachUpdate", matchedCount: docs.length, modifiedCount: modified });
          break;
        }
        default:
          results.push({ type, error: `Unsupported operation: ${type}` });
      }
    }

    res.json({ success: true, results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/export/google-sheet  — export JSON rows to Google Sheet ───────
app.post("/api/export/google-sheet", async (req, res) => {
  const { spreadsheetId, sheetName, rows, createNew, mergeInstructions, values, rowCount } = req.body;
  try {
    if ((!rows || !rows.length) && (!values || !values.length)) {
      return res.status(400).json({ error: "No rows/values provided" });
    }

    if (!fs.existsSync(GSHEET_KEY_FILE)) {
      return res.status(500).json({ error: `Service account key not found at ${GSHEET_KEY_FILE}` });
    }

    const auth = new google.auth.GoogleAuth({
      keyFile: GSHEET_KEY_FILE,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    const sheets = google.sheets({ version: "v4", auth });

    let targetSheetId = spreadsheetId;
    let targetSheetName = sheetName || "Sheet1";

    // Create a new spreadsheet if requested or no spreadsheetId provided
    if (createNew || !spreadsheetId) {
      const title = sheetName || `MongoOp Export ${new Date().toLocaleDateString()}`;
      const created = await sheets.spreadsheets.create({
        requestBody: {
          properties: { title },
          sheets: [{ properties: { title: "Sheet1" } }],
        },
      });
      targetSheetId = created.data.spreadsheetId;
      targetSheetName = "Sheet1";
    } else {
      // If writing to existing sheet, clear it first
      try {
        await sheets.spreadsheets.values.clear({
          spreadsheetId: targetSheetId,
          range: `${targetSheetName}!A1:ZZ`,
        });
      } catch (clearErr) {
        // Sheet tab may not exist — try adding it
        try {
          await sheets.spreadsheets.batchUpdate({
            spreadsheetId: targetSheetId,
            requestBody: {
              requests: [{ addSheet: { properties: { title: targetSheetName } } }],
            },
          });
        } catch (addErr) {
          // Tab might already exist with different casing, ignore
        }
      }
    }

    let sheetValues = values;
    let headers = [];
    if (!sheetValues || !sheetValues.length) {
      // Flatten rows to 2D array: header + data
      headers = Object.keys(rows[0]);
      sheetValues = [
        headers,
        ...rows.map(row => headers.map(h => {
          const v = row[h];
          if (v === null || v === undefined) return "";
          if (typeof v === "object") return JSON.stringify(v);
          return v;
        })),
      ];
    } else {
      headers = (sheetValues[0] || []).map(v => String(v));
    }

    // Always clear any existing merges BEFORE writing values.
    // (Merged cells prevent the API from writing to non-top-left cells.)
    const sheetMeta = await sheets.spreadsheets.get({
      spreadsheetId: targetSheetId,
    });
    const targetSheet = (sheetMeta.data.sheets || []).find(
      s => s.properties?.title === targetSheetName
    );
    const sheetId = targetSheet?.properties?.sheetId;

    if (sheetId !== undefined) {
      const totalRows = sheetValues.length;
      const totalCols = (sheetValues[0] || []).length;
      if (totalRows > 0 && totalCols > 0) {
        try {
          await sheets.spreadsheets.batchUpdate({
            spreadsheetId: targetSheetId,
            requestBody: {
              requests: [
                {
                  unmergeCells: {
                    range: {
                      sheetId,
                      startRowIndex: 0,
                      endRowIndex: totalRows,
                      startColumnIndex: 0,
                      endColumnIndex: totalCols,
                    },
                  },
                },
              ],
            },
          });
        } catch (unmergeErr) {
          // Ignore if there are no merges to clear.
        }
      }
    }

    await sheets.spreadsheets.values.update({
      spreadsheetId: targetSheetId,
      range: `${targetSheetName}!A1`,
      valueInputOption: "RAW",
      requestBody: { values: sheetValues },
    });

    if (sheetId !== undefined) {
      // Apply optional merged cells for rowspan-like output.
      if (Array.isArray(mergeInstructions) && mergeInstructions.length) {
        const requests = [];
        const headerIndex = Object.fromEntries(headers.map((h, idx) => [h, idx]));

        mergeInstructions.forEach(inst => {
          // Preferred explicit coordinates (1-based, inclusive)
          if (
            Number.isFinite(Number(inst.startRow)) &&
            Number.isFinite(Number(inst.endRow)) &&
            Number.isFinite(Number(inst.startCol)) &&
            Number.isFinite(Number(inst.endCol))
          ) {
            const startRow = Number(inst.startRow);
            const endRow = Number(inst.endRow);
            const startCol = Number(inst.startCol);
            const endCol = Number(inst.endCol);
            if (endRow <= startRow && endCol <= startCol) return;
            requests.push({
              mergeCells: {
                range: {
                  sheetId,
                  startRowIndex: startRow - 1,
                  endRowIndex: endRow,
                  startColumnIndex: startCol - 1,
                  endColumnIndex: endCol,
                },
                mergeType: "MERGE_ALL",
              },
            });
            return;
          }

          // Backward-compatible format: by column name + data rows
          const colIdx = headerIndex[inst.column];
          const startRow = Number(inst.startRow);
          const endRow = Number(inst.endRow);
          if (colIdx === undefined || !Number.isFinite(startRow) || !Number.isFinite(endRow)) return;
          if (endRow <= startRow) return;
          requests.push({
            mergeCells: {
              range: {
                sheetId,
                startRowIndex: startRow,
                endRowIndex: endRow + 1, // end exclusive
                startColumnIndex: colIdx,
                endColumnIndex: colIdx + 1,
              },
              mergeType: "MERGE_ALL",
            },
          });
        });

        if (requests.length) {
          await sheets.spreadsheets.batchUpdate({
            spreadsheetId: targetSheetId,
            requestBody: { requests },
          });
        }
      }
    }

    const sheetUrl = `https://docs.google.com/spreadsheets/d/${targetSheetId}`;
    res.json({
      success: true,
      spreadsheetId: targetSheetId,
      sheetName: targetSheetName,
      url: sheetUrl,
      rowCount: Number.isFinite(Number(rowCount))
        ? Number(rowCount)
        : (rows?.length || Math.max((sheetValues?.length || 1) - 1, 0)),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/import/google-sheet  — read data from a Google Sheet ─────────
app.post("/api/import/google-sheet", async (req, res) => {
  const { spreadsheetId, sheetName, listOnly } = req.body;
  try {
    if (!spreadsheetId || !spreadsheetId.trim()) {
      return res.status(400).json({ error: "Spreadsheet ID is required" });
    }
    if (!fs.existsSync(GSHEET_KEY_FILE)) {
      return res.status(500).json({ error: `Service account key not found at ${GSHEET_KEY_FILE}` });
    }
    const auth = new google.auth.GoogleAuth({
      keyFile: GSHEET_KEY_FILE,
      scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
    });
    const sheets = google.sheets({ version: "v4", auth });

    // Get all sheet tab names
    const meta = await sheets.spreadsheets.get({ spreadsheetId: spreadsheetId.trim() });
    const allSheets = (meta.data.sheets || []).map(s => s.properties?.title).filter(Boolean);

    // listOnly: just return tab names, skip fetching cell data
    if (listOnly) {
      return res.json({ sheetNames: allSheets });
    }

    const targetSheet = sheetName?.trim() || allSheets[0] || "Sheet1";
    const result = await sheets.spreadsheets.values.get({
      spreadsheetId: spreadsheetId.trim(),
      range: `${targetSheet}!A1:ZZ`,
    });
    const values = result.data.values || [];
    res.json({ sheetNames: allSheets, activeSheet: targetSheet, values });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── MongoDB Explorer endpoints ──────────────────────────────────────────────

// List databases
app.post("/api/explorer/databases", async (req, res) => {
  const { uri } = req.body;
  let client;
  try {
    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();
    const admin = client.db().admin();
    const result = await admin.listDatabases();
    res.json({ databases: result.databases.map(d => ({ name: d.name, sizeOnDisk: d.sizeOnDisk })) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// List collections in a database
app.post("/api/explorer/collections", async (req, res) => {
  const { uri, database } = req.body;
  let client;
  try {
    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();
    const collections = await client.db(database).listCollections().toArray();
    res.json({ collections: collections.map(c => ({ name: c.name, type: c.type })) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// Find documents with query, projection, sort, skip, limit
app.post("/api/explorer/find", async (req, res) => {
  const { uri, database, collection, query, projection, sort, skip, limit } = req.body;
  let client;
  try {
    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();
    const col = client.db(database).collection(collection);

    let parsedQuery = {};
    if (query) {
      try { parsedQuery = JSON.parse(query); } catch (e) {
        return res.status(400).json({ error: `Invalid JSON in query filter: ${e.message}` });
      }
      // Convert $oid strings to ObjectId
      if (parsedQuery._id && typeof parsedQuery._id === "string") {
        try { parsedQuery._id = new ObjectId(parsedQuery._id); } catch {}
      }
      if (parsedQuery._id && parsedQuery._id.$oid) {
        try { parsedQuery._id = new ObjectId(parsedQuery._id.$oid); } catch {}
      }
    }

    let parsedProjection = undefined;
    if (projection) {
      try { parsedProjection = JSON.parse(projection); } catch {}
    }

    let parsedSort = { _id: -1 };
    if (sort) {
      try { parsedSort = JSON.parse(sort); } catch {}
    }

    const total = await col.countDocuments(parsedQuery);
    const docs = await col
      .find(parsedQuery, parsedProjection ? { projection: parsedProjection } : {})
      .sort(parsedSort)
      .skip(Number(skip) || 0)
      .limit(Math.min(Number(limit) || 50, 500))
      .toArray();

    res.json({ total, count: docs.length, data: docs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// Get single document by _id
app.post("/api/explorer/document", async (req, res) => {
  const { uri, database, collection, documentId } = req.body;
  let client;
  try {
    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();
    const col = client.db(database).collection(collection);
    let id;
    try { id = new ObjectId(documentId); } catch { id = documentId; }
    const doc = await col.findOne({ _id: id });
    if (!doc) return res.status(404).json({ error: "Document not found" });
    res.json({ data: doc });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// Update document
app.post("/api/explorer/update", async (req, res) => {
  const { uri, database, collection, documentId, update } = req.body;
  let client;
  try {
    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();
    const col = client.db(database).collection(collection);
    let id;
    try { id = new ObjectId(documentId); } catch { id = documentId; }
    const parsed = typeof update === "string" ? JSON.parse(update) : update;
    // Remove _id from update payload to prevent immutable field error
    delete parsed._id;
    const result = await col.replaceOne({ _id: id }, parsed);
    res.json({ success: true, matchedCount: result.matchedCount, modifiedCount: result.modifiedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// Insert document
app.post("/api/explorer/insert", async (req, res) => {
  const { uri, database, collection, document } = req.body;
  let client;
  try {
    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();
    const col = client.db(database).collection(collection);
    const parsed = typeof document === "string" ? JSON.parse(document) : document;
    const result = await col.insertOne(parsed);
    res.json({ success: true, insertedId: result.insertedId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// Delete document
app.post("/api/explorer/delete", async (req, res) => {
  const { uri, database, collection, documentId } = req.body;
  let client;
  try {
    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();
    const col = client.db(database).collection(collection);
    let id;
    try { id = new ObjectId(documentId); } catch { id = documentId; }
    const result = await col.deleteOne({ _id: id });
    res.json({ success: true, deletedCount: result.deletedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// Count documents
app.post("/api/explorer/count", async (req, res) => {
  const { uri, database, collection, query } = req.body;
  let client;
  try {
    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();
    const col = client.db(database).collection(collection);
    let parsedQuery = {};
    if (query) {
      try { parsedQuery = JSON.parse(query); } catch {}
    }
    const count = await col.countDocuments(parsedQuery);
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// Aggregate pipeline
app.post("/api/explorer/aggregate", async (req, res) => {
  const { uri, database, collection, pipeline } = req.body;
  let client;
  try {
    client = new MongoClient(uri || DEFAULT_URI);
    await client.connect();
    const col = client.db(database).collection(collection);
    const parsed = typeof pipeline === "string" ? JSON.parse(pipeline) : pipeline;
    const results = await col.aggregate(parsed).toArray();
    res.json({ count: results.length, data: results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/templates/search-rules — search documents by rule key pattern ─
app.post("/api/templates/search-rules", async (req, res) => {
  const { uri, database, collection, ruleKey } = req.body;
  let client;
  try {
    if (!ruleKey || !ruleKey.trim()) return res.json({ count: 0, data: [] });
    const conn = await getConnection(uri, database, collection);
    client = conn.client;

    // Escape regex special chars, replace spaces with .*
    const escaped = ruleKey.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = escaped.replace(/\s+/g, ".*");
    const regex = new RegExp(pattern, "i");

    // Find all docs that have a "rules" field
    const templates = await conn.collection.find({ rules: { $exists: true } }).toArray();

    const results = [];
    templates.forEach(t => {
      if (!t.rules || typeof t.rules !== "object") return;
      const matchedRules = {};
      Object.keys(t.rules).forEach(key => {
        if (regex.test(key)) {
          matchedRules[key] = t.rules[key];
        }
      });
      if (Object.keys(matchedRules).length > 0) {
        results.push({
          _id: t._id,
          template_id: t.template_id || "",
          name: t.name || "",
          purpose: t.purpose || "",
          care_type: t.care_type || "",
          category: t.category,
          matchedRuleCount: Object.keys(matchedRules).length,
          totalRuleCount: Object.keys(t.rules).length,
          matchedRules,
        });
      }
    });

    res.json({ count: results.length, data: results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

function buildTemplateIdFilter(templateId) {
  if (!templateId) return {};
  if (String(templateId).includes(",")) {
    const ids = String(templateId).split(",").map(s => s.trim()).filter(Boolean);
    return { template_id: { $in: ids } };
  }
  return { template_id: templateId };
}

// ─── POST /api/mongo/execute-default-query  — execute Default Mongo Query types
app.post("/api/mongo/execute-default-query", async (req, res) => {
  const { uri, database, collection, queryType, params } = req.body;
  let client;
  try {
    const conn = await getConnection(uri, database, collection);
    client = conn.client;
    const col = conn.collection;

    if (queryType === "add-edeps") {
      // $addToSet co.$[x].edeps
      const { lib, cid, ver, templateId, edeps, customFilterOutside } = params;
      const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { lib, cid, ver } } };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      const update = { $addToSet: { "co.$[x].edeps": { $each: edeps } } };
      const options = { arrayFilters: [{ "x.cid": cid, "x.ver": ver }] };
      const r = await col.updateMany(filter, update, options);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "add-disp-hide") {
      // $addToSet co.$[x].disp_hide
      const { cid, ver, templateId, dispHideValues, customFilterOutside } = params;
      const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { cid, ver } } };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      const update = { $addToSet: { "co.$[x].disp_hide": { $each: dispHideValues } } };
      const options = { arrayFilters: [{ "x.cid": cid, "x.ver": ver }] };
      const r = await col.updateMany(filter, update, options);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "add-init") {
      // $set co.$[x].init.field
      const { cid, ver, templateId, initField, initValue, customFilterOutside } = params;
      const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { cid, ver } } };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      let parsedValue = initValue;
      try { parsedValue = JSON.parse(initValue); } catch {}
      const update = { $set: { [`co.$[x].init.${initField}`]: parsedValue } };
      const options = { arrayFilters: [{ "x.cid": cid, "x.ver": ver }] };
      const r = await col.updateMany(filter, update, options);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "add-main-edeps") {
      // $addToSet root edeps array, one per res value
      const { coLib, coCid, coVer, templateId, resValues } = params;
      const results = [];
      for (const res of resValues) {
        const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { lib: coLib, cid: coCid, ver: coVer, edeps: res } }, "edeps.res": { $ne: res } };
        const update = { $addToSet: { edeps: { res } } };
        const r = await col.updateMany(filter, update);
        results.push({ res, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
      }
      return res.json({ success: true, results });
    }

    if (queryType === "add-chart-edeps") {
      // forEach: find templates, append to edeps[res].data
      const { lib, cid, ver, templateId, resKey, dataValues } = params;
      const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { lib, cid, ver } } };
      const docs = await col.find(filter).toArray();
      let modifiedCount = 0;
      for (const doc of docs) {
        const hasComponent = (doc.co || []).some(c => c.cid === cid);
        if (!hasComponent) continue;
        let changed = false;
        (doc.edeps || []).forEach(dep => {
          if (dep.res === resKey && dep.data != null) {
            const parts = dep.data.split(",").map(p => p.trim()).filter(Boolean);
            dataValues.forEach(v => { if (!parts.includes(v)) { parts.push(v); changed = true; } });
            if (changed) dep.data = parts.join(",");
          }
        });
        if (changed) {
          await col.updateOne({ _id: doc._id }, { $set: { edeps: doc.edeps } });
          modifiedCount++;
        }
      }
      return res.json({ success: true, matchedCount: docs.length, modifiedCount });
    }

    if (queryType === "remove-main-edeps") {
      // $pull root edeps by res, one per res value
      const { coLib, coCid, coVer, templateId, resValues } = params;
      const results = [];
      for (const res of resValues) {
        const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { lib: coLib, cid: coCid, ver: coVer, edeps: res } } };
        const update = { $pull: { edeps: { res } } };
        const r = await col.updateMany(filter, update);
        results.push({ res, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
      }
      return res.json({ success: true, results });
    }

    if (queryType === "remove-component-edeps") {
      // $pull co.$[x].edeps string values
      const { lib, cid, ver, templateId, edeps } = params;
      const results = [];
      for (const dep of edeps) {
        const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { lib, cid, ver } } };
        const update = { $pull: { "co.$[x].edeps": dep } };
        const options = { arrayFilters: [{ "x.cid": cid, "x.ver": ver }] };
        const r = await col.updateMany(filter, update, options);
        results.push({ dep, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
      }
      return res.json({ success: true, results });
    }

    if (queryType === "remove-chart-edeps") {
      // forEach: find templates, strip values from edeps[res].data
      const { lib, cid, ver, templateId, resKey, dataValues } = params;
      const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { lib, cid, ver } } };
      const docs = await col.find(filter).toArray();
      let modifiedCount = 0;
      for (const doc of docs) {
        const hasComponent = (doc.co || []).some(c => c.cid === cid);
        if (!hasComponent) continue;
        let changed = false;
        (doc.edeps || []).forEach(dep => {
          if (dep.res === resKey && dep.data != null) {
            const parts = dep.data.split(",").map(p => p.trim()).filter(p => p && !dataValues.includes(p));
            const newData = parts.join(",");
            if (newData !== dep.data) { dep.data = newData; changed = true; }
          }
        });
        if (changed) {
          await col.updateOne({ _id: doc._id }, { $set: { edeps: doc.edeps } });
          modifiedCount++;
        }
      }
      return res.json({ success: true, matchedCount: docs.length, modifiedCount });
    }

    if (queryType === "find-rule-set-templates") {
      const { cid, ver, templateId, ruleSetName } = params;
      const filter = {};
      if (templateId) filter._id = templateId;
      if (cid || ver) {
        filter.co = { $elemMatch: {} };
        if (cid) filter.co.$elemMatch.cid = cid;
        if (ver) filter.co.$elemMatch.ver = ver;
      }
      if (ruleSetName) filter[`ruleSets.${ruleSetName}`] = { $exists: true };
      const docs = await col.find(filter, { projection: { _id: 1, name: 1 } }).limit(50).toArray();
      return res.json({ success: true, templates: docs });
    }

    if (queryType === "delete-rule-set") {
      const { cid, ver, templateId, ruleSetName, ruleKeys, customFilterOutside } = params;
      const filter = {};
      if (templateId) filter._id = templateId;
      if (cid || ver) {
        filter.co = { $elemMatch: {} };
        if (cid) filter.co.$elemMatch.cid = cid;
        if (ver) filter.co.$elemMatch.ver = ver;
      }
      filter[`ruleSets.${ruleSetName}`] = { $in: ruleKeys };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      const update = { $pull: { [`ruleSets.${ruleSetName}`]: { $in: ruleKeys } } };
      const r = await col.updateMany(filter, update);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "add-rule-set") {
      let { components, templateId, ruleSetName, ruleKeys, excludeTest, cid, ver, customFilterOutside } = params;
      if (!components && cid && ver) components = [{ cid, ver }];
      const coFilter = components.length === 1
        ? { $elemMatch: components[0] }
        : { $all: components.map(c => ({ $elemMatch: c })) };
      const filter = {
        ...buildTemplateIdFilter(templateId),
        ...(excludeTest ? { isTest: { $ne: true } } : {}),
        co: coFilter,
        ruleSets: { $exists: true, $ne: null },
      };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      const update = { $addToSet: { [`ruleSets.${ruleSetName}`]: { $each: ruleKeys } } };
      const r = await col.updateMany(filter, update);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "add-linked-templates") {
      // $addToSet linkedTemplates array with objects
      const { lib, cid, ver, templateId, linkedTemplates, customFilterOutside } = params;
      const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { lib, cid, ver } } };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      const update = { $addToSet: { linkedTemplates: { $each: linkedTemplates } } };
      const r = await col.updateMany(filter, update);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "remove-linked-templates") {
      // $pull linkedTemplates by templateId
      const { lib, cid, ver, templateId, linkedTemplateIds, customFilterOutside } = params;
      const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { lib, cid, ver } } };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      const update = { $pull: { linkedTemplates: { templateId: { $in: linkedTemplateIds } } } };
      const r = await col.updateMany(filter, update);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "add-component-linked-templates") {
      // $addToSet co.$.init.linkedTemplates with positional operator
      const { cid, ver, templateId, linkedTemplate, customFilterOutside } = params;
      const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { cid, ver, "init.linkedTemplates.templateId": { $ne: linkedTemplate.templateId } } } };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      const update = { $addToSet: { "co.$.init.linkedTemplates": linkedTemplate } };
      const r = await col.updateMany(filter, update);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "remove-component-linked-templates") {
      // $pull co.$.init.linkedTemplates by templateId
      const { cid, ver, templateId, linkedTemplateId, customFilterOutside } = params;
      const filter = { ...buildTemplateIdFilter(templateId), co: { $elemMatch: { cid, ver } } };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      const update = { $pull: { "co.$.init.linkedTemplates": { templateId: linkedTemplateId } } };
      const r = await col.updateMany(filter, update);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "add-rules") {
      // $set rules.<ruleKey> objects onto matching templates
      let { components, templateId, rules, lib, cid, ver, customFilterOutside } = params;
      // rules: { [ruleKey]: { eval: [...], action: { print: {...} } } }
      // components: [{ lib, cid, ver }, ...]
      if (!components && lib && cid && ver) components = [{ lib, cid, ver }];
      const coFilter = components.length === 1
        ? { $elemMatch: components[0] }
        : { $all: components.map(c => ({ $elemMatch: c })) };
      const filter = { ...buildTemplateIdFilter(templateId), co: coFilter, rules: { $ne: null } };
      
      // Merge custom filter if provided
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      
      const setPayload = {};
      Object.entries(rules).forEach(([ruleKey, ruleVal]) => {
        setPayload[`rules.${ruleKey}`] = ruleVal;
      });
      const r = await col.updateMany(filter, { $set: setPayload });
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "add-chart-map") {
      const { lib, cid, ver, templateId, chartMapKey, chartMapValue, customFilterOutside } = params;
      const elemMatchFilter = {
        lib, cid, ver,
        $or: [
          { [`chart_map.${chartMapKey}`]: { $exists: false } },
          { [`chart_map.${chartMapKey}`]: { $ne: chartMapValue } },
        ],
      };
      const filter = {
        ...buildTemplateIdFilter(templateId),
        co: { $elemMatch: elemMatchFilter },
      };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      const update = { $set: { [`co.$[elem].chart_map.${chartMapKey}`]: chartMapValue } };
      const options = { arrayFilters: [{ "elem.lib": lib, "elem.cid": cid, "elem.ver": ver }] };
      const r = await col.updateMany(filter, update, options);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    if (queryType === "add-rtu") {
      const { lib, cid, ver, templateId, customFilterOutside } = params;
      const filter = {
        ...buildTemplateIdFilter(templateId),
        co: { $elemMatch: { lib, cid, ver } },
      };
      if (customFilterOutside && customFilterOutside.trim()) {
        try {
          const customObj = JSON.parse(`{${customFilterOutside}}`);
          Object.assign(filter, customObj);
        } catch (e) {
          return res.status(400).json({ error: `Invalid customFilterOutside JSON: ${e.message}` });
        }
      }
      const update = { $set: { "co.$[elem].rtu": new Int32(1) } };
      const options = { arrayFilters: [{ "elem.lib": lib, "elem.cid": cid, "elem.ver": ver }] };
      const r = await col.updateMany(filter, update, options);
      return res.json({ success: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount });
    }

    return res.status(400).json({ error: `Unknown queryType: ${queryType}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (client) await client.close();
  }
});

// ─── POST /api/proxy/knd-preview  — proxy KND template preview with cookies ──
app.post("/api/proxy/knd-preview", async (req, res) => {
  const { baseUrl, templateId, cookies } = req.body;
  if (!baseUrl || !templateId) {
    return res.status(400).json({ error: "baseUrl and templateId are required" });
  }
  const targetUrl = `${baseUrl.replace(/\/$/, "")}/phx/doc/ui/knd/preview/${encodeURIComponent(templateId)}`;
  try {
    const response = await fetch(targetUrl, {
      method: "GET",
      headers: {
        ...(cookies ? { Cookie: cookies } : {}),
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "User-Agent": "Mozilla/5.0 (compatible; MongoOp-Proxy/1.0)",
      },
      redirect: "follow",
    });
    const html = await response.text();
    res.json({ status: response.status, ok: response.ok, url: targetUrl, html });
  } catch (err) {
    res.status(500).json({ error: err.message, url: targetUrl });
  }
});

// ─── Serve React production build in production mode ─────────────────────────
const clientBuildPath = path.join(__dirname, "..", "client", "dist");
if (fs.existsSync(clientBuildPath)) {
  app.use(express.static(clientBuildPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(clientBuildPath, "index.html"));
  });
  console.log("📦 Serving production build from", clientBuildPath);
}

const PORT = process.env.PORT || 4000;
app.listen(PORT, "0.0.0.0", () => console.log(`🚀 Server running on http://0.0.0.0:${PORT}`));
