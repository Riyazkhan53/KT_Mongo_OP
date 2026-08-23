import React, { useState, useRef } from "react";
import { extractJsonKeys, jsonToTable } from "../../api";
import LoadingSpinner from "../LoadingSpinner";
import ErrorBanner from "../ErrorBanner";
import { Upload, FileText, Play, Download, Pencil, Check, X } from "lucide-react";
import GoogleSheetExport from "../GoogleSheetExport";

export default function JsonExcelExtractor() {
  const [inputMode, setInputMode] = useState("manual"); // "manual" | "file"
  const [rawJson, setRawJson] = useState("");
  const [keys, setKeys] = useState([]);
  const [columnMap, setColumnMap] = useState({});
  const [sampleRow, setSampleRow] = useState(null);
  const [totalRows, setTotalRows] = useState(0);
  const [tableResult, setTableResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(false);
  const [error, setError] = useState("");
  const [flatten, setFlatten] = useState(false);
  const [arrayObjectFieldMeta, setArrayObjectFieldMeta] = useState({});
  const [nestedArraySelections, setNestedArraySelections] = useState({});
  const fileRef = useRef();

  function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setRawJson(ev.target.result);
      setKeys([]);
      setColumnMap({});
      setArrayObjectFieldMeta({});
      setNestedArraySelections({});
      setTableResult(null);
    };
    reader.readAsText(file);
  }

  async function handleExtractKeys() {
    if (!rawJson.trim()) return;
    setLoading(true);
    setError("");
    setKeys([]);
    setArrayObjectFieldMeta({});
    setNestedArraySelections({});
    setTableResult(null);
    try {
      const data = await extractJsonKeys(rawJson, flatten);
      setKeys(data.keys);
      setSampleRow(data.sampleRow);
      setTotalRows(data.totalRows);
      setArrayObjectFieldMeta(data.arrayObjectFieldMeta || {});
      // Initialize column map: all included, no rename
      const map = {};
      data.keys.forEach(k => {
        map[k] = { include: true, rename: "", arrayKeys: [], arrayKeyRenames: {} };
      });
      setColumnMap(map);
      setNestedArraySelections({});
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function toggleInclude(key) {
    setColumnMap(prev => ({
      ...prev,
      [key]: { ...prev[key], include: !prev[key].include },
    }));
  }

  function setRename(key, value) {
    setColumnMap(prev => ({
      ...prev,
      [key]: { ...prev[key], rename: value },
    }));
  }

  function toggleArrayKey(parentKey, childKey) {
    setColumnMap(prev => {
      const current = prev[parentKey] || { include: true, rename: "", arrayKeys: [], arrayKeyRenames: {} };
      const currentKeys = Array.isArray(current.arrayKeys) ? current.arrayKeys : [];
      const has = currentKeys.includes(childKey);
      return {
        ...prev,
        [parentKey]: {
          ...current,
          arrayKeys: has ? currentKeys.filter(k => k !== childKey) : [...currentKeys, childKey],
        },
      };
    });
  }

  function setArrayKeyRename(parentKey, childKey, value) {
    setColumnMap(prev => {
      const current = prev[parentKey] || { include: true, rename: "", arrayKeys: [], arrayKeyRenames: {} };
      return {
        ...prev,
        [parentKey]: {
          ...current,
          arrayKeyRenames: {
            ...(current.arrayKeyRenames || {}),
            [childKey]: value,
          },
        },
      };
    });
  }

  function toggleNestedArrayKey(path, childKey) {
    setNestedArraySelections(prev => {
      const current = prev[path] || { keys: [], renames: {} };
      const has = current.keys.includes(childKey);
      return {
        ...prev,
        [path]: {
          ...current,
          keys: has ? current.keys.filter(k => k !== childKey) : [...current.keys, childKey],
        },
      };
    });
  }

  function setNestedArrayKeyRename(path, childKey, value) {
    setNestedArraySelections(prev => {
      const current = prev[path] || { keys: [], renames: {} };
      return {
        ...prev,
        [path]: {
          ...current,
          renames: {
            ...(current.renames || {}),
            [childKey]: value,
          },
        },
      };
    });
  }

  function setAllInclude(include) {
    setColumnMap(prev => {
      const next = { ...prev };
      keys.forEach(key => {
        next[key] = { ...(next[key] || { rename: "", arrayKeys: [], arrayKeyRenames: {} }), include };
      });
      return next;
    });
  }

  async function handleGenerate() {
    if (!rawJson.trim() || !Object.keys(columnMap).length) return;
    setTableLoading(true);
    setError("");
    setTableResult(null);
    try {
      const data = await jsonToTable(rawJson, columnMap, flatten, nestedArraySelections);
      setTableResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setTableLoading(false);
    }
  }

  function exportCsv() {
    if (!tableResult || !tableResult.rows.length) return;
    const rowsForExport = tableResult.rows.map(({ __groupId, ...rest }) => rest);
    const cols = Object.keys(rowsForExport[0]);
    const { headerMatrix } = buildHeaderMatrixAndMerges(cols);
    const headerRowsCsv = headerMatrix.map(r => r.join(","));
    const rows = rowsForExport.map(row =>
      cols.map(c => `"${String(row[c] ?? "").replace(/"/g, '""')}"`).join(",")
    );
    const csv = [...headerRowsCsv, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "extracted_data.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportJson() {
    if (!tableResult || !tableResult.rows.length) return;
    const rowsForExport = tableResult.rows.map(({ __groupId, ...rest }) => rest);
    const blob = new Blob([JSON.stringify(rowsForExport, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "extracted_data.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function buildRowsAndMergesForSheet() {
    if (!tableResult || !tableResult.rows?.length) return { rows: [], mergeInstructions: [] };

    const cleanRows = tableResult.rows.map(({ __groupId, ...rest }) => rest);
    const cols = Object.keys(cleanRows[0] || {});
    const mergeInstructions = [];

    function sameUntilColumn(rowA, rowB, colIdx) {
      for (let x = 0; x <= colIdx; x++) {
        if (String(rowA?.[cols[x]] ?? "") !== String(rowB?.[cols[x]] ?? "")) return false;
      }
      return true;
    }

    for (let i = 0; i < cleanRows.length; i++) {
      for (let j = 0; j < cols.length; j++) {
        if (i > 0 && sameUntilColumn(cleanRows[i], cleanRows[i - 1], j)) continue;

        let span = 1;
        for (let k = i + 1; k < cleanRows.length; k++) {
          if (sameUntilColumn(cleanRows[i], cleanRows[k], j)) span++;
          else break;
        }

        if (span > 1) {
          mergeInstructions.push({
            column: cols[j],
            startRow: i + 1, // data row index (header excluded)
            endRow: i + span, // inclusive
          });
        }
      }
    }

    return { rows: cleanRows, mergeInstructions };
  }

  function buildHeaderRows(columns) {
    if (!columns.length) return [];

    function createNode(label = "", path = "") {
      return { label, path, children: [], childMap: {}, colKey: null };
    }

    const root = createNode();

    columns.forEach(col => {
      const parts = String(col).split(".");
      let node = root;
      let currentPath = "";
      parts.forEach((part, idx) => {
        currentPath = currentPath ? `${currentPath}.${part}` : part;
        if (!node.childMap[part]) {
          const child = createNode(part, currentPath);
          node.childMap[part] = child;
          node.children.push(child);
        }
        node = node.childMap[part];
        if (idx === parts.length - 1) node.colKey = col;
      });
    });

    function getDepth(node) {
      if (!node.children.length) return 1;
      return 1 + Math.max(...node.children.map(getDepth));
    }

    function getLeafCount(node) {
      if (!node.children.length) return 1;
      return node.children.reduce((sum, child) => sum + getLeafCount(child), 0);
    }

    const maxDepth = Math.max(...root.children.map(getDepth));
    const rows = Array.from({ length: maxDepth }, () => []);

    function visit(node, level) {
      const isLeaf = node.children.length === 0;
      const colSpan = getLeafCount(node);
      const rowSpan = isLeaf ? (maxDepth - level) : 1;
      rows[level].push({
        label: node.label,
        colSpan,
        rowSpan,
      });
      node.children.forEach(child => visit(child, level + 1));
    }

    root.children.forEach(child => visit(child, 0));
    return rows;
  }

  function buildHeaderMatrixAndMerges(columns) {
    const headerRows = buildHeaderRows(columns);
    if (!headerRows.length) return { headerRows, headerMatrix: [], headerMergeInstructions: [] };

    const matrix = Array.from({ length: headerRows.length }, () => Array(columns.length).fill(""));
    const merges = [];
    const occupied = Array.from({ length: headerRows.length }, () => Array(columns.length).fill(false));

    headerRows.forEach((row, rowIdx) => {
      let colCursor = 0;
      row.forEach(cell => {
        while (colCursor < columns.length && occupied[rowIdx][colCursor]) colCursor++;
        if (colCursor >= columns.length) return;

        matrix[rowIdx][colCursor] = cell.label;
        occupied[rowIdx][colCursor] = true;

        // Reserve full covered grid area so subsequent cells align correctly.
        for (let r = rowIdx; r < Math.min(rowIdx + cell.rowSpan, headerRows.length); r++) {
          for (let c = colCursor; c < Math.min(colCursor + cell.colSpan, columns.length); c++) {
            occupied[r][c] = true;
          }
        }

        if (cell.colSpan > 1 || cell.rowSpan > 1) {
          merges.push({
            startRow: rowIdx + 1, // 1-based sheet row
            endRow: rowIdx + cell.rowSpan, // inclusive
            startCol: colCursor + 1, // 1-based sheet col
            endCol: colCursor + cell.colSpan, // inclusive
          });
        }
        colCursor += cell.colSpan;
      });
    });

    return { headerRows, headerMatrix: matrix, headerMergeInstructions: merges };
  }

  return (
    <div className="space-y-6">
      {/* Input mode toggle */}
      <div className="flex gap-3">
        <button
          onClick={() => setInputMode("manual")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
            inputMode === "manual"
              ? "bg-emerald-50 border-emerald-300 text-emerald-700"
              : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
          }`}
        >
          <Pencil className="w-4 h-4" /> Manual Entry
        </button>
        <button
          onClick={() => setInputMode("file")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
            inputMode === "file"
              ? "bg-emerald-50 border-emerald-300 text-emerald-700"
              : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
          }`}
        >
          <Upload className="w-4 h-4" /> File Upload
        </button>
      </div>

      {/* Input area */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        {inputMode === "file" ? (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Upload JSON File</label>
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/30 transition-colors"
            >
              <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-600">Click to upload a <strong>.json</strong> file</p>
              <p className="text-xs text-gray-400 mt-1">File contents will appear in the editor below</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        ) : null}

        <div className={inputMode === "file" ? "mt-4" : ""}>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            JSON Data {rawJson && <span className="text-gray-400 font-normal">({rawJson.length.toLocaleString()} chars)</span>}
          </label>
          <textarea
            value={rawJson}
            onChange={e => {
              setRawJson(e.target.value);
              setKeys([]);
              setColumnMap({});
              setArrayObjectFieldMeta({});
              setNestedArraySelections({});
              setTableResult(null);
            }}
            rows={8}
            placeholder='[{ "name": "Test", "template_id": "100000664", ... }]'
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
        </div>

        <div className="mt-3 flex items-center gap-4">
          <button
            onClick={handleExtractKeys}
            disabled={loading || !rawJson.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <FileText className="w-4 h-4" /> Extract Keys
          </button>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={flatten}
              onChange={(e) => { setFlatten(e.target.checked); setKeys([]); setColumnMap({}); setArrayObjectFieldMeta({}); setNestedArraySelections({}); setTableResult(null); }}
              className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-sm font-medium text-gray-700">Flatten JSON</span>
            <span className="text-[10px] text-gray-400">(nested keys as dot-notation e.g. co.init.value)</span>
          </label>
        </div>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Extracting keys..." />}

      {/* Column mapping */}
      {keys.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">
              Column Mapping <span className="text-sm font-normal text-gray-500">({keys.length} keys found, {totalRows} rows)</span>
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() => setAllInclude(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <Check className="w-3.5 h-3.5" /> Select All
              </button>
              <button
                onClick={() => setAllInclude(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-red-50 text-red-700 hover:bg-red-100 transition-colors"
              >
                <X className="w-3.5 h-3.5" /> Unselect All
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50">
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase w-12">Include</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Original Key</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Rename To (Column Name)</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase">Sample Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {keys.map(key => (
                  <tr key={key} className={`hover:bg-gray-50/50 ${!columnMap[key]?.include ? "opacity-40" : ""}`}>
                    <td className="px-4 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={columnMap[key]?.include ?? true}
                        onChange={() => toggleInclude(key)}
                        className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                      />
                    </td>
                    <td className="px-4 py-2.5 font-mono text-gray-900 text-xs">{key}</td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={columnMap[key]?.rename ?? ""}
                        onChange={e => setRename(key, e.target.value)}
                        placeholder={key}
                        className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                      />
                      {Array.isArray(arrayObjectFieldMeta[key]) && arrayObjectFieldMeta[key].length > 0 && (
                        <div className="mt-2 p-2 border border-blue-200 rounded-lg bg-blue-50">
                          <p className="text-[11px] font-semibold text-blue-800 mb-2">
                            Nested array keys (common) - select to expand rows
                          </p>
                          <div className="space-y-2">
                            {arrayObjectFieldMeta[key].map(childKey => {
                              const childPath = `${key}.${childKey}`;
                              const childSelected = (columnMap[key]?.arrayKeys || []).includes(childKey);
                              const nestedKeys = Array.isArray(arrayObjectFieldMeta[childPath]) ? arrayObjectFieldMeta[childPath] : [];
                              return (
                                <div key={`${key}-${childKey}`} className="space-y-2">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 items-center">
                                    <label className="flex items-center gap-2 text-xs text-blue-900">
                                      <input
                                        type="checkbox"
                                        checked={childSelected}
                                        onChange={() => toggleArrayKey(key, childKey)}
                                        className="w-3.5 h-3.5 rounded border-blue-300 text-blue-600 focus:ring-blue-500"
                                      />
                                      {childKey}
                                    </label>
                                    <input
                                      type="text"
                                      value={columnMap[key]?.arrayKeyRenames?.[childKey] ?? ""}
                                      onChange={e => setArrayKeyRename(key, childKey, e.target.value)}
                                      placeholder={`${columnMap[key]?.rename || key}.${childKey}`}
                                      className="w-full px-2 py-1 border border-blue-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                    />
                                  </div>

                                  {childSelected && nestedKeys.length > 0 && (
                                    <div className="ml-4 p-2 border border-indigo-200 rounded bg-indigo-50">
                                      <p className="text-[11px] font-semibold text-indigo-800 mb-2">
                                        Nested array keys under <code>{childPath}</code>
                                      </p>
                                      <div className="space-y-2">
                                        {nestedKeys.map(grandChildKey => (
                                          <div key={`${childPath}-${grandChildKey}`} className="grid grid-cols-1 md:grid-cols-2 gap-2 items-center">
                                            <label className="flex items-center gap-2 text-xs text-indigo-900">
                                              <input
                                                type="checkbox"
                                                checked={(nestedArraySelections[childPath]?.keys || []).includes(grandChildKey)}
                                                onChange={() => toggleNestedArrayKey(childPath, grandChildKey)}
                                                className="w-3.5 h-3.5 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                                              />
                                              {grandChildKey}
                                            </label>
                                            <input
                                              type="text"
                                              value={nestedArraySelections[childPath]?.renames?.[grandChildKey] ?? ""}
                                              onChange={e => setNestedArrayKeyRename(childPath, grandChildKey, e.target.value)}
                                              placeholder={`${childPath}.${grandChildKey}`}
                                              className="w-full px-2 py-1 border border-indigo-200 rounded text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                                            />
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-gray-500 text-xs max-w-xs truncate font-mono" title={sampleRow ? String(sampleRow[key] ?? "") : ""}>
                      {sampleRow
                        ? typeof sampleRow[key] === "object"
                          ? JSON.stringify(sampleRow[key]).slice(0, 80)
                          : String(sampleRow[key] ?? "").slice(0, 80)
                        : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-4 border-t border-gray-100 bg-gray-50/50">
            <button
              onClick={handleGenerate}
              disabled={tableLoading}
              className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <Play className="w-4 h-4" /> Generate Table
            </button>
          </div>
        </div>
      )}

      {tableLoading && <LoadingSpinner text="Generating table..." />}

      {/* Output table */}
      {tableResult && tableResult.rows.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">
              Output <span className="text-sm font-normal text-gray-500">({tableResult.count} rows)</span>
            </h3>
            <div className="flex gap-2">
              <button
                onClick={exportJson}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> JSON
              </button>
              <button
                onClick={exportCsv}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0">
                {buildHeaderRows(Object.keys(tableResult.rows[0])).map((headerRow, idx) => (
                  <tr key={`hdr-${idx}`} className="bg-gray-50">
                    {headerRow.map((cell, j) => (
                      <th
                        key={`${cell.label}-${idx}-${j}`}
                        colSpan={cell.colSpan}
                        rowSpan={cell.rowSpan}
                        className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider whitespace-nowrap border-b border-gray-100"
                      >
                        {cell.label}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-gray-100">
                {tableResult.rows.slice(0, 100).map((row, i) => {
                  const cols = Object.keys(tableResult.rows[0]);
                  const visibleRows = tableResult.rows.slice(0, 100);
                  return (
                    <tr key={i} className="hover:bg-gray-50/50">
                      {cols.map((col, j) => {
                        const sameUntilCurrent = (r1, r2) => {
                          for (let x = 0; x <= j; x++) {
                            if (String(r1[cols[x]] ?? "") !== String(r2[cols[x]] ?? "")) return false;
                          }
                          return true;
                        };

                        if (i > 0 && sameUntilCurrent(visibleRows[i], visibleRows[i - 1])) {
                          return null;
                        }

                        let span = 1;
                        for (let k = i + 1; k < visibleRows.length; k++) {
                          if (sameUntilCurrent(visibleRows[i], visibleRows[k])) span++;
                          else break;
                        }

                        const val = row[col];
                        return (
                          <td key={j} rowSpan={span} className="px-4 py-2 text-gray-700 text-xs max-w-xs truncate align-top" title={val}>
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {tableResult.count > 100 && (
            <div className="px-5 py-2 border-t border-gray-100 bg-gray-50/50 text-xs text-gray-500">
              Showing first 100 of {tableResult.count} rows. Export to see all.
            </div>
          )}
        </div>
      )}

      {tableResult && tableResult.rows.length > 0 && (
        (() => {
          const sheetRows = buildRowsAndMergesForSheet().rows;
          const bodyMerges = buildRowsAndMergesForSheet().mergeInstructions;
          const cols = Object.keys(sheetRows[0] || {});
          const { headerMatrix, headerMergeInstructions } = buildHeaderMatrixAndMerges(cols);
          const dataMatrix = sheetRows.map(r => cols.map(c => r[c] ?? ""));
          const values = [...headerMatrix, ...dataMatrix];
          const headerDepth = headerMatrix.length;
          const shiftedBodyMerges = bodyMerges.map(m => ({
            ...m,
            startRow: m.startRow + headerDepth,
            endRow: m.endRow + headerDepth,
          }));
          return (
            <GoogleSheetExport
              rows={sheetRows}
              values={values}
              rowCount={sheetRows.length}
              mergeInstructions={[...headerMergeInstructions, ...shiftedBodyMerges]}
            />
          );
        })()
      )}
    </div>
  );
}
