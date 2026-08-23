const { MongoClient } = require('mongodb');
const ExcelJS = require('exceljs');

// MongoDB connection details
const uri = 'mongodb://192.168.2.150:27017'; // Replace with your MongoDB URI
const databaseName = 'working-cdp-plt-ds'; // Replace with your database name
const collectionName = 'knd_templates'; // Replace with your collection name

// Function to fetch templates with category 1 and purpose starting with 'fm' and generate an Excel sheet
async function generateExcelOutput() {
    const client = new MongoClient(uri);

    try {
        // Connect to the MongoDB server
        await client.connect();

        // Access the desired collection
        const collection = client.db(databaseName).collection(collectionName);

        // Fetch templates with category 1 and purpose starting with 'fm'
        const templates = await collection
            .find({ category: 0})
            .project({ oldFormId: 1, name: 1, template_id: 1, _id: 0,fuid:1,lob:1,purpose:1 })
            .toArray();

        if (templates.length === 0) {
            console.log("No templates found with category 1 and purpose starting with 'fm'.");
            return;
        }

        // Create a new Excel workbook and worksheet
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Templates');

        // Define columns
        worksheet.columns = [
            { header: 'CDA ID', key: 'fuid', width: 20 },
            { header: 'LOB', key: 'lob', width: 20 },
            { header: 'Purpose', key: 'purpose', width: 20 },
            { header: 'Old Form ID', key: 'oldFormId', width: 20 },
            { header: 'Name', key: 'name', width: 30 },
            { header: 'Template ID', key: 'template_id', width: 20 }
        ];

        // Add rows to the worksheet
        worksheet.addRows(templates);

        // Save to an Excel file
        const filePath = 'forms1_output.xlsx';
        await workbook.xlsx.writeFile(filePath);
        console.log(`Excel file '${filePath}' generated successfully.`);
    } catch (error) {
        console.error("Error fetching templates:", error);
    } finally {
        // Close the MongoDB connection
        await client.close();
    }
}

// Run the function
generateExcelOutput();
