const { MongoClient } = require('mongodb');
const fs = require('fs');
const { Int32 } = require('bson'); // ✅ Import Int32 from BSON
const xlsx = require('xlsx'); // Import xlsx package for Excel file generation

// MongoDB connection details
const uri = 'mongodb://192.168.2.150:27017';
const databaseName = 'working-cdp-plt-ds';
const collectionName = 'knd_templates';

// Function to fetch templates and save as an Excel sheet
async function fetchAndSaveTemplates() {
    const client = new MongoClient(uri);

    try {
        await client.connect();
        const collection = client.db(databaseName).collection(collectionName);

        // Fetch templates based on the query conditions
        const Peditemplates = await collection
            .find({
                care_type: "P",
                isTest: { $ne: true },
                "co.cid": "Timesheet",
                "co.ver": "5.0"
            })
            .toArray();

            const sampleTemp = await collection
            .find({
                isTest: { $ne: true },
                isDeleted: { $ne: true },
                 "category" : 0,
                 sub_category: { $in: [1, 3, 4, 5] }
            })
            .toArray();

            const templates = await collection
            .find({
                care_type: "A",
                isTest: { $ne: true },
                "co.cid": "Timesheet",
                "co.ver": "5.0",
                "co.init.FormType": "Assessment"
              })
            .toArray();

            const sub_forms = await collection
            .find({
                "category" : 3,
                   isTest: { $ne: true },
                "co.cid": "PatientInformation",
                "co.ver": "4.0",
              }

)
            .toArray();

            const orders = await collection
            .find({
                "category" : 3,
                   isTest: { $ne: true },
              }

)
            .toArray();

            const std_tests = await collection
            .find({
                isTest: { $ne: true },
                "co.cid": "StandardizedTest",
                "category" : 1,

              })
            .toArray();

            const all_forms = await collection
            .find({
                "category" : 0,
                   isTest: { $ne: true }
              }

)
            .toArray();

            

            
            

        // Prepare the data for the Excel file
        const formattedData = sampleTemp.map(template => {
            return {
                lob: template.lob && Array.isArray(template.lob) ? template.lob.join(", ") : "-", // Convert array to comma-separated string or default to "-"
                // care_type: template.care_type || '',
                purpose: template.purpose || '',
                formname: template.name || '',
                template_id: template.template_id || '',
                rtb_id: template.oldFormId || '',
            };
        });

        // Create a new workbook and add the data
        const wb = xlsx.utils.book_new();
        const ws = xlsx.utils.json_to_sheet(formattedData);
        xlsx.utils.book_append_sheet(wb, ws, "Templates");

        // Define the file path
        const filePath = 'Pooja.xlsx';

        // Write the Excel file to the filesystem
        xlsx.writeFile(wb, filePath);

        console.log(`Excel file '${filePath}' has been saved successfully.`);
    } catch (error) {
        console.error("Error fetching templates:", error);
    } finally {
        await client.close();
    }
}

// Run the function
fetchAndSaveTemplates();
