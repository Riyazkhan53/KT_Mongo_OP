import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useConnection } from "../App";
import { getTemplateDetail } from "../api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import { ArrowLeft, Copy, Check, Download } from "lucide-react";
import { copyToClipboard } from "../utils/clipboard";

export default function TemplateDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { connection } = useConnection();
  const [template, setTemplate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadTemplate();
  }, [id]);

  async function loadTemplate() {
    setLoading(true);
    setError("");
    try {
      const data = await getTemplateDetail(id, connection.uri, connection.database, connection.collection);
      setTemplate(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    copyToClipboard(JSON.stringify(template, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload() {
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `template_${id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-8 max-w-6xl">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Template {id}</h2>
        {template && (
          <p className="text-gray-500 mt-1">{template.name || "Unnamed template"}</p>
        )}
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Loading template..." />}

      {template && (
        <>
          {/* Meta info */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: "Template ID", value: template.template_id },
              { label: "Category", value: template.category },
              { label: "Care Type", value: template.care_type || "N/A" },
              { label: "Purpose", value: template.purpose || "N/A" },
              { label: "LOB", value: Array.isArray(template.lob) ? template.lob.join(", ") : template.lob || "N/A" },
              { label: "Old Form ID", value: template.oldFormId || "N/A" },
              { label: "Components", value: Array.isArray(template.co) ? template.co.length : 0 },
              { label: "Is Test", value: template.isTest ? "Yes" : "No" },
            ].map((item) => (
              <div key={item.label} className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                <p className="text-xs font-medium text-gray-500 uppercase">{item.label}</p>
                <p className="text-lg font-semibold text-gray-900 mt-0.5 truncate" title={String(item.value)}>
                  {String(item.value)}
                </p>
              </div>
            ))}
          </div>

          {/* Components list */}
          {Array.isArray(template.co) && template.co.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm mb-6 overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50">
                <h3 className="font-semibold text-gray-800">
                  Components ({template.co.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">#</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">CID</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">Version</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">Library</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {template.co.map((c, i) => (
                      <tr key={i} className="hover:bg-gray-50/50">
                        <td className="px-4 py-2 text-gray-400">{i + 1}</td>
                        <td className="px-4 py-2 font-medium text-gray-900">{c.cid}</td>
                        <td className="px-4 py-2 text-gray-600">{c.ver}</td>
                        <td className="px-4 py-2 text-gray-600">{c.lib || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Raw JSON */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">Raw JSON</h3>
              <div className="flex gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied!" : "Copy"}
                </button>
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
              </div>
            </div>
            <pre className="json-viewer p-5 bg-gray-900 text-emerald-300 text-xs">
              {JSON.stringify(template, null, 2)}
            </pre>
          </div>
        </>
      )}
    </div>
  );
}
