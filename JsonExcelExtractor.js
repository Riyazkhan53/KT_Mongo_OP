const { MongoClient } = require('mongodb');
const fs = require('fs');
const { Int32 } = require('bson'); // ✅ Import Int32 from BSON
const xlsx = require('xlsx'); // Import xlsx package for Excel file generation
const { google } = require("googleapis");
const hosTempData = require('./HOS_Template_Component.json'); // Import hospice templates data
const hosCompData = require('./HOS_Components.json'); // Import hospice components data
const { rules } = require ('./rulekeygenerator');
const {admitForms} = require('./Admit_Episodic_Subforms.mongo.js');
const test = require(`./test.json`)
const {ALL_HH_TEMPLATES} = require(`./template_constants.js`)


// Function to fetch templates and save as an Excel sheet
async function fetchAndSaveTemplates() {

async function writeToGoogleSheet(sheetId, sheetName, rows) {
  if (!rows || rows.length === 0) {
    console.log("⚠️ No data to write");
    return;
  }

  const auth = new google.auth.GoogleAuth({
    keyFile: "storied-phalanx-457910-a2-4b6a9f58194a.json",
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const sheets = google.sheets({ version: "v4", auth });

  const range = `${sheetName}!A1:Z`; // wide enough to clear all columns

  // ✅ STEP 1: Clear existing data
  await sheets.spreadsheets.values.clear({
    spreadsheetId: sheetId,
    range,
  });

  // ✅ STEP 2: Prepare new data
  const values = [
    Object.keys(rows[0]),           // header
    ...rows.map(obj => Object.values(obj)), // rows
  ];

  // ✅ STEP 3: Write fresh data
  await sheets.spreadsheets.values.update({
    spreadsheetId: sheetId,
    range: `${sheetName}!A1`,
    valueInputOption: "RAW",
    requestBody: { values },
  });

  console.log(`✅ Sheet "${sheetName}" cleared and updated successfully`);
}


const now = new Date();

const formattedDate = now.toLocaleString("en-US", {
  month: "2-digit",
  day: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true
}).replace(",", " -");

            
            

        // Prepare the data for the Excel file
        const formattedData = hosCompData.map(item => {
            return {
    "Component Name": item.cid,
    "Version": item.ver,
    "Library": item.lib,
    "Used By": item.usedBy.join(", ") // Convert array to comma-separated string
  }
        });

        const formattedDataALL = hosCompData.map(item => {
            return {
    "Component Name": item.cid,
    "Library": item.lib,
    "Version": item.ver,
    "Template Id": `${item.templateId}`, // Convert array to comma-separated string,
  }
        });

        const formattedData1 = hosCompData.filter(item => String(item.templateId).startsWith("2")).map(item => {
            return {
    "Component Name": item.cid,
     "Library": item.lib,
    "Version": item.ver,
    "Template Id": `${item.templateId}`
  }
        });

        const HH_temps = ALL_HH_TEMPLATES.map(item => {
            return {
     "Name": item.name,
    "Template Id": item.template_id,
    "updated_on" : formattedDate
  }
        });

        const test_json = test.map(item => {
            return {
    // "Admit Id": item.admit_id,
     "Keyspace Id": item.keyspace_id
  }
        });

        const ruleGen = Object.keys(rules).map(ruleKey => ({
  ruleKey
}));
        // console.log(test)

        const sheetRows = [];

test.forEach(chart => {
  const admitId = chart.admit_id;

  (chart.contacts || []).filter(item => item.is_cahps_contact && item.roles && !item.roles.some(role => role.value === "Primary Caregiver")).forEach(contact => {
    sheetRows.push({
      "Admit Id": admitId,
      "Patient Id": chart.patient_id || "",
      "Patient Name": chart.patient_name || "",
      "Contact Name": contact.ContactName || "",
      "Is CAHPS Contact": contact.is_cahps_contact ?? false,
      "Roles": Array.isArray(contact.roles)
        ? contact.roles && contact.roles.map((role) => role.value || "").join(", ")
        : null,
        "Primary Caregiver": contact.roles && contact.roles.some(role => role.value === "Primary Caregiver") ? "Yes" : "No"
    });
  });
});
sheetRows.sort((a, b) =>
  String(a["Admit Id"]).localeCompare(String(b["Admit Id"]))
);

        await writeToGoogleSheet(
  "1TEcrzJi3Ie5NzdcJ1KWn4xuD4c9hl1LOsa3rEpYYgKc",
  "Test Json",
  test_json
);
    } 

// Run the function
fetchAndSaveTemplates();
