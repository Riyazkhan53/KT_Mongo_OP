import React, { useState, useEffect } from "react";
import { useConnection } from "../App";
import { getStats } from "../api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import { BarChart3, Layers, Heart, FileText } from "lucide-react";

export default function Dashboard() {
  const { connection } = useConnection();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    setLoading(true);
    setError("");
    try {
      const data = await getStats(connection);
      setStats(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const categoryLabels = {
    0: "Templates",
    1: "Forms",
    2: "Sub-Forms",
    3: "Orders",
  };

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
        <p className="text-gray-500 mt-1">
          Overview of templates in <span className="font-medium text-gray-700">{connection.database}</span>
        </p>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Fetching stats..." />}

      {stats && (
        <>
          {/* Total card */}
          <div className="mb-8">
            <div className="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl p-6 text-white shadow-lg">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/20 rounded-xl">
                  <FileText className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-emerald-100 text-sm font-medium">Total Documents</p>
                  <p className="text-4xl font-bold">{stats.total.toLocaleString()}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Category breakdown */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-emerald-600" /> By Category
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {stats.byCategory.map((item) => (
                <div
                  key={item.category}
                  className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow"
                >
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Category {item.category}
                  </p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">
                    {item.count.toLocaleString()}
                  </p>
                  <p className="text-sm text-gray-400 mt-0.5">
                    {categoryLabels[item.category] || `Cat ${item.category}`}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Care Type breakdown */}
          <div>
            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-500" /> By Care Type
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {stats.byCareType.slice(0, 12).map((item) => (
                <div
                  key={item.careType}
                  className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow"
                >
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {item.careType || "N/A"}
                  </p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">
                    {item.count.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={loadStats}
            className="mt-8 px-5 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
          >
            Refresh Stats
          </button>
        </>
      )}
    </div>
  );
}
