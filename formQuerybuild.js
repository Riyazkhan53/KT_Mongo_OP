const { MongoClient } = require('mongodb');
const fs = require('fs');
const { EJSON } = require('bson'); // ✅ Import BSON for correct formatting

// MongoDB connection details
const uri = 'mongodb://192.168.2.150:27017';
const databaseName = 'working-cdp-plt-ds';
const collectionName = 'knd_templates';

// Function to fetch full template details for a given template_id in category 0
async function fetchFullTemplateById(templateIds) {
    const client = new MongoClient(uri);

    try {
        // Connect to MongoDB
        await client.connect();
        const collection = client.db(databaseName).collection(collectionName);

        // Fetch templates with category 0 and the specified template_ids
        const templates = await collection
            .find({ category: 0, template_id: { $in: templateIds } }) // Filter by template_id
            .toArray(); // Retrieve full document

        // **Convert numerical fields to BSON-friendly format**
        const formattedTemplates = templates.map(template => ({
            ...template,
            category: { $numberInt: String(template.category) }, // Ensure category is NumberInt
            template_id: { $numberInt: String(template.template_id) }, // Ensure template_id is NumberInt
            instancemode: template.instancemode
                ? { $numberInt: String(template.instancemode) }
                : { $numberInt: "1" } // Default instancemode to 1
        }));

        // **Save to JSON file in MongoDB Extended JSON format**
        const filePath = 'full_templates_output.json';
        fs.writeFileSync(filePath, EJSON.stringify(formattedTemplates, null, 2), 'utf-8');

        console.log(`JSON file '${filePath}' has been saved successfully.`);
        return formattedTemplates; // Return the processed data
    } catch (error) {
        console.error("Error fetching templates:", error);
    } finally {
        await client.close();
    }
}

// Example usage with template IDs
const inputTemplateIds = [
    "100000028", "100000017"
]; // Template IDs must be numbers (not strings)

fetchFullTemplateById(inputTemplateIds)
    .then(data => console.log("Fetched Templates:", data))
    .catch(error => console.error("Error:", error));
