import React, { useState } from "react";
import {
  testMySQLConnection,
  getMySQLDatabases,
  getMySQLTables,
  executeMySQLQuery,
} from "../api";
import ErrorBanner from "../components/ErrorBanner";
import { Database, Table2, Play, RefreshCw, Server, Save, CheckCircle } from "lucide-react";

const DEFAULT_CONFIG = {
  host: "192.168.7.160",
  port: 3306,
  user: "admin",
  password: "",
  database: "",
};

export default function MySQLExplorer() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [databases, setDatabases] = useState([]);
  const [tables, setTables] = useState([]);
  const [query, setQuery] = useState("SELECT 1");
  const [limit, setLimit] = useState(25);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function updateConfig(key, value) {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }

  async function handleTest() {
    setTesting(true);
    setError("");
    setSuccess("");
    try {
      await testMySQLConnection(config);
      setSuccess("MySQL connection successful.");
    } catch (err) {
      setError(err.message);
    } finally {
      setTesting(false);
    }
  }

  async function loadDatabases() {
    setLoading(true);
    setError("");
    try {
      const res = await getMySQLDatabases(config);
      setDatabases(res.databases || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadTables() {
    if (!config.database) return;
    setLoading(true);
    setError("");
    try {
      const res = await getMySQLTables(config);
      setTables(res.tables || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function selectTable(tableName) {
    const db = config.database || "";
    setQuery(`SELECT * FROM \`${db}\`.\`${tableName}\` LIMIT ${limit}`);
  }

  async function runQuery() {
    setLoading(true);
    setError("");
    setResults(null);
    try {
      const res = await executeMySQLQuery({ ...config, query, limit });
      setResults(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function renderCell(value) {
    if (value === null) return <span className="text-gray-400">NULL</span>;
    if (value === undefined) return "";
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  }

  return (
    <div className="p-8 max-w-7xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Database className="w-6 h-6 text-emerald-600" /> MySQL Explorer
        </h2>
        <p className="text-gray-500 mt-1">Connect to and query the Working CDP MySQL database.</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Host</label>
            <input
              type="text"
              value={config.host}
              onChange={(e) => updateConfig("host", e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Port</label>
            <input
              type="number"
              value={config.port}
              onChange={(e) => updateConfig("port", Number(e.target.value))}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">User</label>
            <input
              type="text"
              value={config.user}
              onChange={(e) => updateConfig("user", e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={config.password}
              onChange={(e) => updateConfig("password", e.target.value)}
              placeholder="leave blank to use server env default"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Database</label>
            <input
              type="text"
              value={config.database}
              onChange={(e) => updateConfig("database", e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              onClick={handleTest}
              disabled={testing}
              className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-800 rounded-lg text-sm font-medium hover:bg-gray-200 disabled:opacity-50 transition-colors border border-gray-200"
            >
              <Server className="w-4 h-4" /> {testing ? "Testing..." : "Test Connection"}
            </button>
            <button
              onClick={loadDatabases}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className="w-4 h-4" /> Load DBs
            </button>
          </div>
        </div>

        {success && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
            <CheckCircle className="w-5 h-5" />
            <span className="text-sm font-medium">{success}</span>
          </div>
        )}

        {databases.length > 0 && (
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-gray-700">Databases:</label>
            <select
              value={config.database}
              onChange={(e) => updateConfig("database", e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white"
            >
              {databases.map((db) => (
                <option key={db} value={db}>{db}</option>
              ))}
            </select>
            <button
              onClick={loadTables}
              disabled={loading}
              className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 disabled:opacity-50"
            >
              <Table2 className="w-4 h-4" /> Load tables
            </button>
          </div>
        )}

        {tables.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <span className="text-sm font-medium text-gray-700 self-center">Tables:</span>
            {tables.map((t) => (
              <button
                key={t}
                onClick={() => selectTable(t)}
                className="px-2.5 py-1 text-xs bg-gray-100 hover:bg-emerald-100 text-gray-700 hover:text-emerald-700 rounded border border-gray-200 transition-colors"
              >
                {t}
              </button>
            ))}
          </div>
        )}

        <ErrorBanner message={error} />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">SQL Query</label>
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            rows={5}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            placeholder="SELECT * FROM `my_table` LIMIT 25"
          />
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700">Limit</label>
            <input
              type="number"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              className="w-24 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>
          <button
            onClick={runQuery}
            disabled={loading || !query.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <Play className="w-4 h-4" /> Run Query
          </button>
        </div>

        {results && (
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-700">
                Results ({results.count || results.data?.length || 0} rows)
              </h3>
            </div>
            <div className="overflow-auto border border-gray-200 rounded-lg">
              <table className="min-w-full text-sm text-left">
                <thead className="bg-gray-50 text-gray-700 font-medium border-b border-gray-200">
                  <tr>
                    {results.columns?.map((col) => (
                      <th key={col.name || col} className="px-4 py-2 whitespace-nowrap">
                        {col.name || col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(results.data || []).map((row, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      {results.columns?.map((col) => {
                        const key = col.name || col;
                        return (
                          <td key={key} className="px-4 py-2 whitespace-nowrap text-gray-800">
                            {renderCell(row[key])}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
