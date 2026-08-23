const { MongoClient } = require('mongodb');
const { Int32 } = require('bson');
const fs = require('fs');
const sub_forms = require('./HH_Subforms.json')
// pedi-sf "100000667"

// MongoDB connection details
const uri = 'mongodb://192.168.7.164:27017';
const databaseName = 'wrk-cdp_plt_ds';
const collectionName = 'knd_templates';

async function fetchStandardizedTests() {
  const client = new MongoClient(uri);

  try {
    await client.connect();
    const collection = client.db(databaseName).collection(collectionName);

    // Fetch standardized tests
    const std_tests = await collection
      .find({
        isTest: { $ne: true },
        "co.cid": "StandardizedTest",
        category: 1
      })
      .toArray();

      const subforms = await collection
      .find({
        isTest: { $ne: true },
        category: 1,
  scope: { $in: [3, 4] },
  multiplicity: 1
      })
      .toArray();

      const VNForms = await collection
      .find({
        // oldFormId: { $ne: null },
        category: 0,
      })
      .toArray();
      
    const formattedArray = VNForms.map(template => ({
      purpose: template.purpose || '',
      docDesc: template.name || '',
      oldFormId: template.oldFormId || '',
      templateId: template.template_id ? String(template.template_id) : '',
      instancemode: new Int32(1)
    }));

    const arrayString = std_tests.map((_id) => String(_id.template_id));

    // Convert to a Mongo shell–style JSON text
    const formattedText = formattedArray.map(obj => {
      return `{
  purpose: "${obj.purpose}",
  docDesc: "${obj.docDesc}${obj.oldFormId ? ` (${obj.oldFormId})` : ''}",
  templateId: "${obj.templateId}",
  instancemode: NumberInt(${obj.instancemode.value}),
  VN_ID: "${obj.oldFormId}"
}`;
    }).join(',\n');

    const formattedText_ = formattedArray.map(obj => {
      return `{
  docDesc: "${obj.docDesc}${obj.oldFormId ? ` (${obj.oldFormId})` : ''}",
  templateId: "${obj.templateId}",
}`;
    }).join(',\n');

    const fileContent = `[\n${formattedText_}\n]`;

    // Write to file
    fs.writeFileSync('All_Forms_.txt', fileContent, 'utf-8');
    console.log("✅ Mongo-style JSON file 'All_Forms_.txt' has been created successfully.");
  } catch (error) {
    console.error("❌ Error:", error);
  } finally {
    await client.close();
  }
}

fetchStandardizedTests();
