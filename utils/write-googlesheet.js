const { google } = require("googleapis");

/**
 * Format date as: MM/DD/YYYY - HH:MM AM/PM
 */
function formatDateTime(date = new Date()) {
  return date
    .toLocaleString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    })
    .replace(",", " -");
}

/**
 * Write JSON rows to Google Sheet
 *
 * @param {string} sheetId
 * @param {string} sheetName
 * @param {Array} rows (array of objects)
 * @param {string} keyFilePath
 */
async function writeToGoogleSheet(sheetId, sheetName, rows, keyFilePath) {
  if (!rows || rows.length === 0) {
    console.log("⚠ No rows provided");
    return;
  }

  const auth = new google.auth.GoogleAuth({
    keyFile: keyFilePath,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const sheets = google.sheets({ version: "v4", auth });

  const values = [
    Object.keys(rows[0]),
    ...rows.map(obj => Object.values(obj))
  ];

  await sheets.spreadsheets.values.update({
    spreadsheetId: sheetId,
    range: `${sheetName}!A1`,
    valueInputOption: "RAW",
    requestBody: { values }
  });

  console.log("✅ Google Sheet updated successfully!");
}

module.exports = {
  writeToGoogleSheet,
  formatDateTime
};
