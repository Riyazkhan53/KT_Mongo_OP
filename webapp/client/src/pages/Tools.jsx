import React, { useState } from "react";
import { Wrench } from "lucide-react";
import JsonExcelExtractor from "../components/tools/JsonExcelExtractor";
import LinkedTemplatesGenerator from "../components/tools/LinkedTemplatesGenerator";
import RuleKeyGenerator from "../components/tools/RuleKeyGenerator";
import JsonParser from "../components/tools/JsonParser";
import RuleBuilder from "../components/tools/RuleBuilder";
import ExcelToJsonConverter from "../components/tools/ExcelToJsonConverter";
import JsonStringifier from "../components/tools/JsonStringifier";

const TABS = [
  { id: "json-excel", label: "JSON Excel Extractor" },
  { id: "linked-templates", label: "Linked Templates Generator" },
  { id: "rule-keys", label: "Rule Key Generator" },
  { id: "json-parser", label: "JSON Parser" },
  { id: "rule-builder", label: "Rule Builder" },
  { id: "excel-to-json", label: "Excel to JSON" },
  { id: "json-stringifier", label: "JSON Stringifier" },
];

export default function Tools() {
  const [activeTab, setActiveTab] = useState("json-excel");

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Wrench className="w-6 h-6 text-emerald-600" /> Tools
        </h2>
        <p className="text-gray-500 mt-1">Utility tools for template and data operations</p>
      </div>

      {/* Tab bar */}
      <div className="flex flex-wrap border-b border-gray-200 mb-6">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "json-excel" && <JsonExcelExtractor />}
      {activeTab === "linked-templates" && <LinkedTemplatesGenerator />}
      {activeTab === "rule-keys" && <RuleKeyGenerator />}
      {activeTab === "json-parser" && <JsonParser />}
      {activeTab === "rule-builder" && <RuleBuilder />}
      {activeTab === "excel-to-json" && <ExcelToJsonConverter />}
      {activeTab === "json-stringifier" && <JsonStringifier />}
    </div>
  );
}
