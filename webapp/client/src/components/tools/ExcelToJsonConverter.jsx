import React, { useState, useRef, useCallback } from "react";
import { Upload, FileSpreadsheet, Copy, Download, Check, ChevronDown, Sheet, Loader2 } from "lucide-react";
import { copyToClipboard } from "../../utils/clipboard";
import { readGoogleSheet } from "../../api";
import * as XLSX from "xlsx";

const DEFAULT_SPREADSHEET_ID = "1TEcrzJi3Ie5NzdcJ1KWn4xuD4c9hl1LOsa3rEpYYgKc";

export default function ExcelToJsonConverter() {
  const [source, setSource] = useState("file"); // "file" | "gsheet"
  const [workbook, setWorkbook] = useState(null);
  const [fileName, setFileName] = useState("");
  const [sheetNames, setSheetNames] = useState([]);
  const [activeSheet, setActiveSheet] = useState("");
  const [rawValues, setRawValues] = useState([]); // raw 2D array (for gsheet source)
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [jsonOutput, setJsonOutput] = useState("");
  const [headerRow, setHeaderRow] = useState(1);
  const [copied, setCopied] = useState(false);
  const [outputMode, setOutputMode] = useState("array"); // "array" | "records"
  const [previewLimit, setPreviewLimit] = useState(50);
  const [gsheetId, setGsheetId] = useState(DEFAULT_SPREADSHEET_ID);
  const [gsheetTab, setGsheetTab] = useState("");
  const [gsheetLoading, setGsheetLoading] = useState(false);
  const [gsheetError, setGsheetError] = useState("");
  const [selectedKeys, setSelectedKeys] = useState(new Set()); // indices of selected columns
  const fileRef = useRef();

  function applyRawData(rawData, hRow, mode) {
    if (!rawData.length) {
      setHeaders([]);
      setRows([]);
      setJsonOutput("[]");
      return;
    }
    const maxCols = rawData.reduce((m, r) => Math.max(m, r.length), 0);
    const padded = rawData.map(r => {
      const copy = [...r];
      while (copy.length < maxCols) copy.push("");
      return copy;
    });
    const hIdx = Math.max(0, hRow - 1);
    const hdrs = (padded[hIdx] || []).map((h, i) => (h !== "" && h != null ? String(h) : `Column_${i + 1}`));
    const dataRows = padded.slice(hIdx + 1).filter(r => r.some(c => c !== "" && c != null));
    setHeaders(hdrs);
    setRows(dataRows);
    const allIndices = new Set(hdrs.map((_, i) => i));
    setSelectedKeys(allIndices);
    buildJson(hdrs, dataRows, mode, allIndices);
  }

  const parseSheet = useCallback((wb, name, hRow) => {
    const ws = wb.Sheets[name];
    if (!ws) return;
    const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
    setRawValues(rawData);
    applyRawData(rawData, hRow, outputMode);
  }, [outputMode]);

  function buildJson(hdrs, dataRows, mode, selected) {
    const sel = selected || selectedKeys;
    const filteredIndices = hdrs.map((_, i) => i).filter(i => sel.has(i));
    const filteredHdrs = filteredIndices.map(i => hdrs[i]);
    if (mode === "array") {
      const result = dataRows.map(row => {
        const obj = {};
        filteredIndices.forEach(i => {
          obj[hdrs[i]] = row[i] !== undefined ? row[i] : "";
        });
        return obj;
      });
      setJsonOutput(JSON.stringify(result, null, 2));
    } else {
      const result = dataRows.map(row => filteredIndices.map(i => row[i] !== undefined ? row[i] : ""));
      setJsonOutput(JSON.stringify({ headers: filteredHdrs, data: result }, null, 2));
    }
  }

  function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = new Uint8Array(ev.target.result);
      const wb = XLSX.read(data, { type: "array" });
      setWorkbook(wb);
      const names = wb.SheetNames;
      setSheetNames(names);
      setActiveSheet(names[0]);
      parseSheet(wb, names[0], headerRow);
    };
    reader.readAsArrayBuffer(file);
  }

  async function handleGsheetFetch(tabOverride) {
    setGsheetLoading(true);
    setGsheetError("");
    try {
      const data = await readGoogleSheet({
        spreadsheetId: gsheetId.trim(),
        sheetName: (tabOverride || gsheetTab || "").trim() || undefined,
      });
      setSheetNames(data.sheetNames || []);
      setActiveSheet(data.activeSheet || "");
      setRawValues(data.values || []);
      setFileName(`Google Sheet`);
      setWorkbook(null);
      applyRawData(data.values || [], headerRow, outputMode);
    } catch (err) {
      setGsheetError(err.message);
    } finally {
      setGsheetLoading(false);
    }
  }

  function handleSheetChange(name) {
    setActiveSheet(name);
    if (source === "gsheet") {
      setGsheetTab(name);
      handleGsheetFetch(name);
    } else if (workbook) {
      parseSheet(workbook, name, headerRow);
    }
  }

  function handleHeaderRowChange(val) {
    const v = Math.max(1, Number(val) || 1);
    setHeaderRow(v);
    if (source === "gsheet" && rawValues.length) {
      applyRawData(rawValues, v, outputMode);
    } else if (workbook && activeSheet) {
      parseSheet(workbook, activeSheet, v);
    }
  }

  function handleOutputModeChange(mode) {
    setOutputMode(mode);
    if (headers.length) buildJson(headers, rows, mode, selectedKeys);
  }

  function toggleKey(idx) {
    setSelectedKeys(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx); else next.add(idx);
      buildJson(headers, rows, outputMode, next);
      return next;
    });
  }

  function selectAllKeys() {
    const all = new Set(headers.map((_, i) => i));
    setSelectedKeys(all);
    buildJson(headers, rows, outputMode, all);
  }

  function deselectAllKeys() {
    setSelectedKeys(new Set());
    setJsonOutput("");
  }

  function handleCopy() {
    copyToClipboard(jsonOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload() {
    const blob = new Blob([jsonOutput], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName.replace(/\.[^.]+$/, "") || "data"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDrop(e) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) {
      const input = fileRef.current;
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function handleSourceChange(s) {
    setSource(s);
    setHeaders([]);
    setRows([]);
    setJsonOutput("");
    setSheetNames([]);
    setActiveSheet("");
    setRawValues([]);
    setWorkbook(null);
    setFileName("");
    setPreviewLimit(50);
    setGsheetError("");
    setSelectedKeys(new Set());
  }

  const hasData = headers.length > 0;
  const selectedCount = selectedKeys.size;

  return (
    <div className="space-y-6">
      {/* Source toggle */}
      <div className="flex gap-2">
        <button
          onClick={() => handleSourceChange("file")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors ${
            source === "file"
              ? "bg-emerald-50 border-emerald-300 text-emerald-700"
              : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
          }`}
        >
          <Upload className="w-4 h-4" /> Upload File
        </button>
        <button
          onClick={() => handleSourceChange("gsheet")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors ${
            source === "gsheet"
              ? "bg-green-50 border-green-300 text-green-700"
              : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
          }`}
        >
          <Sheet className="w-4 h-4" /> Read from Google Sheet
        </button>
      </div>

      {/* File upload area */}
      {source === "file" && (
        <div
          onDrop={handleDrop}
          onDragOver={e => e.preventDefault()}
          className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-emerald-400 transition-colors cursor-pointer"
          onClick={() => fileRef.current?.click()}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv,.tsv"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
          {fileName && source === "file" ? (
            <div>
              <p className="text-sm font-medium text-emerald-700 flex items-center justify-center gap-2">
                <FileSpreadsheet className="w-4 h-4" /> {fileName}
              </p>
              <p className="text-xs text-gray-400 mt-1">{rows.length} data rows &middot; {headers.length} columns &middot; {sheetNames.length} sheet(s)</p>
            </div>
          ) : (
            <div>
              <p className="text-sm font-medium text-gray-600">Drop an Excel or CSV file here, or click to browse</p>
              <p className="text-xs text-gray-400 mt-1">Supports .xlsx, .xls, .csv, .tsv</p>
            </div>
          )}
        </div>
      )}

      {/* Google Sheet input */}
      {source === "gsheet" && (
        <div className="bg-green-50/50 rounded-xl border border-green-200 p-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Spreadsheet ID</label>
            <input
              type="text"
              value={gsheetId}
              onChange={e => setGsheetId(e.target.value)}
              placeholder="e.g. 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
            />
            <p className="text-[11px] text-gray-400 mt-1">
              The ID from the sheet URL: docs.google.com/spreadsheets/d/<strong>SPREADSHEET_ID</strong>/
            </p>
          </div>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tab Name <span className="text-gray-400 font-normal">(optional, defaults to first tab)</span>
              </label>
              <input
                type="text"
                value={gsheetTab}
                onChange={e => setGsheetTab(e.target.value)}
                placeholder="Sheet1"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
              />
            </div>
            <button
              onClick={() => handleGsheetFetch()}
              disabled={gsheetLoading || !gsheetId.trim()}
              className="flex items-center gap-2 px-5 py-2 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {gsheetLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sheet className="w-4 h-4" />}
              {gsheetLoading ? "Reading..." : "Fetch Data"}
            </button>
          </div>
          {gsheetError && <p className="text-sm text-red-600">{gsheetError}</p>}
          {hasData && (
            <p className="text-xs text-green-700">
              <FileSpreadsheet className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />
              Loaded {rows.length} data rows &middot; {headers.length} columns from <strong>{activeSheet}</strong>
            </p>
          )}
        </div>
      )}

      {/* Controls */}
      {hasData && (
        <div className="flex flex-wrap items-end gap-4 bg-gray-50 rounded-xl p-4 border border-gray-200">
          {/* Sheet selector */}
          {sheetNames.length > 1 && (
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Sheet</label>
              <div className="relative">
                <select
                  value={activeSheet}
                  onChange={e => handleSheetChange(e.target.value)}
                  className="appearance-none bg-white border border-gray-300 rounded-lg px-3 py-2 pr-8 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                >
                  {sheetNames.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          )}

          {/* Header row */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Header Row</label>
            <input
              type="number"
              min={1}
              value={headerRow}
              onChange={e => handleHeaderRowChange(e.target.value)}
              className="w-20 bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
          </div>

          {/* Output format */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Output Format</label>
            <div className="flex gap-1">
              <button
                onClick={() => handleOutputModeChange("array")}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  outputMode === "array"
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                Array of Objects
              </button>
              <button
                onClick={() => handleOutputModeChange("records")}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  outputMode === "records"
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                Headers + Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Column selection */}
      {hasData && (
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-3 mb-3">
            <h3 className="text-sm font-semibold text-gray-700">Select Keys</h3>
            <span className="text-xs text-gray-400">{selectedCount} of {headers.length} selected</span>
            <button onClick={selectAllKeys} className="text-xs text-emerald-600 hover:underline">Select All</button>
            <button onClick={deselectAllKeys} className="text-xs text-red-500 hover:underline">Deselect All</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {headers.map((h, i) => (
              <label
                key={i}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer select-none transition-colors ${
                  selectedKeys.has(i)
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "bg-gray-50 border-gray-200 text-gray-400"
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedKeys.has(i)}
                  onChange={() => toggleKey(i)}
                  className="w-3.5 h-3.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
                {h}
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Preview table */}
      {headers.length > 0 && selectedCount > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-gray-700 mb-2">
            Preview <span className="font-normal text-gray-400">({rows.length} rows, {selectedCount} keys, showing first {Math.min(previewLimit, rows.length)})</span>
          </h3>
          <div className="border border-gray-200 rounded-xl overflow-auto max-h-[400px]">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left text-gray-500 font-medium border-b border-gray-200">#</th>
                  {headers.map((h, i) => selectedKeys.has(i) ? (
                    <th key={i} className="px-3 py-2 text-left text-gray-700 font-semibold border-b border-gray-200 whitespace-nowrap">{h}</th>
                  ) : null)}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, previewLimit).map((row, ri) => (
                  <tr key={ri} className="hover:bg-gray-50/50 border-b border-gray-100">
                    <td className="px-3 py-1.5 text-gray-400 tabular-nums">{ri + 1}</td>
                    {headers.map((_, ci) => selectedKeys.has(ci) ? (
                      <td key={ci} className="px-3 py-1.5 text-gray-800 whitespace-nowrap max-w-[300px] truncate">
                        {row[ci] !== undefined && row[ci] !== null ? String(row[ci]) : ""}
                      </td>
                    ) : null)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > previewLimit && (
            <button
              onClick={() => setPreviewLimit(p => p + 100)}
              className="mt-2 text-xs text-emerald-600 hover:underline"
            >
              Show more rows...
            </button>
          )}
        </div>
      )}

      {/* JSON output */}
      {jsonOutput && selectedCount > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h3 className="text-sm font-semibold text-gray-700">JSON Output</h3>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied!" : "Copy JSON"}
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Download .json
            </button>
          </div>
          <pre className="bg-gray-900 text-gray-100 rounded-xl p-4 text-xs overflow-auto max-h-[500px] leading-relaxed font-mono">
            {jsonOutput}
          </pre>
        </div>
      )}
    </div>
  );
}
