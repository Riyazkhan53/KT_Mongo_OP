const { MongoClient } = require('mongodb');
const fs = require('fs');
const xlsx = require('xlsx');

// MongoDB connection details
const uri = 'mongodb://192.168.2.150:27017';
const databaseName = 'working-cdp-plt-ds';
const collectionName = 'knd_templates';

// Template IDs you want to fetch
const targetTemplateIds = [
    "100000762", "100000763", "100000759", "100000758", "100000757", "100000756",
    "100000760", "100000761", "100000753", "100000752", "100000750", "100000749",
    "100000747", "100000746", "100000748", "100000751", "100000740", "100000739",
    "100000771", "100000770", "100000766", "100000765", "100000764", "100000768", "100000769"
];

async function fetchAndSaveTemplates() {
    const client = new MongoClient(uri);

    try {
        await client.connect();
        const collection = client.db(databaseName).collection(collectionName);

        // Fetch documents with template_id in the list
        const templates = await collection.find({
            template_id: { $in: targetTemplateIds }
        }).toArray();

        // Format the result for Excel
        const formattedData = templates.map(template => ({
            form_name: template.name || '',
            form_purpose: template.purpose || '',
            form_version: template.version || '',
            form_category: template.category || '',
            form_sub_category: template.sub_category || '',
            form_classifications: "", // hardcoded as per request
            knd_template_id: template.template_id || '',
            form_status: template.status || '',
            form_uid: template.fuid || '',
            form_old_id: template.oldFormId || '',
        }));

        // Write to Excel
        const wb = xlsx.utils.book_new();
        const ws = xlsx.utils.json_to_sheet(formattedData);
        xlsx.utils.book_append_sheet(wb, ws, "Template_Details");

        const filePath = 'temp_templates.xlsx';
        xlsx.writeFile(wb, filePath);

        console.log(`✅ Excel file '${filePath}' saved successfully.`);
    } catch (error) {
        console.error("❌ Error fetching templates:", error);
    } finally {
        await client.close();
    }
}

fetchAndSaveTemplates();
