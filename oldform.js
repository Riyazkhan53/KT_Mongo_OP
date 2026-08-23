const { MongoClient } = require('mongodb');
const fs = require('fs');

// MongoDB connection details
const uri = 'mongodb://192.168.2.150:27017'; // Replace with your MongoDB URI
const databaseName = 'working-cdp-plt-ds'; // Replace with your database name
const collectionName = 'knd_templates'; // Replace with your collection name

// Input template IDs
const inputTemplateIds = [
    "100000676", "100000690"
];

// Function to fetch templates with oldFormId null or empty
async function fetchTemplateIdsWithNullOrEmptyOldFormId() {
    const client = new MongoClient(uri);

    try {
        // Connect to the MongoDB server
        await client.connect();

        // Access the desired collection
        const collection = client.db(databaseName).collection(collectionName);

        // Fetch templates where oldFormId is null or empty
        const templates = await collection
            .find({
                template_id: { $in: inputTemplateIds },
                $or: [{ oldFormId: null }, { oldFormId: "" }]
            })
            .project({ template_id: 1 }) // Only fetch template_id field
            .toArray();

        // Extract template IDs
        const resultTemplateIds = templates.map(t => t.template_id);

        console.log("Result Template IDs:", resultTemplateIds);
        fs.writeFileSync('sfwithoutSFID.json', JSON.stringify(resultTemplateIds, null, 2), 'utf-8');
        return resultTemplateIds;
    } catch (error) {
        console.error("Error fetching templates:", error);
        return [];
    } finally {
        // Close the MongoDB connection
        await client.close();
    }
}

// Run the function
fetchTemplateIdsWithNullOrEmptyOldFormId();
