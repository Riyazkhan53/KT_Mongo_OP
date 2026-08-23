const { MongoClient } = require('mongodb');
const fs = require('fs');
const { Int32 } = require('bson'); // ✅ Import Int32 from BSON
const BSON = require('bson');
const xlsx = require('xlsx'); // Import xlsx package for Excel file generation

// MongoDB connection details
const uri = 'mongodb://192.168.7.164:27017';
const databaseName = 'wrk-cdp_plt_ds';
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

            const singleTemplate = await collection
            .find({
               template_id: "100000664"})

            const templates = await collection
            .find({
                // care_type: "A",
                isTest: { $ne: true },
                "co.cid": "Timesheet",
                "co.ver": "6.0",
                // "co.init.FormType": "Assessment"
              })
            .toArray();

            const hostemp = await collection
    .find({
        "co.cid": "Vitals",
        "co.ver": "4.0",
        // $nor: [
        //     { "co.cid": "IncidentDetails", "co.ver": "2.0" }
        // ],
        isTest: { $ne: true }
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

            const all_forms = await collection.find({
  $or: [
    // Existing main form rules
    {
      category: 1,
      isTest: { $ne: true },
      scope: { $in: [3, 4] },
      multiplicity: 1,
      // lob: { $nin: ["palliative","hospice","hospice.ped","hospice.ad","guide","phc"] }
    },

    // Additional forms where purpose contains "poc"
    {
      purpose: { $regex: "poc", $options: "i" }
    }
  ]
}).toArray();


           const sampleTemp = await collection
            .find({
                isTest: { $ne: true },
                isDeleted: { $ne: true },
                 "category" : 0,
                 sub_category: { $in: [1, 3, 4, 5] }
            })
            .toArray(); 

            const templates2023 = await collection
            .find({
                isTest: { $ne: true },
                isDeleted: { $ne: true },
                 "category" : 0,
                //  sub_category: { $in: [1, 3, 4, 5] },
                 createdOn: {
                     $gte: new Date("2023-01-01T00:00:00.000Z"),
                     $lt: new Date("2024-01-01T00:00:00.000Z")
                 }
            })
            .toArray();

            
            

        // Prepare the data for the Excel file
        const formattedData = all_forms.map(template => {
            return {
                // lob: template.lob && Array.isArray(template.lob) ? template.lob.join(", ") : "-", // Convert array to comma-separated string or default to "-"
                // care_type: template.care_type || '',
                "Purpose": template.purpose || '',
                "Form Name": template.name || '',
                "Template ID": template.template_id || '',
                // "RTB ID": template.oldFormId || '',
                // "Sub Category" : template.sub_category||""
            };
        });
        const buffer = BSON.serialize({ data: singleTemplate });

        fs.writeFileSync(
  "100000664.bson",
  buffer,
  "utf8"
);

        // Create a new workbook and add the data
        // const wb = xlsx.utils.book_new();
        // const ws = xlsx.utils.json_to_sheet(formattedData);
        // xlsx.utils.book_append_sheet(wb, ws, "Templates");

        // // Define the file path
        // const filePath = 'HH_Forms_Total.xlsx';

        // // Write the Excel file to the filesystem
        // xlsx.writeFile(wb, filePath);

        // console.log(`Excel file '${filePath}' has been saved successfully.`);
    } catch (error) {
        console.error("Error fetching templates:", error);
    } finally {
        await client.close();
    }
}

// Run the function
fetchAndSaveTemplates();
