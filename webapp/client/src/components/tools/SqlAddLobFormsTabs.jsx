import React, { useState } from 'react';
import { Copy, Check, Database, Download } from 'lucide-react';

function escapeSQL(val) {
  return String(val == null ? '' : val).replace(/'/g, "''");
}

const LOB_GROUPS = [
  { id: 'homehealth', label: 'HomeHealth', pattern: 'homehealth%' },
  { id: 'hospice', label: 'Hospice', pattern: 'hospice%' },
  { id: 'palliative', label: 'Palliative', pattern: 'palliative%' },
];

function buildLobFilter(lobMode, selectedGroups, customCodes, orgLobIds) {
  if (lobMode === 'all') {
    return { orgLobSet: "'ALL'", filterO: "'1=1'", filterOl: "'1=1'" };
  }
  if (lobMode === 'ids') {
    const ids = orgLobIds.split(',').map(s => s.trim()).filter(Boolean).map(id => escapeSQL(id.replace(/['"]/g, '')));
    if (!ids.length) return { orgLobSet: "'ALL'", filterO: "'1=1'", filterOl: "'1=1'" };
    return {
      orgLobSet: `'${ids.join(',')}'`,
      filterO: `CONCAT('o.org_lob_id IN (', '${ids.join(',')}', ')')`,
      filterOl: `CONCAT('ol.org_lob_id IN (', '${ids.join(',')}', ')')`,
    };
  }
  const patterns = [];
  for (const g of LOB_GROUPS) {
    if (selectedGroups.includes(g.id)) patterns.push(g.pattern);
  }
  const extras = customCodes.split(',').map(s => s.trim()).filter(Boolean).map(c => escapeSQL(c));
  patterns.push(...extras);
  if (!patterns.length) return { orgLobSet: "'ALL'", filterO: "'1=1'", filterOl: "'1=1'" };
  const filterO = `'(${patterns.map(p => `o.lob_code LIKE ''${p}''`).join(' OR ')})'`;
  const filterOl = `'(${patterns.map(p => `ol.lob_code LIKE ''${p}''`).join(' OR ')})'`;
  return { orgLobSet: `'GROUPS'`, filterO, filterOl };
}

function LobSelector({ lobMode, setLobMode, selectedGroups, setSelectedGroups, customCodes, setCustomCodes, orgLobIds, setOrgLobIds }) {
  function toggleGroup(gid) {
    setSelectedGroups(prev => prev.includes(gid) ? prev.filter(g => g !== gid) : [...prev, gid]);
  }
  const showPreview = lobMode === 'groups' && (selectedGroups.length > 0 || customCodes.trim());
  return (
    <div className='space-y-3'>
      <label className='block text-xs font-semibold text-gray-600'>LOB Selection</label>
      <div className='flex gap-2 flex-wrap'>
        {['all', 'groups', 'ids'].map(m => (
          <button key={m} onClick={() => setLobMode(m)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              lobMode === m
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}>
            {m === 'all' ? 'ALL' : m === 'groups' ? 'By LOB Group' : 'By Org LOB IDs'}
          </button>
        ))}
      </div>
      {lobMode === 'groups' && (
        <div className='space-y-2'>
          <div className='flex gap-2 flex-wrap'>
            {LOB_GROUPS.map(g => (
              <label key={g.id} className='flex items-center gap-1.5 cursor-pointer select-none'>
                <input type='checkbox' checked={selectedGroups.includes(g.id)} onChange={() => toggleGroup(g.id)}
                  className='w-3.5 h-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500' />
                <span className='text-xs font-medium text-gray-700'>{g.label}</span>
                <span className='text-[10px] text-gray-400 font-mono'>({g.pattern})</span>
              </label>
            ))}
          </div>
          <div>
            <label className='block text-[10px] font-medium text-gray-500 mb-1'>Custom lob_code patterns <span className='text-gray-400'>(comma-separated, e.g. behavioral%)</span></label>
            <input type='text' value={customCodes} onChange={e => setCustomCodes(e.target.value)}
              placeholder='behavioral%, nonskilled%'
              className='w-full px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none' />
          </div>
          {showPreview && (
            <div className='text-[10px] text-gray-400'>
              Filter: {[
                ...LOB_GROUPS.filter(g => selectedGroups.includes(g.id)).map(g => g.pattern),
                ...customCodes.split(',').map(s => s.trim()).filter(Boolean)
              ].join(' OR ')}
            </div>
          )}
        </div>
      )}
      {lobMode === 'ids' && (
        <div>
          <input type='text' value={orgLobIds} onChange={e => setOrgLobIds(e.target.value)}
            placeholder='100001, 100002, 100006'
            className='w-full px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none' />
          <p className='text-[10px] text-gray-400 mt-0.5'>Comma-separated org_lob_id values</p>
        </div>
      )}
    </div>
  );
}

function generateAddSysLobFormsSQL(schemaName, lobFilter, sysFormIds) {
  const schema = escapeSQL(schemaName);
  const ids = sysFormIds.split(',').map(s => s.trim()).filter(Boolean).map(id => `('${escapeSQL(id)}')`).join(',');
  if (!ids) return '';
  const { orgLobSet, filterO } = lobFilter;
  const BT = String.fromCharCode(96);
  return `/* ============================================================
   Add sys_lob_forms for multiple sys_form_id values
   LOB filter: ${orgLobSet === "'ALL'" ? 'ALL org LOBs' : orgLobSet === "'GROUPS'" ? 'by lob_code pattern' : 'by org_lob_id'}
   Verify before COMMIT
   ============================================================ */

USE ${BT}${schema}${BT};

SET @schemaName = '${schema}';

SET @lobIdFilterO = ${filterO};

DROP TEMPORARY TABLE IF EXISTS tmp_sys_form_ids;

CREATE TEMPORARY TABLE tmp_sys_form_ids (
  sys_form_id VARCHAR(20) PRIMARY KEY
);

INSERT INTO tmp_sys_form_ids (sys_form_id) VALUES
${ids};

START TRANSACTION;

/* ---------- PREVIEW: sys_lob_forms to be inserted ---------- */
SET @sql = CONCAT(
  'SELECT DISTINCT o.sys_lob_id, o.lob_code, f.sys_form_id ',
  'FROM ${BT}', @schemaName, '${BT}.${BT}org_lobs${BT} o ',
  'JOIN tmp_sys_form_ids f ',
  'WHERE (o.is_deleted IS NULL OR o.is_deleted <> 1) ',
  '  AND ', @lobIdFilterO, ' ',
  '  AND NOT EXISTS ( ',
  '    SELECT 1 FROM ${BT}', @schemaName, '${BT}.${BT}sys_lob_forms${BT} s ',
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
  'INSERT INTO ${BT}', @schemaName, '${BT}.${BT}sys_lob_forms${BT} (sys_lob_id, lob_code, sys_form_id) ',
  'SELECT DISTINCT o.sys_lob_id, o.lob_code, f.sys_form_id ',
  'FROM ${BT}', @schemaName, '${BT}.${BT}org_lobs${BT} o ',
  'JOIN tmp_sys_form_ids f ',
  'WHERE (o.is_deleted IS NULL OR o.is_deleted <> 1) ',
  '  AND ', @lobIdFilterO, ' ',
  '  AND NOT EXISTS ( ',
  '    SELECT 1 FROM ${BT}', @schemaName, '${BT}.${BT}sys_lob_forms${BT} s ',
  '    WHERE s.sys_lob_id = o.sys_lob_id ',
  '      AND LOWER(TRIM(s.lob_code)) = LOWER(TRIM(o.lob_code)) ',
  '      AND s.sys_form_id = f.sys_form_id ',
  '  )'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS sys_lob_forms_rows_inserted;

/* ---------- VERIFY ---------- */
SET @sql = CONCAT(
  'SELECT * FROM ${BT}', @schemaName, '${BT}.${BT}sys_lob_forms${BT} ',
  'WHERE sys_form_id IN (SELECT sys_form_id FROM tmp_sys_form_ids) ',
  'ORDER BY sys_form_id, sys_lob_id'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

/* ---------- Choose one ---------- */
ROLLBACK;
-- COMMIT;`;
}

function generateAddOrgLobFormsSQL(schemaName, lobFilter, sysFormIds) {
  const schema = escapeSQL(schemaName);
  const ids = sysFormIds.split(',').map(s => s.trim()).filter(Boolean).map(id => `('${escapeSQL(id)}')`).join(',');
  if (!ids) return '';
  const { orgLobSet, filterOl } = lobFilter;
  const BT = String.fromCharCode(96);
  return `/* ============================================================
   Add org_lob_forms for multiple sys_form_id values
   LOB filter: ${orgLobSet === "'ALL'" ? 'ALL org LOBs' : orgLobSet === "'GROUPS'" ? 'by lob_code pattern' : 'by org_lob_id'}
   Verify before COMMIT
   ============================================================ */

USE ${BT}${schema}${BT};

SET @schemaName = '${schema}';

SET @lobIdFilterOl = ${filterOl};

DROP TEMPORARY TABLE IF EXISTS tmp_sys_form_ids;

CREATE TEMPORARY TABLE tmp_sys_form_ids (
  sys_form_id VARCHAR(20) PRIMARY KEY
);

INSERT INTO tmp_sys_form_ids (sys_form_id) VALUES
${ids};

START TRANSACTION;

/* ---------- PREVIEW: org_lob_forms to be inserted ---------- */
SET @sql = CONCAT(
  'SELECT ol.org_id, slf.sys_lob_form_id, ol.org_lob_id, slf.sys_form_id ',
  'FROM ${BT}', @schemaName, '${BT}.${BT}org_lobs${BT} ol ',
  'JOIN ${BT}', @schemaName, '${BT}.${BT}sys_lob_forms${BT} slf ',
  '  ON slf.sys_lob_id = ol.sys_lob_id ',
  ' AND LOWER(TRIM(slf.lob_code)) = LOWER(TRIM(ol.lob_code)) ',
  'JOIN tmp_sys_form_ids f ON f.sys_form_id = slf.sys_form_id ',
  'WHERE (ol.is_deleted IS NULL OR ol.is_deleted <> 1) ',
  '  AND ', @lobIdFilterOl, ' ',
  '  AND NOT EXISTS ( ',
  '    SELECT 1 FROM ${BT}', @schemaName, '${BT}.${BT}org_lob_forms${BT} olf ',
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
  'INSERT INTO ${BT}', @schemaName, '${BT}.${BT}org_lob_forms${BT} ',
  '  (org_id, sys_lob_form_id, org_lob_id, sys_form_id) ',
  'SELECT ol.org_id, slf.sys_lob_form_id, ol.org_lob_id, slf.sys_form_id ',
  'FROM ${BT}', @schemaName, '${BT}.${BT}org_lobs${BT} ol ',
  'JOIN ${BT}', @schemaName, '${BT}.${BT}sys_lob_forms${BT} slf ',
  '  ON slf.sys_lob_id = ol.sys_lob_id ',
  ' AND LOWER(TRIM(slf.lob_code)) = LOWER(TRIM(ol.lob_code)) ',
  'JOIN tmp_sys_form_ids f ON f.sys_form_id = slf.sys_form_id ',
  'WHERE (ol.is_deleted IS NULL OR ol.is_deleted <> 1) ',
  '  AND ', @lobIdFilterOl, ' ',
  '  AND NOT EXISTS ( ',
  '    SELECT 1 FROM ${BT}', @schemaName, '${BT}.${BT}org_lob_forms${BT} olf ',
  '    WHERE olf.org_lob_id = ol.org_lob_id ',
  '      AND olf.sys_form_id = slf.sys_form_id ',
  '  )'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS org_lob_forms_rows_inserted;

/* ---------- VERIFY ---------- */
SET @sql = CONCAT(
  'SELECT * FROM ${BT}', @schemaName, '${BT}.${BT}org_lob_forms${BT} ',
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

export function AddLobFormsTab({ mode }) {
  const isOrg = mode === 'org';
  const [schemaName, setSchemaName] = useState('stg-cmn_plt_db-');
  const [lobMode, setLobMode] = useState('all');
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [customCodes, setCustomCodes] = useState('');
  const [orgLobIds, setOrgLobIds] = useState('');
  const [sysFormIds, setSysFormIds] = useState('');
  const [copied, setCopied] = useState(false);

  const lobFilter = buildLobFilter(lobMode, selectedGroups, customCodes, orgLobIds);
  const generatedSQL = sysFormIds.trim()
    ? (isOrg ? generateAddOrgLobFormsSQL(schemaName, lobFilter, sysFormIds) : generateAddSysLobFormsSQL(schemaName, lobFilter, sysFormIds))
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
    const a = document.createElement('a'); a.href = url; a.download = isOrg ? 'add_org_lob_forms.sql' : 'add_sys_lob_forms.sql'; a.click();
    URL.revokeObjectURL(url);
  }

  const idCount = sysFormIds.split(',').map(s => s.trim()).filter(Boolean).length;
  const title = isOrg ? 'Add org_lob_forms' : 'Add sys_lob_forms';
  const heading = isOrg ? 'Generated SQL — Add org_lob_forms' : 'Generated SQL — Add sys_lob_forms';

  return (
    <div className='space-y-6'>
      <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
        <h3 className='text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2'>
          <Database className='w-4 h-4 text-blue-600' /> {title}
        </h3>
        <div className='mb-4'>
          <label className='block text-xs font-semibold text-gray-600 mb-1'>Schema Name</label>
          <input type='text' value={schemaName} onChange={e => setSchemaName(e.target.value)}
            placeholder='stg-cmn_plt_db-6014'
            className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none' />
        </div>
        <div className='mb-4'>
          <LobSelector lobMode={lobMode} setLobMode={setLobMode}
            selectedGroups={selectedGroups} setSelectedGroups={setSelectedGroups}
            customCodes={customCodes} setCustomCodes={setCustomCodes}
            orgLobIds={orgLobIds} setOrgLobIds={setOrgLobIds} />
        </div>
        <div>
          <label className='block text-xs font-semibold text-gray-600 mb-1'>
            Sys Form IDs <span className='font-normal text-gray-400'>({idCount} {idCount === 1 ? 'ID' : 'IDs'})</span>
          </label>
          <textarea
            value={sysFormIds}
            onChange={e => setSysFormIds(e.target.value)}
            placeholder='Enter sys_form_ids separated by commas or newlines:&#10;1011, 1025, 1036, 1047&#10;1048, 1060, 1317'
            rows={4}
            className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-y'
          />
        </div>
      </div>

      {generatedSQL && (
        <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
          <div className='flex items-center justify-between mb-3'>
            <h3 className='text-sm font-semibold text-gray-800'>{heading}</h3>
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
