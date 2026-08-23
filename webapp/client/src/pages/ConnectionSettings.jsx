import React, { useState } from "react";
import { useConnection } from "../App";
import { testConnection, getDatabases, getCollections } from "../api";
import ErrorBanner from "../components/ErrorBanner";
import { Settings, Zap, CheckCircle, RefreshCw } from "lucide-react";

export default function ConnectionSettings() {
  const { connection, setConnection } = useConnection();
  const [uri, setUri] = useState(connection.uri);
  const [database, setDatabase] = useState(connection.database);
  const [collection, setCollection] = useState(connection.collection);
  const [databases, setDatabases] = useState([]);
  const [collections, setCollections] = useState([]);
  const [testResult, setTestResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleTest() {
    setLoading(true);
    setError("");
    setTestResult(null);
    try {
      const result = await testConnection(uri, database);
      setTestResult(result);
      if (result.databases) setDatabases(result.databases);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadCollections() {
    try {
      const cols = await getCollections(uri, database);
      setCollections(cols);
    } catch (err) {
      setError(err.message);
    }
  }

  function handleSave() {
    setConnection({ uri, database, collection });
    setTestResult({ success: true, saved: true });
  }

  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Settings className="w-6 h-6 text-emerald-600" /> Connection Settings
        </h2>
        <p className="text-gray-500 mt-1">Configure your MongoDB connection</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">MongoDB URI</label>
          <input
            type="text"
            value={uri}
            onChange={(e) => setUri(e.target.value)}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            placeholder="mongodb://192.168.7.164:27017"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-sm font-medium text-gray-700">Database</label>
            {databases.length > 0 && (
              <span className="text-xs text-gray-400">{databases.length} databases found</span>
            )}
          </div>
          {databases.length > 0 ? (
            <select
              value={database}
              onChange={(e) => setDatabase(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
            >
              {databases.map((db) => (
                <option key={db} value={db}>{db}</option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={database}
              onChange={(e) => setDatabase(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              placeholder="wrk-cdp_plt_ds"
            />
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-sm font-medium text-gray-700">Collection</label>
            <button
              onClick={loadCollections}
              className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
            >
              <RefreshCw className="w-3 h-3" /> Load collections
            </button>
          </div>
          {collections.length > 0 ? (
            <select
              value={collection}
              onChange={(e) => setCollection(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
            >
              {collections.map((col) => (
                <option key={col} value={col}>{col}</option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={collection}
              onChange={(e) => setCollection(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              placeholder="knd_templates"
            />
          )}
        </div>

        <ErrorBanner message={error} />

        {testResult && testResult.success && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
            <CheckCircle className="w-5 h-5" />
            <span className="text-sm font-medium">
              {testResult.saved ? "Settings saved successfully!" : "Connection successful!"}
            </span>
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button
            onClick={handleTest}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2.5 bg-gray-100 text-gray-800 rounded-lg text-sm font-medium hover:bg-gray-200 disabled:opacity-50 transition-colors border border-gray-200"
          >
            <Zap className="w-4 h-4" /> Test Connection
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-colors"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
