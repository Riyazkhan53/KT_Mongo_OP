import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Upload,
  FileText,
  XCircle,
  CheckCircle2,
  AlertTriangle,
  Info,
  ChevronDown,
  ChevronRight,
  Search,
  Download,
  RotateCcw,
  ShieldCheck,
  ClipboardPaste,
} from "lucide-react";
import { parseOasisXml } from "../../utils/oasisCms/xml";
import { validateRecord, itemCode } from "../../utils/oasisCms/engine";

const SEVERITY_STYLE = {
  Fatal: { badge: "bg-red-100 text-red-700 border-red-200", icon: XCircle, iconCls: "text-red-600" },
  Warning: { badge: "bg-amber-100 text-amber-800 border-amber-200", icon: AlertTriangle, iconCls: "text-amber-600" },
  Info: { badge: "bg-sky-100 text-sky-700 border-sky-200", icon: Info, iconCls: "text-sky-600" },
};

const STATUS = {
  REJECTED: { label: "Rejected", sub: "CMS would reject this record (fatal errors).", cls: "bg-red-50 border-red-200 text-red-800", Icon: XCircle, iconCls: "text-red-600" },
  ACCEPTED_WITH_WARNINGS: { label: "Accepted with warnings", sub: "No fatal errors. CMS would accept the record and return warnings.", cls: "bg-amber-50 border-amber-200 text-amber-900", Icon: AlertTriangle, iconCls: "text-amber-600" },
  ACCEPTED: { label: "Accepted", sub: "No fatal errors or warnings in the checks that were run.", cls: "bg-emerald-50 border-emerald-200 text-emerald-800", Icon: CheckCircle2, iconCls: "text-emerald-600" },
};

function SeverityBadge({ severity }) {
  const s = SEVERITY_STYLE[severity] || SEVERITY_STYLE.Info;
  return <span className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${s.badge}`}>{severity}</span>;
}

function ValueChip({ name, value, spec, failing }) {
  const it = spec.items[name];
  const label = it?.values?.find((v) => v.v === value)?.t;
  return (
    <span
      title={`${it?.d || name}${label ? `\n${value} = ${label}` : ""}`}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-xs ${
        failing ? "bg-red-50 border-red-200 text-red-800" : "bg-gray-50 border-gray-200 text-gray-700"
      }`}
    >
      {name}
      <span className="text-gray-400">=</span>
      <b>{value === "" ? "∅" : value}</b>
    </span>
  );
}

function RuleText({ text }) {
  const lines = String(text || "")
    .split(/\n+|\s+(?=\(?[a-f]\)\s)/)
    .map((l) => l.trim())
    .filter(Boolean);
  return (
    <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 space-y-1">
      {lines.map((l, i) => (
        <div key={i}>{l}</div>
      ))}
    </div>
  );
}

function FindingRow({ f, spec }) {
  const [open, setOpen] = useState(false);
  const failing = new Set(f.failing || []);
  return (
    <div className="px-4 py-3 border-t border-gray-100 first:border-t-0 hover:bg-gray-50/60">
      <div className="flex items-start gap-3">
        <SeverityBadge severity={f.severity} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="font-mono font-semibold text-gray-900">{f.edit}</span>
            <span className="text-xs text-gray-500">{f.type}</span>
            {f.label && f.label.length <= 2 && <span className="text-xs text-gray-500">clause ({f.label})</span>}
          </div>
          <p className="text-sm text-gray-800 mt-1">{f.message}</p>
          {f.details?.length > 0 && (
            <ul className="mt-1.5 space-y-0.5">
              {f.details.map((d, i) => (
                <li key={i} className="text-xs text-red-700 flex gap-1.5">
                  <span>→</span>
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          )}
          {f.items.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {f.items.map(([n, v]) => (
                <ValueChip key={n} name={n} value={v} spec={spec} failing={failing.has(n)} />
              ))}
            </div>
          )}
          {f.ruleText && (
            <button onClick={() => setOpen((o) => !o)} className="mt-2 text-xs font-medium text-emerald-700 hover:text-emerald-800 flex items-center gap-1">
              {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              CMS edit text
            </button>
          )}
          {open && <RuleText text={f.ruleText} />}
        </div>
      </div>
    </div>
  );
}

function Group({ title, subtitle, findings, spec, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  // re-apply the default when filters/search change which groups are on top
  useEffect(() => setOpen(defaultOpen), [defaultOpen]);
  const fatal = findings.filter((f) => f.severity === "Fatal").length;
  const warn = findings.filter((f) => f.severity === "Warning").length;
  const info = findings.length - fatal - warn;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center gap-3 px-4 py-3 bg-gray-50 hover:bg-gray-100 text-left">
        {open ? <ChevronDown className="w-4 h-4 text-gray-500" /> : <ChevronRight className="w-4 h-4 text-gray-500" />}
        <span className="font-mono font-semibold text-gray-900">{title}</span>
        {subtitle && <span className="text-xs text-gray-500 truncate">{subtitle}</span>}
        <span className="ml-auto flex gap-1.5">
          {fatal > 0 && <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">{fatal} fatal</span>}
          {warn > 0 && <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">{warn} warning</span>}
          {info > 0 && <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-700">{info} info</span>}
        </span>
      </button>
      {open && (
        <div>
          {findings.map((f, i) => (
            <FindingRow key={i} f={f} spec={spec} />
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, cls }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 shadow-sm">
      <div className={`text-2xl font-bold ${cls || "text-gray-900"}`}>{value}</div>
      <div className="text-xs text-gray-500 mt-0.5">{label}</div>
    </div>
  );
}

/** Attach the OASIS item code (O0110, M1311, ...) used for grouping. */
function annotate(findings) {
  return findings.map((f) => ({ ...f, code: itemCode((f.failing && f.failing[0]) || f.items[0]?.[0] || "") }));
}

function toCsv(rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["File", "Record", "Status", "Edit", "Type", "Severity", "Item code", "Message", "Items"];
  return [head.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function OasisCmsValidator() {
  const [spec, setSpec] = useState(null);
  const [specError, setSpecError] = useState(null);
  const [results, setResults] = useState([]); // [{file, index, error, record, result}]
  const [selected, setSelected] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const [filters, setFilters] = useState({ Fatal: true, Warning: true, Info: false });
  const [hideMissing, setHideMissing] = useState(false);
  const [groupBy, setGroupBy] = useState("code");
  const [query, setQuery] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    import("../../data/oasisCmsSpec.json")
      .then((m) => setSpec(m.default || m))
      .catch((e) => setSpecError(e.message));
  }, []);

  const runValidation = useCallback(
    (sources) => {
      if (!spec) return;
      setBusy(true);
      // let the spinner paint before the synchronous validation runs
      setTimeout(() => {
        const out = [];
        for (const { name, text } of sources) {
          const { records, error } = parseOasisXml(text);
          if (error) {
            out.push({ file: name, index: 0, error });
            continue;
          }
          for (const r of records) {
            let result;
            try {
              result = validateRecord(spec, r.record);
            } catch (e) {
              out.push({ file: name, index: r.index, error: `Validation failed: ${e.message}` });
              continue;
            }
            if (r.duplicates.length) {
              result.findings.push({
                edit: "XML",
                type: "Information",
                severity: "Info",
                message: `Items repeated in the XML (last value used): ${[...new Set(r.duplicates)].join(", ")}`,
                items: [],
                failing: [],
                details: [],
                ruleText: "",
              });
            }
            result.findings = annotate(result.findings);
            out.push({ file: name, index: r.index, total: records.length, record: r.record, result });
          }
        }
        setResults(out);
        setSelected(0);
        setBusy(false);
      }, 20);
    },
    [spec]
  );

  async function handleFiles(fileList) {
    const files = [...fileList].filter((f) => /\.xml$/i.test(f.name) || f.type.includes("xml"));
    if (!files.length) {
      setResults([{ file: "Upload", index: 0, error: "Choose one or more .xml files." }]);
      return;
    }
    const sources = await Promise.all(files.map(async (f) => ({ name: f.name, text: await f.text() })));
    runValidation(sources);
  }

  const current = results[selected];
  const res = current?.result;

  const visible = useMemo(() => {
    if (!res) return [];
    const q = query.trim().toLowerCase();
    return res.findings.filter((f) => {
      if (!filters[f.severity]) return false;
      if (hideMissing && /missing from the XML/.test(f.message)) return false;
      if (!q) return true;
      return (
        f.edit.toLowerCase().includes(q) ||
        f.message.toLowerCase().includes(q) ||
        f.items.some(([n, v]) => n.toLowerCase().includes(q) || String(v).toLowerCase() === q)
      );
    });
  }, [res, filters, hideMissing, query]);

  const groups = useMemo(() => {
    const map = new Map();
    for (const f of visible) {
      const key = groupBy === "code" ? f.code || "CONTROL" : f.edit;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(f);
    }
    const rank = (list) => (list.some((f) => f.severity === "Fatal") ? 0 : list.some((f) => f.severity === "Warning") ? 1 : 2);
    return [...map.entries()].sort((a, b) => rank(a[1]) - rank(b[1]) || a[0].localeCompare(b[0]));
  }, [visible, groupBy]);

  const missingCount = res ? res.findings.filter((f) => /missing from the XML/.test(f.message)).length : 0;

  function exportCsv() {
    const rows = [];
    for (const r of results) {
      if (r.error) {
        rows.push([r.file, r.index + 1, "ERROR", "", "", "", "", r.error, ""]);
        continue;
      }
      for (const f of r.result.findings) {
        rows.push([r.file, r.index + 1, r.result.status, f.edit, f.type, f.severity, f.code, f.message, f.items.map(([n, v]) => `${n}=${v}`).join("; ")]);
      }
    }
    download("cms_mock_validation.csv", toCsv(rows), "text/csv");
  }

  function exportJson() {
    const data = results.map((r) =>
      r.error
        ? { file: r.file, record: r.index + 1, error: r.error }
        : {
            file: r.file,
            record: r.index + 1,
            status: r.result.status,
            itemSubset: r.result.isc,
            timepoint: r.result.timepoint,
            stats: r.result.stats,
            findings: r.result.findings.map(({ edit, type, severity, message, items }) => ({ edit, type, severity, message, items: Object.fromEntries(items) })),
            notEvaluated: r.result.notEvaluated.map(({ edit, reason }) => ({ edit, reason })),
          }
    );
    download("cms_mock_validation.json", JSON.stringify(data, null, 2), "application/json");
  }

  if (specError) return <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">Could not load the CMS spec: {specError}</div>;

  return (
    <div className="space-y-5">
      {/* Header + upload */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Mock CMS OASIS Validation
            </h3>
            <p className="text-xs text-gray-500 mt-1 max-w-2xl">
              Upload OASIS submission XML. Each record is checked against the CMS Detailed Data Specifications: item formats and values, skip
              patterns and consistency edits for its item subset (ITM_SBST_CD). This is a local mock; it does not contact iQIES.
            </p>
          </div>
          <div className="text-right text-xs text-gray-500">
            {spec ? (
              <>
                <div className="font-semibold text-gray-700">CMS Data Specs {spec.specVersion}</div>
                <div>
                  {Object.keys(spec.items).length} items · {Object.keys(spec.edits).length} edits
                </div>
              </>
            ) : (
              "Loading spec..."
            )}
          </div>
        </div>

        <div className="flex gap-2 mb-3">
          <button
            onClick={() => setPasteMode(false)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${!pasteMode ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"}`}
          >
            <Upload className="w-3.5 h-3.5 inline mr-1" /> Upload files
          </button>
          <button
            onClick={() => setPasteMode(true)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${pasteMode ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"}`}
          >
            <ClipboardPaste className="w-3.5 h-3.5 inline mr-1" /> Paste XML
          </button>
          {results.length > 0 && (
            <button onClick={() => setResults([])} className="ml-auto px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50">
              <RotateCcw className="w-3.5 h-3.5 inline mr-1" /> Clear
            </button>
          )}
        </div>

        {!pasteMode ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-xl py-10 flex flex-col items-center justify-center transition-colors ${
              dragging ? "border-emerald-500 bg-emerald-50" : "border-gray-300 hover:border-emerald-400 hover:bg-gray-50"
            } ${!spec ? "opacity-50 pointer-events-none" : ""}`}
          >
            <Upload className="w-8 h-8 text-gray-400 mb-2" />
            <p className="text-sm font-medium text-gray-700">Drop OASIS XML files here, or click to choose</p>
            <p className="text-xs text-gray-500 mt-1">One or more .xml files. A file can hold several &lt;ASSESSMENT&gt; records.</p>
            <input
              ref={inputRef}
              type="file"
              accept=".xml,text/xml,application/xml"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        ) : (
          <div>
            <textarea
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              rows={10}
              spellCheck={false}
              placeholder={"<ASSESSMENT>\n  <ITM_SBST_CD>01</ITM_SBST_CD>\n  <M0100_ASSMT_REASON>01</M0100_ASSMT_REASON>\n  ...\n</ASSESSMENT>"}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y"
            />
            <button
              disabled={!spec || !pasted.trim()}
              onClick={() => runValidation([{ name: "Pasted XML", text: pasted }])}
              className="mt-2 px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700 disabled:opacity-50"
            >
              Validate
            </button>
          </div>
        )}
        {busy && <p className="text-xs text-gray-500 mt-3">Validating...</p>}
      </div>

      {/* Record list */}
      {results.length > 1 && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center text-xs font-semibold text-gray-600">
            {results.length} records
            <span className="ml-3 text-red-600">{results.filter((r) => r.error || r.result.status === "REJECTED").length} rejected</span>
            <span className="ml-3 text-emerald-700">{results.filter((r) => r.result && r.result.status !== "REJECTED").length} accepted</span>
          </div>
          <div className="max-h-56 overflow-auto divide-y divide-gray-100">
            {results.map((r, i) => {
              const st = r.error ? null : STATUS[r.result.status];
              return (
                <button
                  key={i}
                  onClick={() => setSelected(i)}
                  className={`w-full flex items-center gap-3 px-4 py-2 text-left text-sm ${i === selected ? "bg-emerald-50" : "hover:bg-gray-50"}`}
                >
                  {r.error ? <XCircle className="w-4 h-4 text-red-600" /> : <st.Icon className={`w-4 h-4 ${st.iconCls}`} />}
                  <span className="font-medium text-gray-800 truncate">{r.file}</span>
                  {r.total > 1 && <span className="text-xs text-gray-500">record {r.index + 1}</span>}
                  <span className="ml-auto text-xs text-gray-500">
                    {r.error ? "Not readable" : `${r.result.timepoint} · ${r.result.stats.fatal} fatal · ${r.result.stats.warning} warning`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {current?.error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex gap-2">
          <XCircle className="w-5 h-5 shrink-0" />
          <div>
            <b>{current.file}</b>: {current.error}
          </div>
        </div>
      )}

      {res && (
        <>
          {/* Status banner */}
          {(() => {
            const st = STATUS[res.status];
            const r = current.record;
            const name = [r.M0040_PAT_FNAME, r.M0040_PAT_LNAME].filter(Boolean).join(" ");
            return (
              <div className={`border rounded-xl p-5 flex flex-wrap items-center gap-4 ${st.cls}`}>
                <st.Icon className={`w-10 h-10 ${st.iconCls}`} />
                <div className="flex-1 min-w-[16rem]">
                  <div className="text-xl font-bold">{st.label}</div>
                  <div className="text-sm opacity-80">{st.sub}</div>
                </div>
                <div className="text-xs space-y-0.5 text-gray-700">
                  <div>
                    <FileText className="w-3.5 h-3.5 inline mr-1" />
                    {current.file}
                    {current.total > 1 ? ` · record ${current.index + 1}` : ""}
                  </div>
                  <div>
                    ITM_SBST_CD <b>{res.isc || "?"}</b> · {res.timepoint}
                  </div>
                  {r.M0090_INFO_COMPLETED_DT && <div>M0090 completed {r.M0090_INFO_COMPLETED_DT}</div>}
                  {name && <div>Patient {name}</div>}
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Stat label="Fatal errors" value={res.stats.fatal} cls={res.stats.fatal ? "text-red-600" : "text-gray-900"} />
            <Stat label="Warnings" value={res.stats.warning} cls={res.stats.warning ? "text-amber-600" : "text-gray-900"} />
            <Stat label="Info" value={res.stats.info} cls="text-sky-700" />
            <Stat label="Items in XML" value={res.stats.submittedItems} />
            <Stat label="Edits not evaluated" value={res.notEvaluated.length} cls="text-gray-500" />
          </div>

          {/* Filters */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-3 flex flex-wrap items-center gap-3">
            {["Fatal", "Warning", "Info"].map((s) => (
              <label key={s} className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
                <input type="checkbox" checked={filters[s]} onChange={(e) => setFilters((f) => ({ ...f, [s]: e.target.checked }))} className="accent-emerald-600" />
                {s}
              </label>
            ))}
            {missingCount > 0 && (
              <label className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer" title="Hide format errors for active items that are not in the XML at all">
                <input type="checkbox" checked={hideMissing} onChange={(e) => setHideMissing(e.target.checked)} className="accent-emerald-600" />
                Hide missing items ({missingCount})
              </label>
            )}
            <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)} className="px-2 py-1.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500">
              <option value="code">Group by item code</option>
              <option value="edit">Group by edit ID</option>
            </select>
            <div className="relative flex-1 min-w-[12rem]">
              <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search edit, item or message (e.g. O0110, -6100)"
                className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <button onClick={exportCsv} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">
              <Download className="w-3.5 h-3.5 inline mr-1" /> CSV
            </button>
            <button onClick={exportJson} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">
              <Download className="w-3.5 h-3.5 inline mr-1" /> JSON
            </button>
          </div>

          {/* Findings */}
          <div className="space-y-3">
            {groups.length === 0 && (
              <div className="p-6 text-center text-sm text-gray-500 bg-white border border-gray-200 rounded-xl">
                {res.findings.length ? "No findings match the filters." : "No findings. Every check that ran passed."}
              </div>
            )}
            {groups.map(([key, list], i) => (
              <Group
                key={key}
                title={key}
                subtitle={groupBy === "edit" ? spec.edits[key]?.type : ""}
                findings={list}
                spec={spec}
                defaultOpen={i < 6}
              />
            ))}
          </div>

          {res.notEvaluated.length > 0 && (
            <Group
              title="Not evaluated"
              subtitle="These edits need iQIES data (provider table, earlier records) and were skipped."
              findings={res.notEvaluated.map((n) => ({ ...n, message: n.reason, items: [], failing: [], details: [] }))}
              spec={spec}
              defaultOpen={false}
            />
          )}
          {res.unknownItems.length > 0 && (
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-600">
              <b>Elements not in the CMS item list (ignored):</b> {res.unknownItems.join(", ")}
            </div>
          )}
        </>
      )}
    </div>
  );
}
