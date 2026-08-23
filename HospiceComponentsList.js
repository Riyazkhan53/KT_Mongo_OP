const { MongoClient } = require('mongodb');
const fs = require('fs');

// MongoDB connection details
const uri = 'mongodb://192.168.7.164:27017';
const databaseName = 'wrk-cdp_plt_ds';
const databaseName_docs = 'wrk-cdp_docs_ds-1106002';
const collectionName = 'knd_templates';

const TEMPLATE_IDS = [
  "100000582",
  "100000012",
  "100000013",
  "100000378",
  "100000016",
  "100000854",
  "100000828",
  "100000452",
  "100000025",
  "100000714",
  "100000391",
  "100000603",
  "100000033",
  "100000013",
  "100000012",
  "100000036",
  "100000026",
  "100000712",
  "100000010",
  "100000711",
  "100000710",
  "100000709",
  "100000409",
  "100000598",
  "100000011",
  "100000407",
  "100000009",
  "100000410",
  "100000721",
  "100000386",
  "100000469",
  "100000014",
  "100000037",
  "100000008",
  "100000726",
  "100000016",
  "100000717",
  "100000715",
  "100000007",
  "100000414",
  "100000378",
  "100000722",
  "100000594",
  "100000006",
  "100000599",
  "100000400",
  "100000398",
  "100000367",
  "100000640",
  "100000639",
  "100000638",
  "100000643",
  "100000865",
  "100000861",
  "100000860",
  "100000641",
  "100000636",
  "100000815",
  "100000384",
  "100000610",
  "100000806",
  "100000809",
  "100000807",
  "100000020",
  "100000021",
  "100000372",
  "100000578",
  "100000591",
  "100000374",
  "100000380",
  "100000382",
  "100000383",
  "100000427",
  "100000579",
  "100000433",
  "100000642",
  "200000001",
  "100000454",
  "100000576",
  "100000841",
  "100000803",
  "100000582",
  "100000540",
  "100000542",
  "100000550",
  "100000551",
  "100000559",
  "100000562",
  "100000600",
  "100000621",
  "100000630",
  "100000637",
  "100000296",
  "100000316",
  "100000442",
  "100000448",
  "100000509",
  "100000310",
  "100000817"
  ]

// ------------------------------------------------------------
// ⭐ FUNCTION: Collect Unique Components (cid, ver, lib, usedBy[])
// ------------------------------------------------------------
function collectUniqueComponents(templates) {
  const compMap = new Map();

  templates.forEach(t => {
    const tid = String(t.template_id);

    if (!Array.isArray(t.co)) return;

    t.co.forEach(c => {
      if (!c.cid || !c.ver || !c.lib) return;

      const key = `${c.cid}::${c.ver}::${c.lib}`;

      if (!compMap.has(key)) {
        compMap.set(key, {
          cid: c.cid,
          ver: c.ver,
          lib: c.lib,
          usedBy: new Set()
        });
      }

      compMap.get(key).usedBy.add(tid);
    });
  });

  // Convert sets into plain arrays
  return [...compMap.values()].map(item => ({
    cid: item.cid,
    ver: item.ver,
    lib: item.lib,
    usedBy: [...item.usedBy]
  }));
}

function listAllComponentsRaw(templates) {
  try {
    const result = [];

    templates.forEach(t => {
      const tid = String(t.template_id);

      if (!Array.isArray(t.co)) return;

      t.co.forEach(c => {
        if (!c.cid || !c.ver || !c.lib) return;

        result.push({
          templateId: tid,
          cid: c.cid,
          ver: c.ver,
          lib: c.lib
        });
      });
    });

    return result;
  } catch (err) {
    throw new Error("LIST_ALL_COMPONENTS_EXCEPTION: " + err.message);
  }
}


// ------------------------------------------------------------
// ⭐ MAIN FUNCTION
// ------------------------------------------------------------
async function fetchTemplateComponents() {
  const client = new MongoClient(uri);

  try {
    await client.connect();
    const collection = client.db(databaseName).collection(collectionName);
    const collection_docs = client.db(databaseName_docs).collection(collectionName);

    console.log("Fetching templates...");

    const templates = await collection
      .find({
        template_id: { $in: TEMPLATE_IDS }
      })
      .toArray();

    console.log(`Fetched ${templates.length} templates.`);

    // Extract unique components
    const compList = collectUniqueComponents(templates);
    const allCompRaw = listAllComponentsRaw(templates);

    console.log(`Extracted ${compList.length} unique components.`);

    // Save output
    fs.writeFileSync(
      "HOS_Components.json",
      JSON.stringify(compList, null, 2),
      "utf-8"
    );

    console.log("✅ File 'HOS_Components.json' generated successfully!");

  } catch (error) {
    console.error("❌ Error:", error);
  } finally {
    await client.close();
  }
}

fetchTemplateComponents();
