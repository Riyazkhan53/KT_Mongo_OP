const { findTemplates } = require("./utils/mongo-connect");
const { writeToGoogleSheet, formatDateTime } = require("./utils/write-googlesheet");
const { ALL_HH_TEMPLATES } = require("./template_constants");
const DATABASE_NAME = "wrk-cdp_plt_ds"
const COLLECTION_NAME = "knd_templates";
const SHEET_ID = "1TEcrzJi3Ie5NzdcJ1KWn4xuD4c9hl1LOsa3rEpYYgKc";
const SHEET_NAME = "HH_Templates_in_prod";
const GOOGLE_KEY_FILE = "storied-phalanx-457910-a2-4b6a9f58194a.json";

async function exportHHTemplates() {
  try {
    // 1️⃣ Extract template IDs
    const templateIds = ALL_HH_TEMPLATES;

    // 2️⃣ Build Mongo Query
    const query = {
      template_id: { $in: templateIds }
    };

    // 3️⃣ Fetch from Mongo (using your util)
    const mongoResult = await findTemplates(DATABASE_NAME,COLLECTION_NAME, query);

    if (!mongoResult || mongoResult.length === 0) {
      console.log("⚠ No matching templates found.");
      return;
    }

    // 4️⃣ Format result
    const formatted = mongoResult.map(item => ({
      Name: item.name || "",
      "Template Id": item.template_id || "",
      updated_on: formatDateTime()
    }));

    // 5️⃣ Write to Google Sheet
    await writeToGoogleSheet(
      SHEET_ID,
      SHEET_NAME,
      formatted,
      GOOGLE_KEY_FILE
    );

    console.log("🚀 Export completed successfully!");
  } catch (err) {
    console.error("❌ Export failed:", err);
  }
}

exportHHTemplates();
