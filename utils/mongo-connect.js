const { MongoClient } = require("mongodb");

const uri = "mongodb://192.168.7.164:27017";

/**
 * Connect to MongoDB
 */
async function getCollection(databaseName,collectionName) {
  const client = new MongoClient(uri);
  await client.connect();
  const collection = client.db(databaseName).collection(collectionName);
  return { client, collection };
}

/**
 * Format result into required JSON structure
 */
function formatTemplates(data) {
  return data.map(template => ({
    purpose: template.purpose || "",
    "name": template.name || "",
    "template_id": template.template_id || ""
  }));
}

/**
 * Generic find utility
 * @param {Object} query - Mongo query object
 * @returns {Array} formatted JSON array
 */
async function findTemplates(databaseName="wrk-cdp_plt_ds",collectionName="knd_templates",query = {}) {
  let client;

  try {
    const connection = await getCollection(databaseName,collectionName);
    client = connection.client;
    const collection = connection.collection;

    const result = await collection.find(query).toArray();

    return formatTemplates(result);
  } catch (error) {
    console.error("Error fetching templates:", error);
    throw error;
  } finally {
    if (client) await client.close();
  }
}

module.exports = {
  findTemplates
};
