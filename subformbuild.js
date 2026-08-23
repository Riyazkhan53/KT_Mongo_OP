const { MongoClient } = require('mongodb');
const fs = require('fs');
const { Int32 } = require('bson'); // ✅ Import Int32 from BSON

// MongoDB connection details
const uri = 'mongodb://192.168.2.150:27017';
const databaseName = 'working-cdp-plt-ds';
const collectionName = 'knd_templates';

// Function to fetch templates and save as a formatted text file
async function fetchAndSaveTemplates() {
    const client = new MongoClient(uri);
    const inputTemplateIds = [
  "100000170",
  "100000178",
  "100000181",
  "100000183",
  "100000192",
  "100000201",
  "100000208",
  "100000238",
  "100000254",
  "100000288"
];

    try {
        await client.connect();
        const collection = client.db(databaseName).collection(collectionName);

        // Fetch only templates matching inputTemplateIds
        const templates = await collection
            .find({ category: 1, template_id: { $in: inputTemplateIds } }) // Filter by template_id
            .toArray();

        // Generate MongoDB-like JSON format for text file
        const formattedSFOutput = templates.map(template => {
            return `{
    "templateId":"${template.template_id}",
    "purpose": "${template.purpose}",
    "docDesc": "${template.name} (${template.oldFormId})",
    "instancemode": NumberInt(${template.instancemode || 1})
}`;
        }).join(",\n");

        const formattedSTOutput = templates.map(template => {
            return `{
    "templateId":"${template.template_id}",
    "purpose": "${template.purpose}",
    "docDesc": "${template.name}",
    "instancemode": NumberInt(${template.instancemode || 1})
}`;
        }).join(",\n");

        // Save to a `.txt` file
        const filePath = 'stdTest_output.txt';
        fs.writeFileSync(filePath, `[\n${formattedSTOutput}\n]`, 'utf-8');

        console.log(`Text file '${filePath}' has been saved successfully.`);
    } catch (error) {
        console.error("Error fetching templates:", error);
    } finally {
        await client.close();
    }
}

// Run the function
fetchAndSaveTemplates();
