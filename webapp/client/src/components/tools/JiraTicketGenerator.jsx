import React, { useState, useMemo } from "react";
import { Send, Eye, EyeOff, Copy, Check, RotateCcw, Ticket, AlertCircle, CheckCircle, ExternalLink, KeyRound, Mail, Building2, Tag, User, FolderKanban, AlignLeft, Type, LayoutList, Package } from "lucide-react";
import { createJiraTicket } from "../../api";
import { copyToClipboard } from "../../utils/clipboard";

const ISSUE_TYPES = ["Task", "Story", "Bug", "Epic", "Sub-task"];
const PRIORITIES = ["Highest", "High", "Medium", "Low", "Lowest"];

function parseCommaList(value) {
  return value
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
}

function buildPayload(values) {
  const fields = {
    project: { key: values.projectKey.trim().toUpperCase() },
    summary: values.summary.trim(),
    description: {
      type: "doc",
      version: 1,
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: values.description || "" }],
        },
      ],
    },
    issuetype: { name: values.issueType },
  };

  if (values.priority) {
    fields.priority = { name: values.priority };
  }

  const labels = parseCommaList(values.labels);
  if (labels.length) fields.labels = labels;

  const components = parseCommaList(values.components);
  if (components.length) fields.components = components.map(name => ({ name }));

  const assignee = values.assignee.trim();
  if (assignee) {
    fields.assignee = assignee.includes("@") ? { emailAddress: assignee } : { accountId: assignee };
  }

  const reporter = values.reporter.trim();
  if (reporter) {
    fields.reporter = reporter.includes("@") ? { emailAddress: reporter } : { accountId: reporter };
  }

  const parentKey = values.parentKey.trim();
  if (values.issueType === "Sub-task" && parentKey) {
    fields.parent = { key: parentKey.toUpperCase() };
  }

  let customFields = {};
  if (values.customFields.trim()) {
    try {
      customFields = JSON.parse(values.customFields);
    } catch {
      // ignore invalid JSON for preview; server will not merge it
    }
  }

  const protectedKeys = new Set([
    "project", "summary", "description", "issuetype", "priority",
    "labels", "components", "assignee", "reporter", "parent",
  ]);
  Object.entries(customFields).forEach(([key, value]) => {
    if (key && !protectedKeys.has(key)) fields[key] = value;
  });

  return { fields };
}

export default function JiraTicketGenerator() {
  const [values, setValues] = useState({
    baseUrl: "",
    email: "",
    apiToken: "",
    projectKey: "",
    issueType: "Task",
    parentKey: "",
    summary: "",
    description: "",
    priority: "Medium",
    labels: "",
    components: "",
    assignee: "",
    reporter: "",
    customFields: "",
  });

  const [showToken, setShowToken] = useState(false);
  const [showPayload, setShowPayload] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [copiedPayload, setCopiedPayload] = useState(false);

  const payload = useMemo(() => buildPayload(values), [values]);

  const update = (key, value) => {
    setValues(prev => ({ ...prev, [key]: value }));
    setResult(null);
    setError("");
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    setError("");

    try {
      const labels = parseCommaList(values.labels);
      const components = parseCommaList(values.components);
      const data = await createJiraTicket({
        baseUrl: values.baseUrl.trim(),
        email: values.email.trim(),
        apiToken: values.apiToken,
        projectKey: values.projectKey.trim().toUpperCase(),
        summary: values.summary.trim(),
        description: values.description,
        issueType: values.issueType,
        priority: values.priority,
        labels,
        components,
        assignee: values.assignee.trim(),
        reporter: values.reporter.trim(),
        parentKey: values.issueType === "Sub-task" ? values.parentKey.trim() : "",
        customFields: values.customFields.trim() ? JSON.parse(values.customFields) : {},
      });
      setResult(data);
    } catch (err) {
      setError(err.message || "Failed to create ticket");
    } finally {
      setLoading(false);
    }
  }

  function handleCopyPayload() {
    copyToClipboard(JSON.stringify(payload, null, 2));
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  }

  function handleReset() {
    setValues({
      baseUrl: "",
      email: "",
      apiToken: "",
      projectKey: "",
      issueType: "Task",
      parentKey: "",
      summary: "",
      description: "",
      priority: "Medium",
      labels: "",
      components: "",
      assignee: "",
      reporter: "",
      customFields: "",
    });
    setResult(null);
    setError("");
    setShowPayload(false);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Connection */}
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-slate-500" /> Connection
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Jira Base URL</label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  required
                  value={values.baseUrl}
                  onChange={e => update("baseUrl", e.target.value)}
                  placeholder="https://yourcompany.atlassian.net"
                  className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={values.email}
                  onChange={e => update("email", e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">API Token</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showToken ? "text" : "password"}
                  required
                  value={values.apiToken}
                  onChange={e => update("apiToken", e.target.value)}
                  placeholder="Jira API token"
                  className="w-full pl-9 pr-9 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowToken(v => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Ticket fields */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <Ticket className="w-4 h-4 text-slate-500" /> Ticket Details
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Project Key</label>
              <div className="relative">
                <FolderKanban className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={values.projectKey}
                  onChange={e => update("projectKey", e.target.value)}
                  placeholder="PROJ"
                  className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Issue Type</label>
              <div className="relative">
                <Type className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={values.issueType}
                  onChange={e => update("issueType", e.target.value)}
                  className="w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none appearance-none bg-white"
                >
                  {ISSUE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Priority</label>
              <div className="relative">
                <LayoutList className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={values.priority}
                  onChange={e => update("priority", e.target.value)}
                  className="w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none appearance-none bg-white"
                >
                  <option value="">— None —</option>
                  {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
          </div>

          {values.issueType === "Sub-task" && (
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Parent Key</label>
              <input
                type="text"
                required
                value={values.parentKey}
                onChange={e => update("parentKey", e.target.value)}
                placeholder="PROJ-123"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Summary</label>
            <input
              type="text"
              required
              value={values.summary}
              onChange={e => update("summary", e.target.value)}
              placeholder="Short summary of the ticket"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1 flex items-center gap-1.5">
              <AlignLeft className="w-3.5 h-3.5" /> Description
            </label>
            <textarea
              value={values.description}
              onChange={e => update("description", e.target.value)}
              rows={6}
              placeholder="Describe the ticket, acceptance criteria, steps to reproduce, etc."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" /> Labels
              </label>
              <input
                type="text"
                value={values.labels}
                onChange={e => update("labels", e.target.value)}
                placeholder="frontend, bug, sprint-12 (comma separated)"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" /> Components
              </label>
              <input
                type="text"
                value={values.components}
                onChange={e => update("components", e.target.value)}
                placeholder="api, ui (comma separated)"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" /> Assignee
              </label>
              <input
                type="text"
                value={values.assignee}
                onChange={e => update("assignee", e.target.value)}
                placeholder="accountId or email@example.com"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" /> Reporter
              </label>
              <input
                type="text"
                value={values.reporter}
                onChange={e => update("reporter", e.target.value)}
                placeholder="accountId or email@example.com"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Custom Fields (JSON)</label>
            <textarea
              value={values.customFields}
              onChange={e => update("customFields", e.target.value)}
              rows={3}
              placeholder='{ "customfield_10001": { "value": "Option A" } }'
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {loading ? "Creating…" : "Create Ticket"}
          </button>
          <button
            type="button"
            onClick={() => setShowPayload(v => !v)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            {showPayload ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showPayload ? "Hide Payload" : "Preview Payload"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
        </div>
      </form>

      {showPayload && (
        <div className="bg-gray-900 rounded-xl border border-gray-700 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-100">Payload Preview</h3>
            <button
              onClick={handleCopyPayload}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-gray-800 text-gray-200 rounded-lg hover:bg-gray-700 transition-colors"
            >
              {copiedPayload ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedPayload ? "Copied!" : "Copy"}
            </button>
          </div>
          <pre className="text-xs text-gray-300 font-mono overflow-auto max-h-[300px] whitespace-pre-wrap break-all">
            {JSON.stringify(payload, null, 2)}
          </pre>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Failed to create ticket</p>
            <p className="text-red-600">{error}</p>
          </div>
        </div>
      )}

      {result && (
        <div className="flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm">
          <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-2">
            <p className="font-semibold text-emerald-800">Ticket created successfully</p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-800 font-mono font-medium rounded-lg">
                <Ticket className="w-3.5 h-3.5" /> {result.key}
              </span>
              <a
                href={result.browseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-700 hover:text-emerald-900 font-medium hover:underline"
              >
                <ExternalLink className="w-4 h-4" /> Open in Jira
              </a>
            </div>
            <p className="text-xs text-emerald-700 font-mono">{result.self}</p>
          </div>
        </div>
      )}
    </div>
  );
}
