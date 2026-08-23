/**
 * Export MongoDB templates as mongo-shell update statements
 * One file per template
 */

const { MongoClient, ObjectId } = require("mongodb");
const fs = require("fs");
const path = require("path");
const HH_Oasis_templates = require("./HH_Oasis_templates.json");
const { MJHS_TEMPLATES, VNA_TEMPLATES, ALL_HH_TEMPLATES } = require("./template_constants");
const { fetchAndSaveAsJson } = require("./utils/mongo-json");

// 🔹 OUTPUT DIRECTORY
const OUTPUT_DIR =
  "D:\\Riyaz\\Deployable_Assest_phx\\cdp\\database\\mongo\\DataCorrection\\HH_Forms";

// 🔹 MongoDB connection details
const uri = "mongodb://192.168.7.164:27017";
const databaseName = "wrk-cdp_plt_ds";
const collectionName = "knd_templates";

// 🔹 Format ISODate like Studio 3T
function formatISOWithOffset(date) {
  return date.toISOString().replace("Z", "+0000");
}

// 🔹 Convert JS object → Mongo shell format
function mongoShellStringify(obj, indent = 2, depth = 0) {
  const pad = " ".repeat(depth * indent);
  const nextPad = " ".repeat((depth + 1) * indent);

  if (obj === null) return "null";

  // ObjectId
  if (obj instanceof ObjectId) {
    return `ObjectId("${obj.toHexString()}")`;
  }

  // Date
  if (obj instanceof Date) {
    return `ISODate("${formatISOWithOffset(obj)}")`;
  }

  // Integer → NumberInt
  if (typeof obj === "number" && Number.isInteger(obj)) {
    return `NumberInt(${obj})`;
  }

  // String
  if (typeof obj === "string") {
    return `"${obj.replace(/"/g, '\\"')}"`;
  }

  // Boolean
  if (typeof obj === "boolean") {
    return obj.toString();
  }

  // Array
  if (Array.isArray(obj)) {
    if (!obj.length) return "[]";

    return `[\n${obj
      .map(v => `${nextPad}${mongoShellStringify(v, indent, depth + 1)}`)
      .join(",\n")}\n${pad}]`;
  }

  // Object
  if (typeof obj === "object") {
    const entries = Object.entries(obj);
    if (!entries.length) return "{}";

    return `{\n${entries
      .map(
        ([k, v]) =>
          `${nextPad}"${k}" : ${mongoShellStringify(v, indent, depth + 1)}`
      )
      .join(",\n")}\n${pad}}`;
  }

  return "null";
}

// 🔹 Main exporter
async function exportTemplates() {
  const client = new MongoClient(uri);

  try {
    await client.connect();
    const collection = client.db(databaseName).collection(collectionName);

    // 🔹 Fetch templates
    const templates = await collection.find({
      isTest: { $ne: true },
      template_id: { $in: ALL_HH_TEMPLATES } // add more if needed
    }).toArray();

    if (!templates.length) {
      console.log("❌ No templates found");
      return;
    }

    // 🔹 Ensure output folder exists
    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }

    for (const template of templates) {
      const objectId = template._id;

      // 🔹 Convert FULL document (including _id)
      const mongoDoc = mongoShellStringify(template);

      // 🔹 Build update script USING _id
      const updateScript = `
db.knd_templates.update(
  { "_id" : ObjectId("${objectId.toHexString()}") },
  { $set : ${mongoDoc} },
  { upsert : true }
);
`.trim();

      const filePath = path.join(
        OUTPUT_DIR,
        `${template.template_id || objectId.toHexString()}.txt`
      );

      fs.writeFileSync(filePath, updateScript, "utf8");
      console.log(`✅ Exported → ${filePath}`);
    }
  } catch (err) {
    console.error("❌ Error:", err);
  } finally {
    // fetchAndSaveAsJson("knd_templates",{template_id:{$in:ALL_HH_TEMPLATES}},all)
    await client.close();
  }
}

// 🔹 Run
exportTemplates();
