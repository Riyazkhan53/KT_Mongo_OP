import React, { useState, createContext, useContext } from "react";
import { BrowserRouter, Routes, Route, NavLink } from "react-router-dom";
import {
  Database,
  FileSearch,
  LayoutGrid,
  Box,
  BarChart3,
  Search,
  Settings,
  FolderOutput,
  Wrench,
  PenLine,
  Bookmark,
  Paintbrush,
  TextSearch,
  DatabaseZap,
  ShieldCheck,
  FileCode,
  Table2,
  Send,
  Layers,
  User,
  FilePenLine,
} from "lucide-react";
import Dashboard from "./pages/Dashboard";
import FetchTemplates from "./pages/FetchTemplates";
import QueryBuilder from "./pages/QueryBuilder";
import TemplatesByIds from "./pages/TemplatesByIds";
import Components from "./pages/Components";
import TemplateDetail from "./pages/TemplateDetail";
import ConnectionSettings from "./pages/ConnectionSettings";
import ExportFiles from "./pages/ExportFiles";
import Tools from "./pages/Tools";
import MongoOperations from "./pages/MongoOperations";
import PredefinedQueries from "./pages/PredefinedQueries";
import ComponentDev from "./pages/ComponentDev";
import TemplateSearch from "./pages/TemplateSearch";
import MongoExplorer from "./pages/MongoExplorer";
import RulesSearch from "./pages/RulesSearch";
import SqlGenerator from "./pages/SqlGenerator";
import MySQLExplorer from "./pages/MySQLExplorer";
import PostmanExplorer from "./pages/PostmanExplorer";
import DataCorrection from "./pages/DataCorrection";
import KndChartActions from "./pages/KndChartActions";
import PersonalSpace from "./pages/PersonalSpace";

export const ConnectionContext = createContext();

export function useConnection() {
  return useContext(ConnectionContext);
}

const NAV_ITEMS = [
  { to: "/", icon: BarChart3, label: "Dashboard" },
  { to: "/search", icon: TextSearch, label: "Template Search" },
  { to: "/fetch", icon: FileSearch, label: "Fetch Templates" },
  { to: "/query", icon: Search, label: "Query Builder" },
  { to: "/by-ids", icon: LayoutGrid, label: "By Template IDs" },
  { to: "/components", icon: Box, label: "Components" },
  { to: "/rules", icon: ShieldCheck, label: "Rules Search" },
  { to: "/export-files", icon: FolderOutput, label: "Export to Files" },
  { to: "/explorer", icon: DatabaseZap, label: "Mongo Explorer" },
  { to: "/mongo-ops", icon: PenLine, label: "Mongo Operations" },
  { to: "/predefined", icon: Bookmark, label: "Predefined Queries" },
  { to: "/component-dev", icon: Paintbrush, label: "Component Dev" },
  { to: "/knd-chart-actions", icon: Layers, label: "KND & Chart Actions" },
  { to: "/tools", icon: Wrench, label: "Tools" },
  { to: "/sql-generator", icon: FileCode, label: "SQL Generator" },
  { to: "/mysql", icon: Table2, label: "MySQL Explorer" },
  { to: "/postman", icon: Send, label: "Postman Explorer" },
  { to: "/data-correction", icon: FilePenLine, label: "Data Correction" },
  { to: "/personal-space", icon: User, label: "Personal Space" },
  { to: "/settings", icon: Settings, label: "Connection" },
];

export default function App() {
  const [connection, setConnection] = useState({
    uri: "mongodb://192.168.7.164:27017",
    database: "wrk-cdp_plt_ds",
    collection: "knd_templates",
  });

  return (
    <ConnectionContext.Provider value={{ connection, setConnection }}>
      <BrowserRouter>
        <div className="flex h-screen bg-gray-50">
          {/* Sidebar */}
          <aside className="w-64 bg-gray-900 text-gray-100 flex flex-col flex-shrink-0">
            <div className="p-5 border-b border-gray-700">
              <div className="flex items-center gap-3">
                <Database className="w-7 h-7 text-emerald-400" />
                <div>
                  <h1 className="text-lg font-bold tracking-tight">MongoOp</h1>
                  <p className="text-xs text-gray-400">Template Manager</p>
                </div>
              </div>
            </div>

            <nav className="flex-1 py-4 px-3 space-y-1">
              {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === "/"}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-emerald-600/20 text-emerald-400"
                        : "text-gray-400 hover:text-gray-200 hover:bg-gray-800"
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </NavLink>
              ))}
            </nav>

            <div className="p-4 border-t border-gray-700">
              <div className="text-xs text-gray-500 space-y-1">
                <p className="truncate" title={connection.uri}>
                  <span className="text-gray-400">URI:</span> {connection.uri}
                </p>
                <p>
                  <span className="text-gray-400">DB:</span> {connection.database}
                </p>
                <p>
                  <span className="text-gray-400">Col:</span> {connection.collection}
                </p>
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <main className="flex-1 overflow-auto">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/search" element={<TemplateSearch />} />
              <Route path="/fetch" element={<FetchTemplates />} />
              <Route path="/query" element={<QueryBuilder />} />
              <Route path="/by-ids" element={<TemplatesByIds />} />
              <Route path="/components" element={<Components />} />
              <Route path="/rules" element={<RulesSearch />} />
              <Route path="/export-files" element={<ExportFiles />} />
              <Route path="/knd-chart-actions" element={<KndChartActions />} />
              <Route path="/tools" element={<Tools />} />
              <Route path="/sql-generator" element={<SqlGenerator />} />
              <Route path="/explorer" element={<MongoExplorer />} />
              <Route path="/mongo-ops" element={<MongoOperations />} />
              <Route path="/predefined" element={<PredefinedQueries />} />
              <Route path="/component-dev" element={<ComponentDev />} />
              <Route path="/mysql" element={<MySQLExplorer />} />
              <Route path="/postman" element={<PostmanExplorer />} />
              <Route path="/data-correction" element={<DataCorrection />} />
              <Route path="/personal-space" element={<PersonalSpace />} />
              <Route path="/template/:id" element={<TemplateDetail />} />
              <Route path="/settings" element={<ConnectionSettings />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </ConnectionContext.Provider>
  );
}
