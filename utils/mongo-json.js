const { MongoClient } = require("mongodb");
const fs = require("fs");
const path = require("path");

const uri = "mongodb://192.168.7.164:27017";
const databaseName = "wrk-cdp_plt_ds";

/**
 * Generic function to fetch data and save as JSON file
 * 
 * @param {string} collectionName
 * @param {object} query
 * @param {string} outputFileName
 * @param {function} formatter (optional)
 */
async function fetchAndSaveAsJson(
  collectionName,
  query = {},
  outputFileName = "output.json",
  formatter = null
) {
  const client = new MongoClient(uri);

  try {
    await client.connect();
    const collection = client.db(databaseName).collection(collectionName);

    console.log("Fetching data...");
    const data = await collection.find(query).toArray();

    // Apply formatter if provided
    const finalData = formatter ? formatter(data) : data;

    const filePath = path.join(__dirname, outputFileName);

    fs.writeFileSync(
      filePath,
      JSON.stringify(finalData, null, 2),
      "utf-8"
    );

    console.log(`✅ File saved successfully at: ${filePath}`);
  } catch (error) {
    console.error("❌ Error:", error);
  } finally {
    await client.close();
  }
}

module.exports = {
  fetchAndSaveAsJson
};
