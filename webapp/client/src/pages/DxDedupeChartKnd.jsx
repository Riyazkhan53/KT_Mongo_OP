import React, { useRef, useState } from "react";
import { Upload, Eye, Send, Download, Loader2, X, ChevronDown } from "lucide-react";
import { executePostmanRequest } from "../api";
import { parseDxInput, planDxFix, DX_COMPONENT, DX_TS_BUMP, DX_MATCH_FIELDS } from "../utils/dxDedupe";

// Diagnosis dedupe for Chart + KND.
// Per row: GET Chart diagnosis → GET KND → plan (preview) → POST Chart (marked duplicates) → PUT KND (chart list, ts + bump).
const STATUS_STYLE = {
  pending: "bg-gray-100 text-gray-600",
  loading: "bg-blue-100 text-blue-700",
  ready: "bg-amber-100 text-amber-800",
  no_change: "bg-gray-100 text-gray-600",
  error: "bg-red-100 text-red-700",
  updated: "bg-emerald-100 text-emerald-700",
  failed: "bg-red-100 text-red-700",
  skipped: "bg-gray-100 text-gray-500",
};

const SAMPLE = '[\n  { "admit_id": "15135", "careperiod_id": "6aaf87cb5b3cc68d7ed0b42d", "keyspace_id": "01M63S6S2T31S5P16P0B2HK01C" },\n  { "admit_id": "15135", "careperiod_id": "6aaf87cb5b3cc68d7ed0b42d" },\n  { "keyspace_id": "01M63S6S2T31S5P16P0B2HK01C" }\n]\n\nall three = chart + KND (KND gets the chart list)\nadmit_id + careperiod_id only = chart only\nkeyspace_id only = KND only (dedupes the KND list itself)';
const DELAY_MS = 200;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function download(name, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function DxDedupeChartKnd({ baseUrl, buildHeaders, showProgressToast }) {
  const [input, setInput] = useState("");
  const [matchFields, setMatchFields] = useState(DX_MATCH_FIELDS);
  const [keep, setKeep] = useState("newest");
  const [bump, setBump] = useState(DX_TS_BUMP);
  const [rows, setRows] = useState([]);
  const [phase, setPhase] = useState("idle"); // idle | preview | update
  const [error, setError] = useState("");
  const [open, setOpen] = useState({});
  const stopRef = useRef(false);
  const busy = phase !== "idle";

  function authError(headers) {
    return headers.Authorization && headers.Cookie ? "" : "Set the Bearer token and cookie in Data Correction first.";
  }

  async function getJson(url, label, headers) {
    const response = await executePostmanRequest({ method: "GET", url, headers });
    if (response.status < 200 || response.status >= 300) {
      const err = new Error(`${label} returned ${response.status} ${response.statusText || ""}`.trim());
      err.status = response.status;
      throw err;
    }
    return typeof response.body === "string" ? JSON.parse(response.body) : response.body;
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setInput(await file.text());
    e.target.value = "";
  }

  async function preview() {
    setError("");
    const { rows: parsed, error: parseError } = parseDxInput(input);
    if (parseError) return setError(parseError);
    if (!parsed.length) return setError("No rows in the input.");
    const headers = buildHeaders();
    const auth = authError(headers);
    if (auth) return setError(auth);

    stopRef.current = false;
    setPhase("preview");
    setOpen({});
    const next = parsed.map((row) => ({ row, status: "pending" }));
    setRows([...next]);
    for (let i = 0; i < next.length; i++) {
      if (stopRef.current) {
        for (let j = i; j < next.length; j++) next[j] = { ...next[j], status: "skipped", message: "Stopped" };
        break;
      }
      const { row } = next[i];
      next[i] = { ...next[i], status: "loading" };
      setRows([...next]);
      try {
        const chartBody = row.mode === "knd" ? null : await getJson(
          `${baseUrl}/cdocp/v1/charts/${encodeURIComponent(row.admitId)}/${encodeURIComponent(row.carePeriodId)}/fields?n=diagnosis`,
          "GET Chart", headers);
        const kndBody = row.mode === "chart" ? null : await getJson(`${baseUrl}/cdocp/v1/${encodeURIComponent(row.keyspaceId)}/docs`, "GET KND", headers);
        const plan = planDxFix({ row, chartBody, kndBody, matchFields, keep, bump: Number(bump) || DX_TS_BUMP, component: DX_COMPONENT });
        next[i] = { row, status: plan.status, message: plan.message, plan, previewedAt: new Date().toISOString() };
      } catch (err) {
        next[i] = { row, status: "error", message: err.message || "Request failed", previewedAt: new Date().toISOString() };
        if (err.status === 401 || err.status === 403) {
          for (let j = i + 1; j < next.length; j++) next[j] = { ...next[j], status: "skipped", message: "Skipped after authorization failure" };
          setRows([...next]);
          break;
        }
      }
      setRows([...next]);
    }
    setPhase("idle");
  }

  async function update() {
    const targets = rows.map((r, index) => ({ r, index })).filter(({ r }) => r.status === "ready");
    if (!targets.length) return;
    const chartCount = targets.filter(({ r }) => r.plan.chartUpdateBody).length;
    const kndCount = targets.filter(({ r }) => r.plan.kndUpdateBody).length;
    if (!window.confirm(`Update ${targets.length} row(s)?\n\nUPDATE Chart (diagnosis): ${chartCount}\nUPDATE KND (${DX_COMPONENT}): ${kndCount}\n\nChart is updated first; if it fails, that row's KND is not updated.`)) return;
    const headers = buildHeaders();
    const auth = authError(headers);
    if (auth) return setError(auth);

    stopRef.current = false;
    setPhase("update");
    const next = [...rows];
    for (const [pos, { r, index }] of targets.entries()) {
      if (stopRef.current) {
        for (const { index: rest } of targets.slice(pos)) next[rest] = { ...next[rest], status: "skipped", message: "Stopped before update" };
        break;
      }
      const { row, plan } = r;
      const result = { chartStatus: null, kndStatus: null };
      let authFailed = false;
      try {
        if (plan.chartUpdateBody) {
          const res = await executePostmanRequest({
            method: "POST",
            url: `${baseUrl}/cdocp/v1/charts/${encodeURIComponent(row.admitId)}/diagnosis`,
            headers,
            body: JSON.stringify(plan.chartUpdateBody, null, 4),
          });
          result.chartStatus = res.status;
          result.chartResponse = res.body;
          authFailed = res.status === 401 || res.status === 403;
          if (res.status < 200 || res.status >= 300) throw new Error(`UPDATE Chart returned ${res.status} ${res.statusText || ""}`.trim() + " — KND not updated");
        }
        if (plan.kndUpdateBody) {
          const res = await executePostmanRequest({
            method: "PUT",
            url: `${baseUrl}/syncp/v1/knd/${encodeURIComponent(row.keyspaceId)}/comps`,
            headers,
            body: JSON.stringify(plan.kndUpdateBody),
          });
          result.kndStatus = res.status;
          result.kndResponse = res.body;
          authFailed = res.status === 401 || res.status === 403;
          if (res.status < 200 || res.status >= 300) throw new Error(`UPDATE KND returned ${res.status} ${res.statusText || ""}`.trim() + (plan.chartUpdateBody ? " (chart was already updated)" : ""));
        }
        next[index] = { ...r, updatedAt: new Date().toISOString(), status: "updated", message: [plan.chartUpdateBody && `chart ${result.chartStatus}`, plan.kndUpdateBody && `KND ${result.kndStatus}`].filter(Boolean).join(" · "), result };
      } catch (err) {
        next[index] = { ...r, updatedAt: new Date().toISOString(), status: "failed", message: err.message || "Update failed", result };
      }
      if (authFailed) {
        for (const { index: rest } of targets.slice(pos + 1)) next[rest] = { ...next[rest], status: "skipped", message: "Skipped after authorization failure" };
      }
      setRows([...next]);
      const done = next.filter((x) => x.status === "updated").length;
      const failed = next.filter((x) => x.status === "failed").length;
      showProgressToast?.(failed && !done ? "error" : "success", `Dx dedupe: ${done}/${targets.length} updated`, `${pos + 1}/${targets.length} processed${failed ? ` · ${failed} failed` : ""}`);
      if (authFailed) break;
      await sleep(DELAY_MS);
    }
    setPhase("idle");
  }

  const counts = rows.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});
  const readyCount = counts.ready || 0;

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Diagnosis Dedupe — Chart + KND</h2>
        <p className="text-sm text-gray-500 mt-1">
          For each row: GET Chart <code>diagnosis</code> for the care period, mark duplicate diagnoses <code>isDeleted: true</code> (ts + {bump}),
          then GET KND and set <code>{DX_COMPONENT}</code> diagnosis to the same chart list with the component ts + {bump}.
          Preview first; nothing is written until you click Update.
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-gray-700">Input — all three IDs for chart + KND, admit_id + careperiod_id for chart only, keyspace_id for KND only</label>
          <label className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 cursor-pointer font-medium">
            <Upload className="w-3.5 h-3.5" /> Upload JSON
            <input type="file" accept=".json,application/json" className="hidden" onChange={handleFile} />
          </label>
        </div>
        <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder={SAMPLE} rows={6}
          className="w-full font-mono text-xs border border-gray-300 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
      </div>

      <div className="flex flex-wrap gap-4 items-end">
        <label className="text-xs text-gray-600">Duplicate when these match
          <input value={matchFields} onChange={(e) => setMatchFields(e.target.value)} className="block mt-1 w-56 border border-gray-300 rounded px-2 py-1 text-sm" />
        </label>
        <label className="text-xs text-gray-600">Keep
          <select value={keep} onChange={(e) => setKeep(e.target.value)} className="block mt-1 border border-gray-300 rounded px-2 py-1 text-sm">
            <option value="newest">newest ts</option>
            <option value="oldest">oldest ts</option>
          </select>
        </label>
        <label className="text-xs text-gray-600">ts bump (ms)
          <input type="number" value={bump} onChange={(e) => setBump(e.target.value)} className="block mt-1 w-28 border border-gray-300 rounded px-2 py-1 text-sm" />
        </label>
      </div>

      {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</div>}

      <div className="flex flex-wrap gap-2">
        <button onClick={preview} disabled={busy}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50">
          {phase === "preview" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />} Preview
        </button>
        <button onClick={update} disabled={busy || !readyCount}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 disabled:opacity-50">
          {phase === "update" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Update {readyCount} row{readyCount === 1 ? "" : "s"}
        </button>
        {busy && (
          <button onClick={() => { stopRef.current = true; }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-red-300 text-red-700 text-sm font-medium hover:bg-red-50">
            <X className="w-4 h-4" /> Stop
          </button>
        )}
        {rows.length > 0 && (
          <button onClick={() => download(`dx_dedupe_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`, rows)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50">
            <Download className="w-4 h-4" /> Download plan / results
          </button>
        )}
      </div>

      {rows.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-gray-600 flex flex-wrap gap-3">
            {Object.entries(counts).map(([k, v]) => <span key={k}><span className={`px-2 py-0.5 rounded ${STATUS_STYLE[k] || ""}`}>{k}</span> {v}</span>)}
          </div>
          <div className="border border-gray-200 rounded-lg divide-y divide-gray-100">
            {rows.map((r, i) => {
              const p = r.plan;
              return (
                <div key={i} className="text-sm">
                  <div className="flex items-center gap-3 px-3 py-2">
                    <button onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))} disabled={!p} className="text-gray-500 disabled:opacity-30">
                      <ChevronDown className={`w-4 h-4 transition-transform ${open[i] ? "" : "-rotate-90"}`} />
                    </button>
                    <span className={`px-2 py-0.5 rounded text-xs ${STATUS_STYLE[r.status] || ""}`}>{r.status}</span>
                    <span className="px-1.5 py-0.5 rounded text-xs bg-indigo-50 text-indigo-700">{{ both: "chart + KND", chart: "chart only", knd: "KND only" }[r.row.mode]}</span>
                    <span className="font-mono text-xs text-gray-700">{[r.row.admitId, r.row.carePeriodId, r.row.keyspaceId].filter(Boolean).join(" / ")}</span>
                    {p && p.chart && <span className="text-xs text-gray-500">chart {p.chart.count} dx, {p.chart.markedDeleted} to delete</span>}
                    {p && p.knd && <span className="text-xs text-gray-500">KND {p.knd.countBefore} → {p.knd.countAfter}, ts {p.knd.oldTs} → {p.knd.newTs ?? "same"}</span>}
                    {r.message && <span className="text-xs text-gray-500 truncate">{r.message}</span>}
                    {(r.updatedAt || r.previewedAt) && (
                      <span className="ml-auto shrink-0 text-xs text-gray-400" title={r.updatedAt ? "Updated at" : "Previewed at"}>
                        {r.updatedAt ? "updated" : "previewed"} {new Date(r.updatedAt || r.previewedAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                  {open[i] && p && (
                    <div className="px-10 pb-3 space-y-2 text-xs">
                      {p.chart?.duplicateGroups?.length > 0 && (
                        <div>
                          <div className="font-semibold text-gray-700">Chart duplicates</div>
                          {p.chart.duplicateGroups.map((g, gi) => (
                            <div key={gi} className="font-mono text-gray-600">{g.key}: keep {g.keptId}, delete {g.deletedIds.join(", ")}</div>
                          ))}
                        </div>
                      )}
                      {p.knd?.duplicateGroups?.length > 0 && (
                        <div>
                          <div className="font-semibold text-gray-700">KND duplicates</div>
                          {p.knd.duplicateGroups.map((g, gi) => (
                            <div key={gi} className="font-mono text-gray-600">{g.key}: keep {g.keptId}, delete {g.deletedIds.join(", ")}</div>
                          ))}
                        </div>
                      )}
                      {p.knd && (
                        <div className="font-mono text-gray-600">
                          KND removed: {p.knd.removedIds.join(", ") || "—"}<br />
                          KND added: {p.knd.addedIds.join(", ") || "—"}<br />
                          KND changed: {p.knd.changedIds.join(", ") || "—"}
                        </div>
                      )}
                      <details>
                        <summary className="cursor-pointer text-emerald-700">Request bodies</summary>
                        <pre className="mt-2 max-h-96 overflow-auto bg-gray-50 border border-gray-200 rounded p-2">
                          {JSON.stringify({ chartUpdateBody: p.chartUpdateBody ?? null, kndUpdateBody: p.kndUpdateBody ?? null }, null, 2)}
                        </pre>
                      </details>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
