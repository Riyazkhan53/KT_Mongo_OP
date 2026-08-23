import React, { useState, useCallback } from "react";
import { Search, Plus, Trash2, Copy, Check, Database, Download, X, Eye, ExternalLink, ChevronLeft, ChevronRight } from "lucide-react";
import ErrorBanner from "../ErrorBanner";
import { useConnection } from "../../App";
import { searchTemplatesByName, previewKndTemplate } from "../../api";
import { DeleteSysFormsHardTab, DeleteOrgSysFormsHardTab } from "./SqlHardDeleteTabs";
import { AddLobFormsTab } from "./SqlAddLobFormsTabs";

const CLASSIFICATION_OPTIONS = ["STANDARD", "ADMIN", "OTHER", "ASSESSMENT", "NULL"];

const LOB_GROUPS = [
  { id: "homehealth", label: "HomeHealth", pattern: "homehealth%" },
  { id: "hospice", label: "Hospice", pattern: "hospice%" },
  { id: "palliative", label: "Palliative", pattern: "palliative%" },
];

/**
 * Build the SQL SET for @orgLobIds and the filter expressions from LOB selections.
 * Returns { orgLobSet, filterO, filterOl } — ready to drop into generated SQL.
 *
 * lobMode: "all" | "groups" | "ids"
 * selectedGroups: string[]  (group ids from LOB_GROUPS)
 * customCodes: string       (comma-separated lob_code patterns, e.g. "behavioral%")
 * orgLobIds: string          (comma-separated org_lob_ids)
 */
function buildLobFilter(lobMode, selectedGroups, customCodes, orgLobIds) {
  if (lobMode === "all") {
    return {
      orgLobSet: "'ALL'",
      filterO: "'1=1'",
      filterOl: "'1=1'",
    };
  }
  if (lobMode === "ids") {
    const ids = orgLobIds.split(/[\s,]+/).filter(Boolean).map(id => escapeSQL(id.replace(/['"]/g, "")));
    if (!ids.length) return { orgLobSet: "'ALL'", filterO: "'1=1'", filterOl: "'1=1'" };
    return {
      orgLobSet: `'${ids.join(",")}'`,
      filterO: `CONCAT('o.org_lob_id IN (', '${ids.join(",")}', ')')`,
      filterOl: `CONCAT('ol.org_lob_id IN (', '${ids.join(",")}', ')')`,
    };
  }
  // lobMode === "groups"
  const patterns = [];
  for (const g of LOB_GROUPS) {
    if (selectedGroups.includes(g.id)) patterns.push(g.pattern);
  }
  const extras = customCodes.split(/[\s,]+/).filter(Boolean).map(c => escapeSQL(c.trim()));
  patterns.push(...extras);
  if (!patterns.length) return { orgLobSet: "'ALL'", filterO: "'1=1'", filterOl: "'1=1'" };

  // Build: '(o.lob_code LIKE ''pat1'' OR o.lob_code LIKE ''pat2'')'
  const filterO  = `'(${patterns.map(p => `o.lob_code LIKE ''${p}''`).join(" OR ")})'`;
  const filterOl = `'(${patterns.map(p => `ol.lob_code LIKE ''${p}''`).join(" OR ")})'`;
  return {
    orgLobSet: `'GROUPS'`,
    filterO,
    filterOl,
  };
}

function LobSelector({ lobMode, setLobMode, selectedGroups, setSelectedGroups, customCodes, setCustomCodes, orgLobIds, setOrgLobIds }) {
  function toggleGroup(gid) {
    setSelectedGroups(prev => prev.includes(gid) ? prev.filter(g => g !== gid) : [...prev, gid]);
  }

  const showPreview = lobMode === "groups" && (selectedGroups.length > 0 || customCodes.trim());

  return (
    <div className="space-y-3">
      <label className="block text-xs font-semibold text-gray-600">LOB Selection</label>
      <div className="flex gap-2 flex-wrap">
        {["all", "groups", "ids"].map(m => (
          <button key={m} onClick={() => setLobMode(m)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              lobMode === m
                ? "bg-blue-50 border-blue-300 text-blue-700"
                : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}>
            {m === "all" ? "ALL" : m === "groups" ? "By LOB Group" : "By Org LOB IDs"}
          </button>
        ))}
      </div>

      {lobMode === "groups" && (
        <div className="space-y-2">
          <div className="flex gap-2 flex-wrap">
            {LOB_GROUPS.map(g => (
              <label key={g.id} className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={selectedGroups.includes(g.id)} onChange={() => toggleGroup(g.id)}
                  className="w-3.5 h-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
                <span className="text-xs font-medium text-gray-700">{g.label}</span>
                <span className="text-[10px] text-gray-400 font-mono">({g.pattern})</span>
              </label>
            ))}
          </div>
          <div>
            <label className="block text-[10px] font-medium text-gray-500 mb-1">Custom lob_code patterns <span className="text-gray-400">(comma-separated, e.g. behavioral%, nonskilled%)</span></label>
            <input type="text" value={customCodes} onChange={e => setCustomCodes(e.target.value)}
              placeholder="behavioral%, nonskilled%"
              className="w-full px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
          {showPreview && (
            <div className="text-[10px] text-gray-400">
              Filter: {[
                ...LOB_GROUPS.filter(g => selectedGroups.includes(g.id)).map(g => g.pattern),
                ...customCodes.split(/[\s,]+/).filter(Boolean)
              ].join(" OR ")}
            </div>
          )}
        </div>
      )}

      {lobMode === "ids" && (
        <div>
          <input type="text" value={orgLobIds} onChange={e => setOrgLobIds(e.target.value)}
            placeholder="100001, 100002, 100006"
            className="w-full px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          <p className="text-[10px] text-gray-400 mt-0.5">Comma-separated org_lob_id values</p>
        </div>
      )}
    </div>
  );
}

const SUB_TABS = [
  { id: 'sys-forms', label: 'Add Sys Forms' },
  { id: 'sys-forms-with-id', label: 'Add Sys Forms (with ID)' },
  { id: 'lob-forms', label: 'Sys Lob + Org Lob Forms' },
  { id: 'add-sys-lob-forms', label: 'Add Sys Lob Forms' },
  { id: 'add-org-lob-forms', label: 'Add Org Lob Forms' },
  { id: 'rename-sys-forms', label: 'Rename Sys Forms' },
  { id: 'delete-forms', label: 'Soft Delete Sys Forms' },
  { id: 'delete-sys-form', label: 'Soft Delete Sys Form' },
  { id: 'delete-org-forms', label: 'Soft Delete Org Forms' },
  { id: 'delete-sys-form-hard', label: 'Hard Delete Sys Form' },
  { id: 'delete-sys-forms-hard', label: 'Hard Delete Sys Forms' },
  { id: 'delete-org-forms-hard', label: 'Hard Delete Org + Sys' },
  { id: 'add-sf-complete', label: 'Add SF Complete' },
  { id: 'config-add', label: 'Config Add' },
  { id: 'preview-templates', label: 'Preview Templates' },
];

function escapeSQL(val) {
  return String(val == null ? "" : val).replace(/'/g, "''");
}

function buildDeleteBlock(table, idColumn, whereClause, hard) {
  const actionLabel = hard ? 'hard delete' : 'soft-delete';
  const rowAlias = hard ? 'rows_deleted' : 'rows_soft_deleted';
  const softCondition = hard ? '' : ' AND (\`is_deleted\` IS NULL OR \`is_deleted\` <> 1)';
  const previewSQL = `/* ---------- PREVIEW: rows to be ${hard ? 'deleted' : 'soft-deleted'} (${table}) ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`${table}\` ',
  'WHERE \`${idColumn}\` IN (${whereClause})${softCondition}'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

`;
  const actionSQL = hard
    ? `/* ---------- DELETE: ${actionLabel} ${table} ---------- */
SET @sql = CONCAT(
  'DELETE FROM \`', @schemaName, '\`.\`${table}\` ',
  'WHERE \`${idColumn}\` IN (${whereClause})'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS ${table}_${rowAlias};

`
    : `/* ---------- UPDATE: ${actionLabel} ${table} ---------- */
SET @sql = CONCAT(
  'UPDATE \`', @schemaName, '\`.\`${table}\` ',
  'SET \`is_deleted\` = 1 ',
  'WHERE \`${idColumn}\` IN (${whereClause}) ',
  'AND (\`is_deleted\` IS NULL OR \`is_deleted\` <> 1)'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS ${table}_${rowAlias};

`;
  return previewSQL + actionSQL;
}

function generatePerTemplateSQL(template, globalClassification) {
  const formName = escapeSQL(template.name);
  const formPurpose = escapeSQL(template.purpose);
  const formVersion = escapeSQL(template.version || "1.0");
  const formCategory = escapeSQL(template.category);
  const kndTemplateId = escapeSQL(template.template_id);
  const formUid = escapeSQL(template.fuid);
  const hasOldFormId = !!(template.oldFormId && String(template.oldFormId).trim());
  const formOldId = escapeSQL(template.oldFormId);
  const hasParent = !!(template.parentTemplateId && String(template.parentTemplateId).trim());
  const parentTplId = escapeSQL(template.parentTemplateId);
  const resolvedClassification = template.classification || globalClassification;
  const nullClassification = resolvedClassification === "NULL";
  const formClassification = nullClassification ? null : escapeSQL(resolvedClassification);

  const subCategory = String(template.subCategory ?? "0");
  const classColSeg = nullClassification ? ", \`form_sub_category\`" : ", \`form_classifications\`";
  const classValSeg = nullClassification ? ", ''', @formSubCategory, '''" : ", ''', @formClassification, '''";

  let lines = `SET @formName           = '${formName}';
SET @formPurpose        = '${formPurpose}';
SET @formVersion        = '${formVersion}';
SET @formCategory       = '${formCategory}';
${nullClassification
    ? `SET @formSubCategory    = '${subCategory}';`
    : `SET @formClassification = '${formClassification}';`
}
SET @kndTemplateId      = '${kndTemplateId}';
SET @formUid            = '${formUid}';`;

  if (hasOldFormId) {
    lines += `\nSET @formOldId          = '${formOldId}';`;
  }

  if (hasParent) {
    lines += `\nSET @parentTemplateId   = '${parentTplId}';`;
  }

  // Build parent lookup block
  let parentLookup = "";
  if (hasParent) {
    parentLookup = `
SET @parentSysFormId = NULL;
SET @sql = CONCAT(
  'SELECT sys_form_id INTO @parentSysFormId ',
  'FROM \`', @schemaName, '\`.\`sys_forms\` ',
  'WHERE knd_template_id = ''', @parentTemplateId, ''' LIMIT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
`;
  }

  const parentColSeg = hasParent ? ", \`parent_sys_form_id\`" : "";
  const parentValSeg = hasParent ? ", ', IFNULL(CONCAT('''', @parentSysFormId, ''''), 'NULL'), '" : "";

  const colsList = `(\`form_name\`, \`form_purpose\`, \`form_version\`, \`form_category\`${classColSeg}, \`knd_template_id\`, \`form_uid\`${hasOldFormId ? ", \`form_old_id\`" : ""}${parentColSeg})`;

  const valuesList = `''', @formName, ''', ''', @formPurpose, ''', ''', @formVersion, ''', ''', @formCategory, '''${classValSeg}, ''', @kndTemplateId, ''', ''', @formUid, '''${hasOldFormId ? ", ''', @formOldId, '''" : ""}${parentValSeg}`;


  return `${lines}
${parentLookup}
SET @sql = CONCAT(
  'INSERT INTO \`', @schemaName, '\`.\`sys_forms\` ',
  '${colsList} ',
  'SELECT ${valuesList} ',
  'WHERE NOT EXISTS (',
  '  SELECT 1 FROM \`', @schemaName, '\`.\`sys_forms\` f ',
  '  WHERE f.knd_template_id = ''', @kndTemplateId, '''',
  ')'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;`;
}

function generateLobFormsSQL(schemaName, lobFilter, sysFormIds) {
  const schema = escapeSQL(schemaName);
  const ids = sysFormIds
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(id => `('${escapeSQL(id.replace(/[()'"]/g, ""))}')`)
    .join(",");

  if (!ids) return "";

  const { orgLobSet, filterO, filterOl } = lobFilter;

  return `/* ============================================================
   sys_lob_forms + org_lob_forms for multiple sys_form_id values
   LOB filter: ${orgLobSet === "'ALL'" ? "ALL org LOBs" : orgLobSet === "'GROUPS'" ? "by lob_code pattern" : "by org_lob_id"}
   Verify before COMMIT
   ============================================================ */

USE \`${schema}\`;

SET @schemaName = '${schema}';

SET @lobIdFilterO  = ${filterO};

SET @lobIdFilterOl = ${filterOl};

DROP TEMPORARY TABLE IF EXISTS tmp_sys_form_ids;

CREATE TEMPORARY TABLE tmp_sys_form_ids (
  sys_form_id VARCHAR(20) PRIMARY KEY
);

INSERT INTO tmp_sys_form_ids (sys_form_id) VALUES
${ids};

START TRANSACTION;

/* ---------- Optional: PREVIEW what would be inserted (sys_lob_forms) ---------- */
SET @sql = CONCAT(
  'SELECT DISTINCT o.sys_lob_id, o.lob_code, f.sys_form_id ',
  'FROM \`', @schemaName, '\`.\`org_lobs\` o ',
  'JOIN tmp_sys_form_ids f ',
  'WHERE (o.is_deleted IS NULL OR o.is_deleted <> 1) ',
  '  AND ', @lobIdFilterO, ' ',
  '  AND NOT EXISTS ( ',
  '    SELECT 1 FROM \`', @schemaName, '\`.\`sys_lob_forms\` s ',
  '    WHERE s.sys_lob_id = o.sys_lob_id ',
  '      AND LOWER(TRIM(s.lob_code)) = LOWER(TRIM(o.lob_code)) ',
  '      AND s.sys_form_id = f.sys_form_id ',
  '  ) ',
  'ORDER BY f.sys_form_id, o.sys_lob_id'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- INSERT sys_lob_forms ---------- */
SET @sql = CONCAT(
  'INSERT INTO \`', @schemaName, '\`.\`sys_lob_forms\` (sys_lob_id, lob_code, sys_form_id) ',
  'SELECT DISTINCT o.sys_lob_id, o.lob_code, f.sys_form_id ',
  'FROM \`', @schemaName, '\`.\`org_lobs\` o ',
  'JOIN tmp_sys_form_ids f ',
  'WHERE (o.is_deleted IS NULL OR o.is_deleted <> 1) ',
  '  AND ', @lobIdFilterO, ' ',
  '  AND NOT EXISTS ( ',
  '    SELECT 1 FROM \`', @schemaName, '\`.\`sys_lob_forms\` s ',
  '    WHERE s.sys_lob_id = o.sys_lob_id ',
  '      AND LOWER(TRIM(s.lob_code)) = LOWER(TRIM(o.lob_code)) ',
  '      AND s.sys_form_id = f.sys_form_id ',
  '  )'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS sys_lob_forms_rows_inserted;

/* ---------- Optional: PREVIEW org_lob_forms ---------- */
SET @sql = CONCAT(
  'SELECT ol.org_id, slf.sys_lob_form_id, ol.org_lob_id, slf.sys_form_id ',
  'FROM \`', @schemaName, '\`.\`org_lobs\` ol ',
  'JOIN \`', @schemaName, '\`.\`sys_lob_forms\` slf ',
  '  ON slf.sys_lob_id = ol.sys_lob_id ',
  ' AND LOWER(TRIM(slf.lob_code)) = LOWER(TRIM(ol.lob_code)) ',
  'JOIN tmp_sys_form_ids f ON f.sys_form_id = slf.sys_form_id ',
  'WHERE (ol.is_deleted IS NULL OR ol.is_deleted <> 1) ',
  '  AND ', @lobIdFilterOl, ' ',
  '  AND NOT EXISTS ( ',
  '    SELECT 1 FROM \`', @schemaName, '\`.\`org_lob_forms\` olf ',
  '    WHERE olf.org_lob_id = ol.org_lob_id ',
  '      AND olf.sys_form_id = slf.sys_form_id ',
  '  ) ',
  'ORDER BY slf.sys_form_id, ol.org_lob_id'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- INSERT org_lob_forms ---------- */
SET @sql = CONCAT(
  'INSERT INTO \`', @schemaName, '\`.\`org_lob_forms\` ',
  '  (org_id, sys_lob_form_id, org_lob_id, sys_form_id) ',
  'SELECT ol.org_id, slf.sys_lob_form_id, ol.org_lob_id, slf.sys_form_id ',
  'FROM \`', @schemaName, '\`.\`org_lobs\` ol ',
  'JOIN \`', @schemaName, '\`.\`sys_lob_forms\` slf ',
  '  ON slf.sys_lob_id = ol.sys_lob_id ',
  ' AND LOWER(TRIM(slf.lob_code)) = LOWER(TRIM(ol.lob_code)) ',
  'JOIN tmp_sys_form_ids f ON f.sys_form_id = slf.sys_form_id ',
  'WHERE (ol.is_deleted IS NULL OR ol.is_deleted <> 1) ',
  '  AND ', @lobIdFilterOl, ' ',
  '  AND NOT EXISTS ( ',
  '    SELECT 1 FROM \`', @schemaName, '\`.\`org_lob_forms\` olf ',
  '    WHERE olf.org_lob_id = ol.org_lob_id ',
  '      AND olf.sys_form_id = slf.sys_form_id ',
  '  )'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS org_lob_forms_rows_inserted;

/* ---------- VERIFY (same session, before COMMIT) ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`sys_lob_forms\` ',
  'WHERE sys_form_id IN (SELECT sys_form_id FROM tmp_sys_form_ids) ',
  'ORDER BY sys_form_id, sys_lob_id'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`org_lob_forms\` ',
  'WHERE sys_form_id IN (SELECT sys_form_id FROM tmp_sys_form_ids) ',
  'ORDER BY sys_form_id, org_lob_id'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- Choose one ---------- */
ROLLBACK;
-- COMMIT;`;
}

/* ═══════════════════════════════════════════
   Tab 1: Add Sys Forms
   ═══════════════════════════════════════════ */
function AddSysFormsTab() {
  const { connection } = useConnection();
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedTemplates, setSelectedTemplates] = useState([]);
  const [schemaName, setSchemaName] = useState("wrk-cmn_plt_db-");
  const [classification, setClassification] = useState("STANDARD");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = useCallback(async () => {
    if (!searchText.trim()) { setSearchResults([]); return; }
    setSearching(true); setError(""); setHasSearched(false);
    try {
      const result = await searchTemplatesByName({
        uri: connection.uri, database: connection.database,
        collection: connection.collection, searchText: searchText.trim(), limit: 30,
      });
      setSearchResults(result.data || []);
      setHasSearched(true);
    } catch (err) { setError(err.message); }
    finally { setSearching(false); }
  }, [searchText, connection]);

  function handleKeyDown(e) { if (e.key === "Enter") handleSearch(); }
  function addTemplate(t) {
    if (selectedTemplates.find(s => s.template_id === t.template_id)) return;
    setSelectedTemplates(prev => [...prev, { ...t }]);
  }
  function removeTemplate(id) { setSelectedTemplates(prev => prev.filter(t => t.template_id !== id)); }
  function clearSelected() { setSelectedTemplates([]); }
  function updateTemplateField(id, field, value) {
    setSelectedTemplates(prev => prev.map(t => t.template_id === id ? { ...t, [field]: value } : t));
  }

  const commonHeader = `SET @schemaName         = '${escapeSQL(schemaName)}';`;

  const insertBlocks = selectedTemplates
    .map(t => generatePerTemplateSQL(t, classification))
    .join("\n\n-- ────────────────────────────────────────\n\n");

  const kndIds = selectedTemplates.map(t => `''${escapeSQL(t.template_id)}''`).join(", ");
  const selectVerify = selectedTemplates.length > 0
    ? `-- Verify inserted rows\nSET @verify = CONCAT('SELECT * FROM \`', @schemaName, '\`.\`sys_forms\` WHERE \`knd_template_id\` IN (${kndIds})');\nPREPARE verify_stmt FROM @verify;\nEXECUTE verify_stmt;\nDEALLOCATE PREPARE verify_stmt;`
    : "";

  const generatedSQL = selectedTemplates.length > 0
    ? `${commonHeader}\n\n-- Fix auto_increment gap issue\nSET SESSION auto_increment_increment = 1;\nSET @sql = CONCAT('ALTER TABLE \`', @schemaName, '\`.\`sys_forms\` AUTO_INCREMENT = 1');\nPREPARE stmt FROM @sql;\nEXECUTE stmt;\nDEALLOCATE PREPARE stmt;\n\nSTART TRANSACTION;\n\n${insertBlocks}\n\n${selectVerify}\n\nCOMMIT;\n-- ROLLBACK;  -- Uncomment to rollback instead of commit`
    : "";

  function handleCopy() {
    if (!generatedSQL) return;
    navigator.clipboard.writeText(generatedSQL);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  function handleDownload() {
    if (!generatedSQL) return;
    const blob = new Blob([generatedSQL], { type: "text/sql" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "sys_forms_insert.sql"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-600" /> Configuration
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Schema Name</label>
            <input type="text" value={schemaName} onChange={e => setSchemaName(e.target.value)}
              placeholder="wrk-cmn_plt_db-1106014"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Form Classification</label>
            <select value={classification} onChange={e => setClassification(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white">
              {CLASSIFICATION_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <Search className="w-4 h-4 text-emerald-600" /> Search & Select Templates
        </h3>
        <div className="flex gap-2 mb-3">
          <input type="text" value={searchText} onChange={e => setSearchText(e.target.value)}
            onKeyDown={handleKeyDown} placeholder="Search by name, template ID, or purpose..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none" />
          <button onClick={handleSearch} disabled={searching || !searchText.trim()}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5" /> {searching ? "..." : "Search"}
          </button>
        </div>
        <ErrorBanner message={error} />
        {hasSearched && searchResults.length === 0 && !error && (
          <div className="p-4 text-center text-sm text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
            No templates found for <span className="font-semibold text-gray-700">"{searchText}"</span>.
          </div>
        )}
        {searchResults.length > 0 && (
          <div className="border border-gray-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-gray-50 z-10">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600 w-8"></th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">ID</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">Name</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">Purpose</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">Cat</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">fUID</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">oldFormId</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {searchResults.map(t => {
                  const isSelected = selectedTemplates.some(s => s.template_id === t.template_id);
                  return (
                    <tr key={t.template_id} className={`hover:bg-emerald-50/50 ${isSelected ? "bg-emerald-50" : ""}`}>
                      <td className="px-3 py-2">
                        <button onClick={() => addTemplate(t)} disabled={isSelected}
                          className={`p-1 rounded transition-colors ${isSelected ? "text-emerald-600" : "text-gray-400 hover:text-emerald-600 hover:bg-emerald-50"}`}>
                          {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                      <td className="px-3 py-2 font-mono text-gray-800">{t.template_id}</td>
                      <td className="px-3 py-2 text-gray-700 max-w-[200px] truncate" title={t.name}>{t.name}</td>
                      <td className="px-3 py-2 font-mono text-gray-500">{t.purpose}</td>
                      <td className="px-3 py-2 text-gray-500">{t.category}</td>
                      <td className="px-3 py-2 font-mono text-gray-500">{t.fuid}</td>
                      <td className="px-3 py-2 font-mono text-gray-500">{t.oldFormId}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedTemplates.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Selected Templates ({selectedTemplates.length})</h3>
            <button onClick={clearSelected}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-red-50 text-red-700 rounded-lg border border-red-200 hover:bg-red-100 transition-colors">
              <Trash2 className="w-3 h-3" /> Clear All
            </button>
          </div>
          <div className="border border-gray-200 rounded-lg overflow-hidden overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600 w-8"></th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">template_id</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">formName</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">formPurpose</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">formVersion</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">formCategory</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">classification</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">formUid</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">oldFormId</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">parentTemplateId</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {selectedTemplates.map(t => (
                  <tr key={t.template_id} className="hover:bg-gray-50/50">
                    <td className="px-3 py-2">
                      <button onClick={() => removeTemplate(t.template_id)} className="p-0.5 text-gray-300 hover:text-red-600">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </td>
                    <td className="px-3 py-2 font-mono text-gray-800 font-semibold">{t.template_id}</td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.name} onChange={e => updateTemplateField(t.template_id, "name", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[120px]" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.purpose} onChange={e => updateTemplateField(t.template_id, "purpose", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[120px]" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.version || "1.0"} onChange={e => updateTemplateField(t.template_id, "version", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[50px]" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={String(t.category ?? "")} onChange={e => updateTemplateField(t.template_id, "category", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[40px]" />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1 items-center">
                        <select value={t.classification || classification} onChange={e => updateTemplateField(t.template_id, "classification", e.target.value)}
                          className="px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white">
                          {CLASSIFICATION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                        {(t.classification || classification) === "NULL" && (
                          <select value={t.subCategory ?? 0} onChange={e => updateTemplateField(t.template_id, "subCategory", e.target.value)}
                            className="px-2 py-1 border border-orange-300 rounded text-xs focus:ring-1 focus:ring-orange-400 outline-none bg-orange-50 text-orange-800">
                            {Array.from({length: 15}, (_, i) => <option key={i} value={i}>{i}</option>)}
                          </select>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.fuid || ""} onChange={e => updateTemplateField(t.template_id, "fuid", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[60px]" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.oldFormId || ""} onChange={e => updateTemplateField(t.template_id, "oldFormId", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[60px]" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.parentTemplateId || ""} onChange={e => updateTemplateField(t.template_id, "parentTemplateId", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[60px]" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedTemplates.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated SQL ({selectedTemplates.length} {selectedTemplates.length === 1 ? "statement" : "statements"})
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy SQL"}
              </button>
              <button onClick={handleDownload}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors">
                <Download className="w-3 h-3" /> Download .sql
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">
              {generatedSQL}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Tab 1b: Add Sys Forms with explicit sys_form_id (replace if exists)
   ═══════════════════════════════════════════ */
function generatePerTemplateSQLWithId(template, globalClassification) {
  const formName = escapeSQL(template.name);
  const formPurpose = escapeSQL(template.purpose);
  const formVersion = escapeSQL(template.version || '1.0');
  const formCategory = escapeSQL(template.category);
  const kndTemplateId = escapeSQL(template.template_id);
  const formUid = escapeSQL(template.fuid);
  const sysFormId = escapeSQL(template.sysFormId || '');
  const hasOldFormId = !!(template.oldFormId && String(template.oldFormId).trim());
  const formOldId = escapeSQL(template.oldFormId);
  const hasParent = !!(template.parentTemplateId && String(template.parentTemplateId).trim());
  const parentTplId = escapeSQL(template.parentTemplateId);
  const resolvedClassification = template.classification || globalClassification;
  const nullClassification = resolvedClassification === 'NULL';
  const formClassification = nullClassification ? null : escapeSQL(resolvedClassification);

  const subCategory = String(template.subCategory ?? '0');
  const classColSeg = nullClassification ? ', \`form_sub_category\`' : ', \`form_classifications\`';
  const classValSeg = nullClassification ? ", ''', @formSubCategory, '''" : ", ''', @formClassification, '''";
  const classUpdSeg = nullClassification ? "\`form_sub_category\` = VALUES(\`form_sub_category\`)" : "\`form_classifications\` = VALUES(\`form_classifications\`)";

  let lines = `SET @sysFormId          = '${sysFormId}';
SET @formName           = '${formName}';
SET @formPurpose        = '${formPurpose}';
SET @formVersion        = '${formVersion}';
SET @formCategory       = '${formCategory}';
${nullClassification
    ? `SET @formSubCategory    = '${subCategory}';`
    : `SET @formClassification = '${formClassification}';`
}
SET @kndTemplateId      = '${kndTemplateId}';
SET @formUid            = '${formUid}';`;

  if (hasOldFormId) {
    lines += `\nSET @formOldId          = '${formOldId}';`;
  }

  if (hasParent) {
    lines += `\nSET @parentTemplateId   = '${parentTplId}';`;
  }

  let parentLookup = '';
  if (hasParent) {
    parentLookup = `
SET @parentSysFormId = NULL;
SET @sql = CONCAT(
  'SELECT sys_form_id INTO @parentSysFormId ',
  'FROM \`', @schemaName, '\`.\`sys_forms\` ',
  'WHERE knd_template_id = ''', @parentTemplateId, ''' LIMIT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
`;
  }

  const parentColSeg = hasParent ? ', \`parent_sys_form_id\`' : '';
  const parentValSeg = hasParent ? ", ', IFNULL(CONCAT('''', @parentSysFormId, ''''), 'NULL'), '" : '';
  const parentUpdSeg = hasParent ? ', \`parent_sys_form_id\` = VALUES(\`parent_sys_form_id\`)' : '';
  const oldIdColSeg = hasOldFormId ? ', \`form_old_id\`' : '';
  const oldIdValSeg = hasOldFormId ? ", ''', @formOldId, '''" : '';
  const oldIdUpdSeg = hasOldFormId ? ', \`form_old_id\` = VALUES(\`form_old_id\`)' : '';

  const colsList = `(\`sys_form_id\`, \`form_name\`, \`form_purpose\`, \`form_version\`, \`form_category\`${classColSeg}, \`knd_template_id\`, \`form_uid\`${oldIdColSeg}${parentColSeg})`;
  const valuesList = `''', @sysFormId, ''', ''', @formName, ''', ''', @formPurpose, ''', ''', @formVersion, ''', ''', @formCategory, '''${classValSeg}, ''', @kndTemplateId, ''', ''', @formUid, '''${oldIdValSeg}${parentValSeg}`;
  const updateList = `\`form_name\` = VALUES(\`form_name\`), \`form_purpose\` = VALUES(\`form_purpose\`), \`form_version\` = VALUES(\`form_version\`), \`form_category\` = VALUES(\`form_category\`), ${classUpdSeg}, \`knd_template_id\` = VALUES(\`knd_template_id\`), \`form_uid\` = VALUES(\`form_uid\`)${oldIdUpdSeg}${parentUpdSeg}`;

  return `${lines}
${parentLookup}
SET @sql = CONCAT(
  'INSERT INTO \`', @schemaName, '\`.\`sys_forms\` ',
  '${colsList} ',
  'SELECT ${valuesList} ',
  'ON DUPLICATE KEY UPDATE ${updateList}'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;`;
}

function AddSysFormsWithIdTab() {
  const { connection } = useConnection();
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedTemplates, setSelectedTemplates] = useState([]);
  const [schemaName, setSchemaName] = useState('wrk-cmn_plt_db-');
  const [classification, setClassification] = useState('STANDARD');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = useCallback(async () => {
    if (!searchText.trim()) { setSearchResults([]); return; }
    setSearching(true); setError(''); setHasSearched(false);
    try {
      const result = await searchTemplatesByName({
        uri: connection.uri, database: connection.database,
        collection: connection.collection, searchText: searchText.trim(), limit: 30,
      });
      setSearchResults(result.data || []);
      setHasSearched(true);
    } catch (err) { setError(err.message); }
    finally { setSearching(false); }
  }, [searchText, connection]);

  function handleKeyDown(e) { if (e.key === 'Enter') handleSearch(); }
  function addTemplate(t) {
    if (selectedTemplates.find(s => s.template_id === t.template_id)) return;
    setSelectedTemplates(prev => [...prev, { ...t, sysFormId: '' }]);
  }
  function removeTemplate(id) { setSelectedTemplates(prev => prev.filter(t => t.template_id !== id)); }
  function clearSelected() { setSelectedTemplates([]); }
  function updateTemplateField(id, field, value) {
    setSelectedTemplates(prev => prev.map(t => t.template_id === id ? { ...t, [field]: value } : t));
  }

  const commonHeader = `SET @schemaName         = '${escapeSQL(schemaName)}';`;

  const insertBlocks = selectedTemplates
    .map(t => generatePerTemplateSQLWithId(t, classification))
    .join('\n\n-- ────────────────────────────────────────\n\n');

  const sysIds = selectedTemplates.map(t => `''${escapeSQL(t.sysFormId || '')}''`).join(', ');
  const selectVerify = selectedTemplates.length > 0
    ? `-- Verify inserted rows\nSET @verify = CONCAT('SELECT * FROM \`', @schemaName, '\`.\`sys_forms\` WHERE \`sys_form_id\` IN (${sysIds})');\nPREPARE verify_stmt FROM @verify;\nEXECUTE verify_stmt;\nDEALLOCATE PREPARE verify_stmt;`
    : '';

  const hasAllIds = selectedTemplates.length > 0 && selectedTemplates.every(t => t.sysFormId && String(t.sysFormId).trim());

  const generatedSQL = hasAllIds
    ? `${commonHeader}\n\n-- Fix auto_increment gap issue\nSET SESSION auto_increment_increment = 1;\nSET @sql = CONCAT('ALTER TABLE \`', @schemaName, '\`.\`sys_forms\` AUTO_INCREMENT = 1');\nPREPARE stmt FROM @sql;\nEXECUTE stmt;\nDEALLOCATE PREPARE stmt;\n\nSTART TRANSACTION;\n\n${insertBlocks}\n\n${selectVerify}\n\nCOMMIT;\n-- ROLLBACK;  -- Uncomment to rollback instead of commit`
    : '';

  function handleCopy() {
    if (!generatedSQL) return;
    navigator.clipboard.writeText(generatedSQL);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  function handleDownload() {
    if (!generatedSQL) return;
    const blob = new Blob([generatedSQL], { type: 'text/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'sys_forms_insert_with_id.sql'; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className='space-y-6'>
      <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
        <h3 className='text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2'>
          <Database className='w-4 h-4 text-blue-600' /> Configuration
        </h3>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          <div>
            <label className='block text-xs font-semibold text-gray-600 mb-1'>Schema Name</label>
            <input type='text' value={schemaName} onChange={e => setSchemaName(e.target.value)}
              placeholder='wrk-cmn_plt_db-1106014'
              className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none' />
          </div>
          <div>
            <label className='block text-xs font-semibold text-gray-600 mb-1'>Form Classification</label>
            <select value={classification} onChange={e => setClassification(e.target.value)}
              className='w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white'>
              {CLASSIFICATION_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
        <h3 className='text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2'>
          <Search className='w-4 h-4 text-emerald-600' /> Search & Select Templates
        </h3>
        <div className='flex gap-2 mb-3'>
          <input type='text' value={searchText} onChange={e => setSearchText(e.target.value)}
            onKeyDown={handleKeyDown} placeholder='Search by name, template ID, or purpose...'
            className='flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none' />
          <button onClick={handleSearch} disabled={searching || !searchText.trim()}
            className='px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors flex items-center gap-1.5'>
            <Search className='w-3.5 h-3.5' /> {searching ? '...' : 'Search'}
          </button>
        </div>
        <ErrorBanner message={error} />
        {hasSearched && searchResults.length === 0 && !error && (
          <div className='p-4 text-center text-sm text-gray-500 bg-gray-50 rounded-lg border border-gray-200'>
            No templates found for <span className='font-semibold text-gray-700'>"{searchText}"</span>.
          </div>
        )}
        {searchResults.length > 0 && (
          <div className='border border-gray-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto'>
            <table className='w-full text-xs'>
              <thead className='sticky top-0 bg-gray-50 z-10'>
                <tr>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600 w-8'></th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>ID</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>Name</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>Purpose</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>Cat</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>fUID</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>oldFormId</th>
                </tr>
              </thead>
              <tbody className='divide-y divide-gray-100'>
                {searchResults.map(t => {
                  const isSelected = selectedTemplates.some(s => s.template_id === t.template_id);
                  return (
                    <tr key={t.template_id} className={`hover:bg-emerald-50/50 ${isSelected ? 'bg-emerald-50' : ''}`}>
                      <td className='px-3 py-2'>
                        <button onClick={() => addTemplate(t)} disabled={isSelected}
                          className={`p-1 rounded transition-colors ${isSelected ? 'text-emerald-600' : 'text-gray-400 hover:text-emerald-600 hover:bg-emerald-50'}`}>
                          {isSelected ? <Check className='w-3.5 h-3.5' /> : <Plus className='w-3.5 h-3.5' />}
                        </button>
                      </td>
                      <td className='px-3 py-2 font-mono text-gray-800'>{t.template_id}</td>
                      <td className='px-3 py-2 text-gray-700 max-w-[200px] truncate' title={t.name}>{t.name}</td>
                      <td className='px-3 py-2 font-mono text-gray-500'>{t.purpose}</td>
                      <td className='px-3 py-2 text-gray-500'>{t.category}</td>
                      <td className='px-3 py-2 font-mono text-gray-500'>{t.fuid}</td>
                      <td className='px-3 py-2 font-mono text-gray-500'>{t.oldFormId}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedTemplates.length > 0 && (
        <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
          <div className='flex items-center justify-between mb-3'>
            <h3 className='text-sm font-semibold text-gray-800'>Selected Templates ({selectedTemplates.length})</h3>
            <button onClick={clearSelected}
              className='flex items-center gap-1 px-2.5 py-1.5 text-xs bg-red-50 text-red-700 rounded-lg border border-red-200 hover:bg-red-100 transition-colors'>
              <Trash2 className='w-3 h-3' /> Clear All
            </button>
          </div>
          {!hasAllIds && (
            <div className='mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700'>
              <strong>Warning:</strong> Each template needs a sys_form_id value before SQL can be generated.
            </div>
          )}
          <div className='border border-gray-200 rounded-lg overflow-hidden overflow-x-auto'>
            <table className='w-full text-xs'>
              <thead className='bg-gray-50'>
                <tr>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600 w-8'></th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>template_id</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>sys_form_id</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>formName</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>formPurpose</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>formVersion</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>formCategory</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>classification</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>formUid</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>oldFormId</th>
                  <th className='px-3 py-2 text-left font-semibold text-gray-600'>parentTemplateId</th>
                </tr>
              </thead>
              <tbody className='divide-y divide-gray-100'>
                {selectedTemplates.map(t => (
                  <tr key={t.template_id} className='hover:bg-gray-50/50'>
                    <td className='px-3 py-2'>
                      <button onClick={() => removeTemplate(t.template_id)} className='p-0.5 text-gray-300 hover:text-red-600'>
                        <X className='w-3.5 h-3.5' />
                      </button>
                    </td>
                    <td className='px-3 py-2 font-mono text-gray-800 font-semibold'>{t.template_id}</td>
                    <td className='px-3 py-2'>
                      <input type='text' value={t.sysFormId || ''} onChange={e => updateTemplateField(t.template_id, 'sysFormId', e.target.value)}
                        placeholder='e.g. 1922'
                        className='w-full px-2 py-1 border border-orange-300 rounded text-xs font-mono focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none min-w-[60px] bg-orange-50' />
                    </td>
                    <td className='px-3 py-2'>
                      <input type='text' value={t.name} onChange={e => updateTemplateField(t.template_id, 'name', e.target.value)}
                        className='w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[120px]' />
                    </td>
                    <td className='px-3 py-2'>
                      <input type='text' value={t.purpose} onChange={e => updateTemplateField(t.template_id, 'purpose', e.target.value)}
                        className='w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[120px]' />
                    </td>
                    <td className='px-3 py-2'>
                      <input type='text' value={t.version || '1.0'} onChange={e => updateTemplateField(t.template_id, 'version', e.target.value)}
                        className='w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[50px]' />
                    </td>
                    <td className='px-3 py-2'>
                      <input type='text' value={String(t.category ?? '')} onChange={e => updateTemplateField(t.template_id, 'category', e.target.value)}
                        className='w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[40px]' />
                    </td>
                    <td className='px-3 py-2'>
                      <div className='flex gap-1 items-center'>
                        <select value={t.classification || classification} onChange={e => updateTemplateField(t.template_id, 'classification', e.target.value)}
                          className='px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white'>
                          {CLASSIFICATION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                        {(t.classification || classification) === 'NULL' && (
                          <select value={t.subCategory ?? 0} onChange={e => updateTemplateField(t.template_id, 'subCategory', e.target.value)}
                            className='px-2 py-1 border border-orange-300 rounded text-xs focus:ring-1 focus:ring-orange-400 outline-none bg-orange-50 text-orange-800'>
                            {Array.from({length: 15}, (_, i) => <option key={i} value={i}>{i}</option>)}
                          </select>
                        )}
                      </div>
                    </td>
                    <td className='px-3 py-2'>
                      <input type='text' value={t.fuid || ''} onChange={e => updateTemplateField(t.template_id, 'fuid', e.target.value)}
                        className='w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[60px]' />
                    </td>
                    <td className='px-3 py-2'>
                      <input type='text' value={t.oldFormId || ''} onChange={e => updateTemplateField(t.template_id, 'oldFormId', e.target.value)}
                        className='w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[60px]' />
                    </td>
                    <td className='px-3 py-2'>
                      <input type='text' value={t.parentTemplateId || ''} onChange={e => updateTemplateField(t.template_id, 'parentTemplateId', e.target.value)}
                        className='w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[60px]' />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {hasAllIds && (
        <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
          <div className='flex items-center justify-between mb-3'>
            <h3 className='text-sm font-semibold text-gray-800'>
              Generated SQL ({selectedTemplates.length} {selectedTemplates.length === 1 ? 'statement' : 'statements'}) — INSERT with ON DUPLICATE KEY UPDATE
            </h3>
            <div className='flex gap-2'>
              <button onClick={handleCopy}
                className='flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors'>
                {copied ? <Check className='w-3 h-3' /> : <Copy className='w-3 h-3' />}
                {copied ? 'Copied!' : 'Copy SQL'}
              </button>
              <button onClick={handleDownload}
                className='flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors'>
                <Download className='w-3 h-3' /> Download .sql
              </button>
            </div>
          </div>
          <div className='rounded-lg overflow-hidden border border-gray-200'>
            <pre className='p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono'>
              {generatedSQL}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Tab 2: Sys Lob + Org Lob Forms
   ═══════════════════════════════════════════ */
function LobFormsTab() {
  const [schemaName, setSchemaName] = useState("stg-cmn_plt_db-");
  const [lobMode, setLobMode] = useState("all");
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [customCodes, setCustomCodes] = useState("");
  const [orgLobIds, setOrgLobIds] = useState("");
  const [sysFormIds, setSysFormIds] = useState("");
  const [copied, setCopied] = useState(false);

  const lobFilter = buildLobFilter(lobMode, selectedGroups, customCodes, orgLobIds);
  const generatedSQL = sysFormIds.trim() ? generateLobFormsSQL(schemaName, lobFilter, sysFormIds) : "";

  function handleCopy() {
    if (!generatedSQL) return;
    navigator.clipboard.writeText(generatedSQL);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  function handleDownload() {
    if (!generatedSQL) return;
    const blob = new Blob([generatedSQL], { type: "text/sql" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "lob_forms_insert.sql"; a.click();
    URL.revokeObjectURL(url);
  }

  const idCount = sysFormIds.split(/[\s,]+/).filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-600" /> Configuration
        </h3>
        <div className="mb-4">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Schema Name</label>
          <input type="text" value={schemaName} onChange={e => setSchemaName(e.target.value)}
            placeholder="stg-cmn_plt_db-6014"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
        </div>
        <div className="mb-4">
          <LobSelector lobMode={lobMode} setLobMode={setLobMode}
            selectedGroups={selectedGroups} setSelectedGroups={setSelectedGroups}
            customCodes={customCodes} setCustomCodes={setCustomCodes}
            orgLobIds={orgLobIds} setOrgLobIds={setOrgLobIds} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Sys Form IDs <span className="font-normal text-gray-400">({idCount} {idCount === 1 ? "ID" : "IDs"})</span>
          </label>
          <textarea
            value={sysFormIds}
            onChange={e => setSysFormIds(e.target.value)}
            placeholder="Enter sys_form_ids separated by commas or newlines:&#10;1011, 1025, 1036, 1047&#10;1048, 1060, 1317"
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-y"
          />
        </div>
      </div>

      {generatedSQL && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated SQL — sys_lob_forms + org_lob_forms
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy SQL"}
              </button>
              <button onClick={handleDownload}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors">
                <Download className="w-3 h-3" /> Download .sql
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[600px] whitespace-pre-wrap font-mono">
              {generatedSQL}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Tab 2b: Rename Sys Forms
   ═══════════════════════════════════════════ */
function RenameSysFormsTab() {
  const [schemaName, setSchemaName] = useState("wrk-cmn_plt_db-");
  const [kndTemplateId, setKndTemplateId] = useState("");
  const [newFormName, setNewFormName] = useState("");
  const [copied, setCopied] = useState(false);

  const hasValid = schemaName.trim() && kndTemplateId.trim() && newFormName.trim();
  const schema = escapeSQL(schemaName);
  const kndId = escapeSQL(kndTemplateId);
  const formName = escapeSQL(newFormName);

  let generatedSQL = "";
  if (hasValid) {
    generatedSQL = `SET SQL_SAFE_UPDATES = 1;
START TRANSACTION;
SET SQL_SAFE_UPDATES = 0;

SET @schemaName = '${schema}';
SET @kndTemplateId = '${kndId}';
SET @newFormName = '${formName}';

/* ---------- PREVIEW: row to be renamed ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`sys_forms\` ',
  'WHERE \`knd_template_id\` = ''', @kndTemplateId, ''''
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- UPDATE: rename form ---------- */
SET @sql = CONCAT(
  'UPDATE \`', @schemaName, '\`.\`sys_forms\` ',
  'SET \`form_name\` = ''', @newFormName, ''' ',
  'WHERE \`knd_template_id\` = ''', @kndTemplateId, ''''
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS rows_renamed;

/* ---------- VERIFY ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`sys_forms\` ',
  'WHERE \`knd_template_id\` = ''', @kndTemplateId, ''''
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET SQL_SAFE_UPDATES = 1;

/* ---------- Choose one ---------- */
-- ROLLBACK;
COMMIT;`;
  }

  function handleCopy() {
    if (!generatedSQL) return;
    navigator.clipboard.writeText(generatedSQL);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  function handleDownload() {
    if (!generatedSQL) return;
    const blob = new Blob([generatedSQL], { type: "text/sql" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "rename_sys_form.sql"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-indigo-600" /> Configuration
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Schema Name</label>
            <input type="text" value={schemaName} onChange={e => setSchemaName(e.target.value)}
              placeholder="wrk-cmn_plt_db-1106014"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">knd_template_id</label>
            <input type="text" value={kndTemplateId} onChange={e => setKndTemplateId(e.target.value)}
              placeholder="e.g. 100000928"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">New Form Name</label>
            <input type="text" value={newFormName} onChange={e => setNewFormName(e.target.value)}
              placeholder="e.g. Clinical Swallow Evaluation"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none" />
          </div>
        </div>
      </div>

      {generatedSQL && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated SQL — Rename sys_forms
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy SQL"}
              </button>
              <button onClick={handleDownload}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors">
                <Download className="w-3 h-3" /> Download .sql
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[600px] whitespace-pre-wrap font-mono">
              {generatedSQL}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Tab 3: Delete Sys Forms
   ═══════════════════════════════════════════ */
function DeleteSysFormsTab({ hard = false }) {
  const [schemaName, setSchemaName] = useState("wrk-cmn_plt_db-");
  const [kndTemplateIds, setKndTemplateIds] = useState("");
  const [copied, setCopied] = useState(false);

  const ids = kndTemplateIds.split(/[\s,]+/).filter(Boolean);
  const idCount = ids.length;

  let generatedSQL = "";
  if (idCount > 0) {
    const schema = escapeSQL(schemaName);
    const whereClause = ids.map(id => `''${escapeSQL(id)}''`).join(", ");

    generatedSQL = `SET SQL_SAFE_UPDATES = 0;

SET @schemaName = '${schema}';

START TRANSACTION;

/* ---------- PREVIEW: rows to be soft-deleted ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`sys_forms\` ',
  'WHERE \`knd_template_id\` IN (${whereClause}) ',
  'AND (\`is_deleted\` IS NULL OR \`is_deleted\` <> 1)'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- UPDATE: soft-delete ---------- */
SET @sql = CONCAT(
  'UPDATE \`', @schemaName, '\`.\`sys_forms\` ',
  'SET \`is_deleted\` = 1 ',
  'WHERE \`knd_template_id\` IN (${whereClause}) ',
  'AND (\`is_deleted\` IS NULL OR \`is_deleted\` <> 1)'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS rows_soft_deleted;

/* ---------- VERIFY ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`sys_forms\` ',
  'WHERE \`knd_template_id\` IN (${whereClause})'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- Choose one ---------- */
ROLLBACK;
-- COMMIT;

SET SQL_SAFE_UPDATES = 1;`;
  }

  function handleCopy() {
    if (!generatedSQL) return;
    navigator.clipboard.writeText(generatedSQL);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  function handleDownload() {
    if (!generatedSQL) return;
    const blob = new Blob([generatedSQL], { type: "text/sql" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "delete_sys_forms.sql"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-red-600" /> Configuration
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Schema Name</label>
            <input type="text" value={schemaName} onChange={e => setSchemaName(e.target.value)}
              placeholder="wrk-cmn_plt_db-1106014"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            knd_template_id(s) <span className="font-normal text-gray-400">({idCount} {idCount === 1 ? "ID" : "IDs"})</span>
          </label>
          <textarea
            value={kndTemplateIds}
            onChange={e => setKndTemplateIds(e.target.value)}
            placeholder="Enter knd_template_ids separated by commas or newlines:&#10;100000938, 100000939&#10;100000940"
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none resize-y"
          />
        </div>
      </div>

      {generatedSQL && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated SQL — Soft Delete sys_forms
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy SQL"}
              </button>
              <button onClick={handleDownload}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors">
                <Download className="w-3 h-3" /> Download .sql
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[600px] whitespace-pre-wrap font-mono">
              {generatedSQL}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Tab 3b: Delete Sys Form (by sys_form_id)
   ═══════════════════════════════════════════ */
function DeleteSysFormTab() {
  const [schemaName, setSchemaName] = useState("wrk-cmn_plt_db-");
  const [sysFormIds, setSysFormIds] = useState("");
  const [copied, setCopied] = useState(false);

  const ids = sysFormIds.split(/[\s,]+/).filter(Boolean);
  const idCount = ids.length;

  let generatedSQL = "";
  if (idCount > 0) {
    const schema = escapeSQL(schemaName);
    const whereClause = ids.map(id => `''${escapeSQL(id)}''`).join(", ");

    generatedSQL = `SET SQL_SAFE_UPDATES = 0;

SET @schemaName = '${schema}';

START TRANSACTION;

/* ---------- PREVIEW: rows to be soft-deleted ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`sys_forms\` ',
  'WHERE \`sys_form_id\` IN (${whereClause}) ',
  'AND (\`is_deleted\` IS NULL OR \`is_deleted\` <> 1)'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- UPDATE: soft-delete ---------- */
SET @sql = CONCAT(
  'UPDATE \`', @schemaName, '\`.\`sys_forms\` ',
  'SET \`is_deleted\` = 1 ',
  'WHERE \`sys_form_id\` IN (${whereClause}) ',
  'AND (\`is_deleted\` IS NULL OR \`is_deleted\` <> 1)'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS rows_soft_deleted;

/* ---------- VERIFY ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`sys_forms\` ',
  'WHERE \`sys_form_id\` IN (${whereClause})'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- Choose one ---------- */
ROLLBACK;
-- COMMIT;

SET SQL_SAFE_UPDATES = 1;`;
  }

  function handleCopy() {
    if (!generatedSQL) return;
    navigator.clipboard.writeText(generatedSQL);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  function handleDownload() {
    if (!generatedSQL) return;
    const blob = new Blob([generatedSQL], { type: "text/sql" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "delete_sys_form.sql"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-red-600" /> Configuration
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Schema Name</label>
            <input type="text" value={schemaName} onChange={e => setSchemaName(e.target.value)}
              placeholder="wrk-cmn_plt_db-1106014"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            sys_form_id(s) <span className="font-normal text-gray-400">({idCount} {idCount === 1 ? "ID" : "IDs"})</span>
          </label>
          <textarea
            value={sysFormIds}
            onChange={e => setSysFormIds(e.target.value)}
            placeholder="Enter sys_form_ids separated by commas or newlines:&#10;1011, 1025, 1036&#10;1047, 1060"
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none resize-y"
          />
        </div>
      </div>

      {generatedSQL && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated SQL — Soft Delete sys_forms (by sys_form_id)
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy SQL"}
              </button>
              <button onClick={handleDownload}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors">
                <Download className="w-3 h-3" /> Download .sql
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[600px] whitespace-pre-wrap font-mono">
              {generatedSQL}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Tab 3c: Delete Org Forms (by sys_form_id or knd_template_id)
   ═══════════════════════════════════════════ */
function DeleteOrgFormsTab() {
  const [schemaName, setSchemaName] = useState("wrk-cmn_plt_db-");
  const [inputMode, setInputMode] = useState("sys_form_id");
  const [sysFormIds, setSysFormIds] = useState("");
  const [kndTemplateIds, setKndTemplateIds] = useState("");
  const [copied, setCopied] = useState(false);

  const sysIds = sysFormIds.split(/[\s,]+/).filter(Boolean);
  const kndIds = kndTemplateIds.split(/[\s,]+/).filter(Boolean);
  const sysIdCount = sysIds.length;
  const kndIdCount = kndIds.length;
  const hasInput = inputMode === "sys_form_id" ? sysIdCount > 0 : kndIdCount > 0;

  let generatedSQL = "";
  if (hasInput) {
    const schema = escapeSQL(schemaName);
    const kndWhereClause = kndIds.map(id => `''${escapeSQL(id)}''`).join(", ");
    const whereClause = inputMode === "sys_form_id"
      ? sysIds.map(id => `''${escapeSQL(id)}''`).join(", ")
      : `SELECT sys_form_id FROM \`${schema}\`.\`sys_forms\` WHERE knd_template_id IN (${kndWhereClause})`;
    const resolveBlock = inputMode === "knd_template_id"
      ? `/* ---------- RESOLVE: sys_form_id(s) from knd_template_id(s) ---------- */
SET @sql = CONCAT(
  'SELECT sys_form_id FROM \`', @schemaName, '\`.\`sys_forms\` ',
  'WHERE knd_template_id IN (${kndWhereClause})'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

`
      : "";

    generatedSQL = `SET SQL_SAFE_UPDATES = 0;

SET @schemaName = '${schema}';

START TRANSACTION;

${resolveBlock}/* ---------- PREVIEW: rows to be soft-deleted (org_lob_forms) ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`org_lob_forms\` ',
  'WHERE \`sys_form_id\` IN (${whereClause}) ',
  'AND (\`is_deleted\` IS NULL OR \`is_deleted\` <> 1)'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- UPDATE: soft-delete org_lob_forms ---------- */
SET @sql = CONCAT(
  'UPDATE \`', @schemaName, '\`.\`org_lob_forms\` ',
  'SET \`is_deleted\` = 1 ',
  'WHERE \`sys_form_id\` IN (${whereClause}) ',
  'AND (\`is_deleted\` IS NULL OR \`is_deleted\` <> 1)'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS org_lob_forms_rows_soft_deleted;

/* ---------- PREVIEW: rows to be soft-deleted (sys_lob_forms) ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`sys_lob_forms\` ',
  'WHERE \`sys_form_id\` IN (${whereClause}) ',
  'AND (\`is_deleted\` IS NULL OR \`is_deleted\` <> 1)'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- UPDATE: soft-delete sys_lob_forms ---------- */
SET @sql = CONCAT(
  'UPDATE \`', @schemaName, '\`.\`sys_lob_forms\` ',
  'SET \`is_deleted\` = 1 ',
  'WHERE \`sys_form_id\` IN (${whereClause}) ',
  'AND (\`is_deleted\` IS NULL OR \`is_deleted\` <> 1)'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS sys_lob_forms_rows_soft_deleted;

/* ---------- VERIFY ---------- */
SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`org_lob_forms\` ',
  'WHERE \`sys_form_id\` IN (${whereClause})'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = CONCAT(
  'SELECT * FROM \`', @schemaName, '\`.\`sys_lob_forms\` ',
  'WHERE \`sys_form_id\` IN (${whereClause})'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- Choose one ---------- */
ROLLBACK;
-- COMMIT;

SET SQL_SAFE_UPDATES = 1;`;
  }

  function handleCopy() {
    if (!generatedSQL) return;
    navigator.clipboard.writeText(generatedSQL);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  function handleDownload() {
    if (!generatedSQL) return;
    const blob = new Blob([generatedSQL], { type: "text/sql" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "delete_org_forms.sql"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-red-600" /> Configuration
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Schema Name</label>
            <input type='text' value={schemaName} onChange={e => setSchemaName(e.target.value)}
              placeholder='wrk-cmn_plt_db-1106014'
              className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none' />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Input Mode</label>
            <select value={inputMode} onChange={e => setInputMode(e.target.value)}
              className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white'>
              <option value='sys_form_id'>sys_form_id</option>
              <option value='knd_template_id'>knd_template_id</option>
            </select>
          </div>
        </div>
        {inputMode === 'sys_form_id' ? (
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              sys_form_id(s) <span className="font-normal text-gray-400">({sysIdCount} {sysIdCount === 1 ? 'ID' : 'IDs'})</span>
            </label>
            <textarea
              value={sysFormIds}
              onChange={e => setSysFormIds(e.target.value)}
              placeholder='Enter sys_form_ids separated by commas or newlines:&#10;1011, 1025, 1036&#10;1047, 1060'
              rows={4}
              className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none resize-y'
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              knd_template_id(s) <span className="font-normal text-gray-400">({kndIdCount} {kndIdCount === 1 ? 'ID' : 'IDs'})</span>
            </label>
            <textarea
              value={kndTemplateIds}
              onChange={e => setKndTemplateIds(e.target.value)}
              placeholder='Enter knd_template_ids separated by commas or newlines:&#10;knd_tmpl_123, knd_tmpl_456'
              rows={4}
              className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none resize-y'
            />
          </div>
        )}
      </div>

      {generatedSQL && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">
              Generated SQL — Soft Delete org_lob_forms + sys_lob_forms (by {inputMode === 'sys_form_id' ? 'sys_form_id' : 'knd_template_id'})
            </h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy SQL"}
              </button>
              <button onClick={handleDownload}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors">
                <Download className="w-3 h-3" /> Download .sql
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[600px] whitespace-pre-wrap font-mono">
              {generatedSQL}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Tab 4: Add SF Complete (sys_forms -> sys_lob_forms -> org_lob_forms)
   ═══════════════════════════════════════════ */
function generateCompleteSQL(templates, schemaName, classification, lobFilter) {
  if (!templates.length) return "";
  const schema = escapeSQL(schemaName);
  const { orgLobSet, filterO, filterOl } = lobFilter;

  const blocks = templates.map((t, idx) => {
    const formName = escapeSQL(t.name);
    const formPurpose = escapeSQL(t.purpose);
    const formVersion = escapeSQL(t.version || "1.0");
    const formCategory = escapeSQL(t.category);
    const kndTemplateId = escapeSQL(t.template_id);
    const formUid = escapeSQL(t.fuid);
    const resolvedClassification = t.classification || classification;
    const nullClassification = resolvedClassification === "NULL";
    const formClassification = nullClassification ? null : escapeSQL(resolvedClassification);
    const subCategory = String(t.subCategory ?? "0");
    const hasOldFormId = !!(t.oldFormId && String(t.oldFormId).trim());
    const formOldId = escapeSQL(t.oldFormId);
    const hasParent = !!(t.parentTemplateId && String(t.parentTemplateId).trim());
    const parentTplId = escapeSQL(t.parentTemplateId);

    const colsArr = ['\`form_name\`', '\`form_purpose\`', '\`form_version\`', '\`form_category\`', nullClassification ? '\`form_sub_category\`' : '\`form_classifications\`', '\`knd_template_id\`', '\`form_uid\`'];
    const valsArr = ["''', @formName, '''", "''', @formPurpose, '''", "''', @formVersion, '''", "''', @formCategory, '''", nullClassification ? "''', @formSubCategory, '''" : "''', @formClassification, '''", "''', @kndTemplateId, '''", "''', @formUid, '''"];
    if (hasOldFormId) {
      colsArr.push('\`form_old_id\`');
      valsArr.push("''', @formOldId, '''");
    }
    if (hasParent) {
      colsArr.push('\`parent_sys_form_id\`');
      valsArr.push("', IFNULL(CONCAT('''', @parentSysFormId, ''''), 'NULL'), '");
    }

    let vars = `SET @formName           = '${formName}';
SET @formPurpose        = '${formPurpose}';
SET @formVersion        = '${formVersion}';
SET @formCategory       = '${formCategory}';
${nullClassification
      ? `SET @formSubCategory    = '${subCategory}';`
      : `SET @formClassification = '${formClassification}';`
}
SET @kndTemplateId      = '${kndTemplateId}';
SET @formUid            = '${formUid}';`;
    if (hasOldFormId) {
      vars += `\nSET @formOldId          = '${formOldId}';`;
    }
    if (hasParent) {
      vars += `\nSET @parentTemplateId   = '${parentTplId}';`;
    }

    let parentLookup = "";
    if (hasParent) {
      parentLookup = `
SET @parentSysFormId = NULL;
SET @sql = CONCAT(
  'SELECT sys_form_id INTO @parentSysFormId ',
  'FROM \`', @schemaName, '\`.\`sys_forms\` ',
  'WHERE knd_template_id = ''', @parentTemplateId, ''' LIMIT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
`;
    }

    return `-- ============ SF ${idx + 1}: ${t.template_id} ============
${vars}
${parentLookup}
-- STEP 1: Insert into sys_forms (if not exists)
SET @sql = CONCAT(
  'INSERT INTO \`', @schemaName, '\`.\`sys_forms\` ',
  '(${colsArr.join(", ")}) ',
  'SELECT ${valsArr.join(", ")} ',
  'WHERE NOT EXISTS (',
  '  SELECT 1 FROM \`', @schemaName, '\`.\`sys_forms\` f ',
  '  WHERE f.form_uid = ''', @formUid, '''',
  ')'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = CONCAT(
  'SELECT f.sys_form_id INTO @sysFormId ',
  'FROM \`', @schemaName, '\`.\`sys_forms\` f ',
  'WHERE f.form_uid = ''', @formUid, ''' ',
  'LIMIT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- STEP 2: Insert into sys_lob_forms
SET @lobIdFilterSys = ${filterO};

SET @sql = CONCAT(
  'INSERT INTO \`', @schemaName, '\`.\`sys_lob_forms\` (sys_lob_id, lob_code, sys_form_id) ',
  'SELECT DISTINCT o.sys_lob_id, o.lob_code, ''', @sysFormId, ''' ',
  'FROM \`', @schemaName, '\`.\`org_lobs\` o ',
  'WHERE (o.is_deleted IS NULL OR o.is_deleted <> 1) ',
  '  AND ', @lobIdFilterSys, ' ',
  '  AND NOT EXISTS ( ',
  '    SELECT 1 FROM \`', @schemaName, '\`.\`sys_lob_forms\` s ',
  '    WHERE s.sys_lob_id = o.sys_lob_id ',
  '      AND LOWER(TRIM(s.lob_code)) = LOWER(TRIM(o.lob_code)) ',
  '      AND s.sys_form_id = ''', @sysFormId, ''' ',
  '  )'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- STEP 3: Insert into org_lob_forms
SET @lobIdFilterOrg = ${filterOl};

SET @sql = CONCAT(
  'INSERT INTO \`', @schemaName, '\`.\`org_lob_forms\` (org_id, sys_lob_form_id, org_lob_id, sys_form_id) ',
  'SELECT ol.org_id, slf.sys_lob_form_id, ol.org_lob_id, slf.sys_form_id ',
  'FROM \`', @schemaName, '\`.\`org_lobs\` ol ',
  'JOIN \`', @schemaName, '\`.\`sys_lob_forms\` slf ',
  '  ON slf.sys_lob_id = ol.sys_lob_id ',
  ' AND LOWER(TRIM(slf.lob_code)) = LOWER(TRIM(ol.lob_code)) ',
  ' AND slf.sys_form_id = ''', @sysFormId, ''' ',
  'WHERE (ol.is_deleted IS NULL OR ol.is_deleted <> 1) ',
  '  AND ', @lobIdFilterOrg, ' ',
  '  AND NOT EXISTS ( ',
  '    SELECT 1 FROM \`', @schemaName, '\`.\`org_lob_forms\` olf ',
  '    WHERE olf.org_lob_id = ol.org_lob_id ',
  '      AND olf.sys_lob_form_id = slf.sys_lob_form_id ',
  '  )'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;`;
  }).join("\n\n");

  const verifyBlocks = templates.map((t, idx) => {
    const formUid = escapeSQL(t.fuid);
    return `-- VERIFY SF ${idx + 1}: ${t.template_id}
SET @sql = CONCAT('SELECT f.sys_form_id INTO @vId FROM \`', @schemaName, '\`.\`sys_forms\` f WHERE f.form_uid = ''${formUid}'' LIMIT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = CONCAT('SELECT * FROM \`', @schemaName, '\`.\`sys_forms\` WHERE sys_form_id = ''', @vId, '''');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = CONCAT('SELECT * FROM \`', @schemaName, '\`.\`sys_lob_forms\` WHERE sys_form_id = ''', @vId, '''');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = CONCAT('SELECT * FROM \`', @schemaName, '\`.\`org_lob_forms\` WHERE sys_form_id = ''', @vId, '''');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;`;
  }).join("\n\n");

  return `-- ============================================================
-- ONE SCRIPT: sys_forms -> sys_lob_forms -> org_lob_forms
-- Templates: ${templates.length}
-- LOB filter: ${orgLobSet === "'ALL'" ? "ALL org LOBs" : orgLobSet === "'GROUPS'" ? "by lob_code pattern" : "by org_lob_id"}
-- ============================================================

SET @schemaName = '${schema}';

-- Fix auto_increment gap issue
SET SESSION auto_increment_increment = 1;
SET @sql = CONCAT('ALTER TABLE \`', @schemaName, '\`.\`sys_forms\` AUTO_INCREMENT = 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

START TRANSACTION;

${blocks}

-- ------------------------------------------------------------
-- VERIFY
-- ------------------------------------------------------------
${verifyBlocks}

-- COMMIT;
ROLLBACK;`;
}

function AddSFCompleteTab() {
  const { connection } = useConnection();
  const [schemaName, setSchemaName] = useState("wrk-cmn_plt_db-");
  const [classification, setClassification] = useState("STANDARD");
  const [lobMode, setLobMode] = useState("all");
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [customCodes, setCustomCodes] = useState("");
  const [orgLobIds, setOrgLobIds] = useState("");
  const [searchText, setSearchText] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedTemplates, setSelectedTemplates] = useState([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const lobFilter = buildLobFilter(lobMode, selectedGroups, customCodes, orgLobIds);

  const handleSearch = useCallback(async () => {
    if (!searchText.trim()) return;
    setSearching(true); setError(""); setHasSearched(true);
    try {
      const result = await searchTemplatesByName({
        uri: connection.uri, database: connection.database,
        collection: connection.collection, searchText: searchText.trim(), limit: 30,
      });
      setSearchResults(result.data || []);
    } catch (e) { setError(e.message); }
    finally { setSearching(false); }
  }, [connection, searchText]);

  function addTemplate(t) {
    if (selectedTemplates.find(s => s.template_id === t.template_id)) return;
    setSelectedTemplates(prev => [...prev, { ...t }]);
  }
  function removeTemplate(id) { setSelectedTemplates(prev => prev.filter(t => t.template_id !== id)); }
  function clearSelected() { setSelectedTemplates([]); }
  function updateTemplateField(id, field, value) {
    setSelectedTemplates(prev => prev.map(t => t.template_id === id ? { ...t, [field]: value } : t));
  }

  const generatedSQL = generateCompleteSQL(selectedTemplates, schemaName, classification, lobFilter);

  function handleCopy() {
    if (!generatedSQL) return;
    navigator.clipboard.writeText(generatedSQL);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  function handleDownload() {
    if (!generatedSQL) return;
    const blob = new Blob([generatedSQL], { type: "text/sql" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "add_sf_complete.sql"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-600" /> Configuration
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Schema Name</label>
            <input type="text" value={schemaName} onChange={e => setSchemaName(e.target.value)}
              placeholder="wrk-cmn_plt_db-1106014"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">formClassification</label>
            <select value={classification} onChange={e => setClassification(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none">
              {CLASSIFICATION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
        </div>
        <LobSelector lobMode={lobMode} setLobMode={setLobMode}
          selectedGroups={selectedGroups} setSelectedGroups={setSelectedGroups}
          customCodes={customCodes} setCustomCodes={setCustomCodes}
          orgLobIds={orgLobIds} setOrgLobIds={setOrgLobIds} />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3">Search Templates</h3>
        <div className="flex gap-2 mb-4">
          <input type="text" value={searchText}
            onChange={e => setSearchText(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleSearch()}
            placeholder="Search by name or template_id..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none" />
          <button onClick={handleSearch} disabled={searching || !searchText.trim()}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5" /> {searching ? "..." : "Search"}
          </button>
        </div>
        <ErrorBanner message={error} />
        {hasSearched && searchResults.length === 0 && !error && (
          <div className="p-4 text-center text-sm text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
            No templates found for <span className="font-semibold text-gray-700">"{searchText}"</span>.
          </div>
        )}
        {searchResults.length > 0 && (
          <div className="border border-gray-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-gray-50 z-10">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600 w-8"></th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">ID</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">Name</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">Purpose</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">Cat</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">fUID</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">oldFormId</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {searchResults.map(t => {
                  const isSelected = selectedTemplates.some(s => s.template_id === t.template_id);
                  return (
                    <tr key={t.template_id} className={`hover:bg-emerald-50/50 ${isSelected ? "bg-emerald-50" : ""}`}>
                      <td className="px-3 py-2">
                        <button onClick={() => addTemplate(t)} disabled={isSelected}
                          className={`p-1 rounded transition-colors ${isSelected ? "text-emerald-600" : "text-gray-400 hover:text-emerald-600 hover:bg-emerald-50"}`}>
                          {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                      <td className="px-3 py-2 font-mono text-gray-800">{t.template_id}</td>
                      <td className="px-3 py-2 text-gray-700 max-w-[200px] truncate" title={t.name}>{t.name}</td>
                      <td className="px-3 py-2 font-mono text-gray-500">{t.purpose}</td>
                      <td className="px-3 py-2 text-gray-500">{t.category}</td>
                      <td className="px-3 py-2 font-mono text-gray-500">{t.fuid}</td>
                      <td className="px-3 py-2 font-mono text-gray-500">{t.oldFormId}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedTemplates.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Selected ({selectedTemplates.length})</h3>
            <button onClick={clearSelected} className="text-xs text-red-600 hover:text-red-800 flex items-center gap-1">
              <Trash2 className="w-3 h-3" /> Clear All
            </button>
          </div>
          <div className="border border-gray-200 rounded-lg overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600 w-8"></th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">template_id</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">formName</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">formPurpose</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">formVersion</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">formCategory</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">classification</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">formUid</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">oldFormId</th>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600">parentTemplateId</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {selectedTemplates.map(t => (
                  <tr key={t.template_id} className="hover:bg-gray-50/50">
                    <td className="px-3 py-2">
                      <button onClick={() => removeTemplate(t.template_id)} className="p-0.5 text-gray-300 hover:text-red-600">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </td>
                    <td className="px-3 py-2 font-mono text-gray-800 font-semibold">{t.template_id}</td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.name} onChange={e => updateTemplateField(t.template_id, "name", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[120px]" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.purpose} onChange={e => updateTemplateField(t.template_id, "purpose", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[120px]" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.version || "1.0"} onChange={e => updateTemplateField(t.template_id, "version", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[50px]" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={String(t.category ?? "")} onChange={e => updateTemplateField(t.template_id, "category", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[40px]" />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1 items-center">
                        <select value={t.classification || classification} onChange={e => updateTemplateField(t.template_id, "classification", e.target.value)}
                          className="px-2 py-1 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white">
                          {CLASSIFICATION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                        {(t.classification || classification) === "NULL" && (
                          <select value={t.subCategory ?? 0} onChange={e => updateTemplateField(t.template_id, "subCategory", e.target.value)}
                            className="px-2 py-1 border border-orange-300 rounded text-xs focus:ring-1 focus:ring-orange-400 outline-none bg-orange-50 text-orange-800">
                            {Array.from({length: 15}, (_, i) => <option key={i} value={i}>{i}</option>)}
                          </select>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.fuid || ""} onChange={e => updateTemplateField(t.template_id, "fuid", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[60px]" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.oldFormId || ""} onChange={e => updateTemplateField(t.template_id, "oldFormId", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[60px]" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="text" value={t.parentTemplateId || ""} onChange={e => updateTemplateField(t.template_id, "parentTemplateId", e.target.value)}
                        className="w-full px-2 py-1 border border-gray-200 rounded font-mono text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none min-w-[60px]" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {generatedSQL && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated SQL &mdash; Complete Pipeline</h3>
            <div className="flex gap-2">
              <button onClick={handleCopy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy SQL"}
              </button>
              <button onClick={handleDownload}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors">
                <Download className="w-3 h-3" /> Download .sql
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[600px] whitespace-pre-wrap font-mono">
              {generatedSQL}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Tab 5: Preview Templates (KND proxy)
   ═══════════════════════════════════════════ */
const ENV_PRESETS = [
  { label: "cd.working", value: "https://cd.working.kantimehealth.net" },
  { label: "stg", value: "https://stg.kantimehealth.net" },
  { label: "prod", value: "https://kantimehealth.net" },
];

function PreviewTemplatesTab() {
  const [baseUrl, setBaseUrl] = useState("https://cd.working.kantimehealth.net");
  const [customBase, setCustomBase] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [cookies, setCookies] = useState("");
  const [templateIdsRaw, setTemplateIdsRaw] = useState("");
  const [previews, setPreviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [error, setError] = useState("");

  const effectiveBase = useCustom ? customBase.trim() : baseUrl;
  const templateIds = templateIdsRaw.split(/[\s,]+/).filter(Boolean);

  async function handlePreview() {
    if (!templateIds.length || !effectiveBase) return;
    setLoading(true); setError(""); setPreviews([]); setActiveIdx(0);
    try {
      const results = await Promise.all(
        templateIds.map(tid => previewKndTemplate({ baseUrl: effectiveBase, templateId: tid, cookies: cookies.trim() }))
      );
      setPreviews(results.map((r, i) => ({ templateId: templateIds[i], ...r })));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const current = previews[activeIdx];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
          <Eye className="w-4 h-4 text-violet-600" /> Configuration
        </h3>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Environment / Base URL</label>
          <div className="flex gap-2 flex-wrap mb-2">
            {ENV_PRESETS.map(p => (
              <button key={p.value} onClick={() => { setBaseUrl(p.value); setUseCustom(false); }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  !useCustom && baseUrl === p.value
                    ? "bg-violet-50 border-violet-300 text-violet-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}>
                {p.label}
              </button>
            ))}
            <button onClick={() => setUseCustom(true)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                useCustom
                  ? "bg-violet-50 border-violet-300 text-violet-700"
                  : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}>
              Custom
            </button>
          </div>
          {useCustom ? (
            <input type="text" value={customBase} onChange={e => setCustomBase(e.target.value)}
              placeholder="https://your.env.kantimehealth.net"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none" />
          ) : (
            <div className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg font-mono text-xs text-gray-600">
              {effectiveBase}/phx/doc/ui/knd/preview/<span className="text-violet-600">{"{template_id}"}</span>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Cookies <span className="font-normal text-gray-400">(paste from browser DevTools → Application → Cookies, or Network tab → Request Headers)</span>
          </label>
          <textarea value={cookies} onChange={e => setCookies(e.target.value)}
            placeholder="JSESSIONID=abc123; other_cookie=value; ..."
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none resize-y" />
          <p className="text-[10px] text-gray-400 mt-0.5">
            Open the target site, log in, then open DevTools (F12) → Network → click any request → copy the full <code>Cookie:</code> header value.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Template ID(s) <span className="font-normal text-gray-400">({templateIds.length} {templateIds.length === 1 ? "ID" : "IDs"})</span>
          </label>
          <textarea value={templateIdsRaw} onChange={e => setTemplateIdsRaw(e.target.value)}
            placeholder="100000330, 100000331&#10;100000332"
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none resize-y" />
        </div>

        <button onClick={handlePreview}
          disabled={loading || !templateIds.length || !effectiveBase}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg text-sm font-semibold hover:bg-violet-700 disabled:opacity-50 transition-colors">
          <Eye className="w-4 h-4" />
          {loading ? "Loading previews..." : `Preview ${templateIds.length > 1 ? `${templateIds.length} Templates` : "Template"}`}
        </button>

        <ErrorBanner message={error} />
      </div>

      {previews.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-gray-800">
                Preview — <span className="font-mono text-violet-700">{current?.templateId}</span>
              </span>
              {current && (
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${current.ok ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                  {current.status}
                </span>
              )}
              {current?.url && (
                <a href={current.url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-1 text-[10px] text-blue-600 hover:underline">
                  <ExternalLink className="w-3 h-3" /> Open
                </a>
              )}
            </div>
            {previews.length > 1 && (
              <div className="flex items-center gap-2">
                <button onClick={() => setActiveIdx(i => Math.max(0, i - 1))} disabled={activeIdx === 0}
                  className="p-1 rounded border border-gray-200 text-gray-500 hover:bg-gray-100 disabled:opacity-30">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs text-gray-500">{activeIdx + 1} / {previews.length}</span>
                <button onClick={() => setActiveIdx(i => Math.min(previews.length - 1, i + 1))} disabled={activeIdx === previews.length - 1}
                  className="p-1 rounded border border-gray-200 text-gray-500 hover:bg-gray-100 disabled:opacity-30">
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="flex gap-1 ml-1">
                  {previews.map((p, i) => (
                    <button key={p.templateId} onClick={() => setActiveIdx(i)}
                      className={`px-2 py-0.5 text-[10px] font-mono rounded border transition-colors ${
                        i === activeIdx
                          ? "bg-violet-600 text-white border-violet-600"
                          : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                      }`}>
                      {p.templateId}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {current && (
            current.ok && current.html ? (
              <iframe
                srcDoc={current.html}
                title={`preview-${current.templateId}`}
                className="w-full border-0"
                style={{ height: "700px" }}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              />
            ) : (
              <div className="p-6 space-y-2">
                <div className="text-sm font-semibold text-red-600">
                  {current.ok === false ? `HTTP ${current.status} — request failed` : "No content returned"}
                </div>
                {current.html && (
                  <pre className="p-4 bg-gray-900 text-red-300 text-xs overflow-auto max-h-64 whitespace-pre-wrap font-mono rounded-lg">
                    {current.html.slice(0, 2000)}
                  </pre>
                )}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Tab: Config Add
   ═══════════════════════════════════════════ */
function ConfigAddTab() {
  const [agencyId, setAgencyId] = useState("1106011");
  const [cfgKey, setCfgKey] = useState("homehealth_recert_order_not_required");
  const [cfgDesc, setCfgDesc] = useState("HH - RECERT Order Not Required");
  const [cfgBaseScope, setCfgBaseScope] = useState("org");
  const [cfgType, setCfgType] = useState("bool");
  const [cfgDefault, setCfgDefault] = useState("0");
  const [groupId, setGroupId] = useState("6");
  const [cfgValue, setCfgValue] = useState("0");
  const [copied, setCopied] = useState(false);

  const hasValid = agencyId.trim() && cfgKey.trim() && cfgDesc.trim() && cfgBaseScope.trim() && cfgType.trim();

  const sql = hasValid
    ? `-- 1. Define your common variables
SET @agency_id := '${escapeSQL(agencyId.trim())}';
SET @schema_name := CONCAT('wrk-cdp_config_db-', @agency_id);

-- 2. Start the transaction
START TRANSACTION;

-- 3. Insert into domain_config
SET @sql1 := CONCAT('INSERT INTO \`', @schema_name, '\`.\`domain_config\` ',
                    '(\`cfg_key\`, \`cfg_desc\`, \`cfg_base_scope\`, \`cfg_type\`, \`cfg_default\`, \`group_id\`) ',
                    'VALUES (\\'${escapeSQL(cfgKey.trim())}\\', \\'${escapeSQL(cfgDesc.trim())}\\', \\'${escapeSQL(cfgBaseScope.trim())}\\', \\'${escapeSQL(cfgType.trim())}\\', \\'${escapeSQL(cfgDefault.trim())}\\', \\'${escapeSQL(groupId.trim())}\\')');
PREPARE stmt1 FROM @sql1;
EXECUTE stmt1;
DEALLOCATE PREPARE stmt1;

-- 4. Capture the auto-generated ID
SET @domain_config_id := LAST_INSERT_ID();

-- 5. Insert into config_org_base
SET @sql2 := CONCAT('INSERT INTO \`', @schema_name, '\`.\`config_org_base\` ',
                    '(\`cfg_org_id\`, \`cfg_scope\`, \`cfg_scope_id\`, \`domain_config_id\`, \`cfg_value\`) ',
                    'VALUES (?, \\'${escapeSQL(cfgBaseScope.trim())}\\', ?, ?, \\'${escapeSQL(cfgValue.trim())}\\')');
PREPARE stmt2 FROM @sql2;
EXECUTE stmt2 USING @agency_id, @agency_id, @domain_config_id;
DEALLOCATE PREPARE stmt2;

-- 6. Commit the transaction
COMMIT;`
    : "";

  function handleCopy() {
    if (!sql) return;
    navigator.clipboard.writeText(sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-500" /> Config Add (domain_config + config_org_base)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">agency_id</label>
            <input type="text" value={agencyId} onChange={e => setAgencyId(e.target.value)} placeholder="e.g. 1106011"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cfg_key</label>
            <input type="text" value={cfgKey} onChange={e => setCfgKey(e.target.value)} placeholder="e.g. homehealth_recert_order_not_required"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-600 mb-1">cfg_desc</label>
            <input type="text" value={cfgDesc} onChange={e => setCfgDesc(e.target.value)} placeholder="e.g. HH - RECERT Order Not Required"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cfg_base_scope</label>
            <input type="text" value={cfgBaseScope} onChange={e => setCfgBaseScope(e.target.value)} placeholder="e.g. org"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cfg_type</label>
            <input type="text" value={cfgType} onChange={e => setCfgType(e.target.value)} placeholder="e.g. bool"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cfg_default</label>
            <input type="text" value={cfgDefault} onChange={e => setCfgDefault(e.target.value)} placeholder="e.g. 0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">cfg_value</label>
            <input type="text" value={cfgValue} onChange={e => setCfgValue(e.target.value)} placeholder="e.g. 0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">group_id</label>
            <input type="text" value={groupId} onChange={e => setGroupId(e.target.value)} placeholder="e.g. 6"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
          </div>
        </div>
      </div>

      {sql && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Generated SQL</h3>
            <button onClick={handleCopy}
              className="flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors">
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <pre className="p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap font-mono">{sql}</pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Tab 3c: Hard Delete Sys Form (by sys_form_id)
   ═══════════════════════════════════════════ */
function DeleteSysFormHardTab() {
  const [schemaName, setSchemaName] = useState('wrk-cmn_plt_db-');
  const [sysFormIds, setSysFormIds] = useState('');
  const [copied, setCopied] = useState(false);

  const ids = sysFormIds.split(',').map(s => s.trim()).filter(Boolean);
  const idCount = ids.length;

  let generatedSQL = '';
  if (idCount > 0) {
    const schema = escapeSQL(schemaName);
    const whereClause = ids.map(id => `''${escapeSQL(id)}''`).join(', ');
    const BT = String.fromCharCode(96);

    generatedSQL = `SET SQL_SAFE_UPDATES = 0;

SET @schemaName = '${schema}';

START TRANSACTION;

${buildDeleteBlock('sys_forms', 'sys_form_id', whereClause, true)}/* ---------- VERIFY ---------- */
SET @sql = CONCAT(
  'SELECT count(*) AS remaining FROM ${BT}', @schemaName, '${BT}.${BT}sys_forms${BT} ',
  'WHERE ${BT}sys_form_id${BT} IN (${whereClause})'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- Choose one ---------- */
ROLLBACK;
-- COMMIT;

SET SQL_SAFE_UPDATES = 1;`;
  }

  function handleCopy() {
    if (!generatedSQL) return;
    navigator.clipboard.writeText(generatedSQL);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  function handleDownload() {
    if (!generatedSQL) return;
    const blob = new Blob([generatedSQL], { type: 'text/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'hard_delete_sys_form_by_id.sql'; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className='space-y-6'>
      <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
        <h3 className='text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2'>
          <Trash2 className='w-4 h-4 text-red-600' /> Configuration
        </h3>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mb-4'>
          <div>
            <label className='block text-xs font-semibold text-gray-600 mb-1'>Schema Name</label>
            <input type='text' value={schemaName} onChange={e => setSchemaName(e.target.value)}
              placeholder='wrk-cmn_plt_db-1106014'
              className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none' />
          </div>
        </div>
        <div>
          <label className='block text-xs font-semibold text-gray-600 mb-1'>
            sys_form_id(s) <span className='font-normal text-gray-400'>({idCount} {idCount === 1 ? 'ID' : 'IDs'})</span>
          </label>
          <textarea
            value={sysFormIds}
            onChange={e => setSysFormIds(e.target.value)}
            placeholder='Enter sys_form_ids separated by commas or newlines:&#10;1011, 1025, 1036&#10;1047, 1060'
            rows={4}
            className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none resize-y'
          />
        </div>
      </div>

      {generatedSQL && (
        <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
          <div className='flex items-center justify-between mb-3'>
            <h3 className='text-sm font-semibold text-gray-800'>
              Generated SQL — Hard Delete sys_forms (by sys_form_id)
            </h3>
            <div className='flex gap-2'>
              <button onClick={handleCopy}
                className='flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors'>
                {copied ? <Check className='w-3 h-3' /> : <Copy className='w-3 h-3' />}
                {copied ? 'Copied!' : 'Copy SQL'}
              </button>
              <button onClick={handleDownload}
                className='flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors'>
                <Download className='w-3 h-3' /> Download .sql
              </button>
            </div>
          </div>
          <div className='rounded-lg overflow-hidden border border-gray-200'>
            <pre className='p-4 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[600px] whitespace-pre-wrap font-mono'>
              {generatedSQL}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   Main: SqlQueryGenerator with sub-tabs
   ═══════════════════════════════════════════ */
export default function SqlQueryGenerator({ subTab }) {
  const [activeSubTab, setActiveSubTab] = useState("sys-forms");
  const currentTab = subTab || activeSubTab;
  const showSubTabs = !subTab;

  return (
    <div className='flex flex-row gap-6'>
      {/* Sub-tab bar */}
      {showSubTabs && <div className='flex flex-col w-56 border-r border-gray-200 pr-2 gap-1'>
        {SUB_TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id)}
            className={`text-left px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
              currentTab === tab.id
                ? 'bg-emerald-50 text-emerald-700 border-l-4 border-emerald-600'
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>}

      <div className='flex-1 min-w-0'>
      {currentTab === 'sys-forms' && <AddSysFormsTab />}
      {currentTab === 'sys-forms-with-id' && <AddSysFormsWithIdTab />}
      {currentTab === "lob-forms" && <LobFormsTab />}
      {currentTab === 'add-sys-lob-forms' && <AddLobFormsTab mode='sys' />}
      {currentTab === 'add-org-lob-forms' && <AddLobFormsTab mode='org' />}
      {currentTab === "rename-sys-forms" && <RenameSysFormsTab />}
      {currentTab === "delete-forms" && <DeleteSysFormsTab />}
      {currentTab === "delete-sys-form" && <DeleteSysFormTab />}
      {currentTab === "delete-org-forms" && <DeleteOrgFormsTab />}
      {currentTab === "add-sf-complete" && <AddSFCompleteTab />}
      {currentTab === "config-add" && <ConfigAddTab />}
      {currentTab === "preview-templates" && <PreviewTemplatesTab />}
      {currentTab === "delete-sys-forms-hard" && <DeleteSysFormsHardTab />}
      {currentTab === "delete-org-forms-hard" && <DeleteOrgSysFormsHardTab />}
      {currentTab === 'delete-sys-form-hard' && <DeleteSysFormHardTab />}
      </div>
    </div>
  );
}
