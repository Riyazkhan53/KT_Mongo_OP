import React, { useState } from 'react';
import { Copy, Check, Database, Download } from 'lucide-react';

function escapeSQL(val) {
  return String(val == null ? '' : val).replace(/'/g, "''");
}

function buildDeleteBlock(table, idColumn, whereClause, hard) {
  const actionLabel = hard ? 'hard delete' : 'soft-delete';
  const rowAlias = hard ? 'rows_deleted' : 'rows_soft_deleted';
  const BT = String.fromCharCode(96);
  const softCondition = hard
    ? ''
    : (' AND (' + BT + 'is_deleted' + BT + ' IS NULL OR ' + BT + 'is_deleted' + BT + ' <> 1)');
  const previewSQL = `/* ---------- PREVIEW: rows to be ${hard ? 'deleted' : 'soft-deleted'} (${table}) ---------- */
SET @sql = CONCAT(
  'SELECT * FROM ${BT}', @schemaName, '${BT}.${BT}${table}${BT} ',
  'WHERE ${BT}${idColumn}${BT} IN (${whereClause})${softCondition}'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

`;
  const actionSQL = hard
    ? `/* ---------- DELETE: ${actionLabel} ${table} ---------- */
SET @sql = CONCAT(
  'DELETE FROM ${BT}', @schemaName, '${BT}.${BT}${table}${BT} ',
  'WHERE ${BT}${idColumn}${BT} IN (${whereClause})'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS ${table}_${rowAlias};

`
    : `/* ---------- UPDATE: ${actionLabel} ${table} ---------- */
SET @sql = CONCAT(
  'UPDATE ${BT}', @schemaName, '${BT}.${BT}${table}${BT} ',
  'SET ${BT}is_deleted${BT} = 1 ',
  'WHERE ${BT}${idColumn}${BT} IN (${whereClause}) ',
  'AND (${BT}is_deleted${BT} IS NULL OR ${BT}is_deleted${BT} <> 1)'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SELECT ROW_COUNT() AS ${table}_${rowAlias};

`;
  return previewSQL + actionSQL;
}

/* ---------- Hard Delete Sys Forms (by knd_template_id) ---------- */
export function DeleteSysFormsHardTab() {
  const [schemaName, setSchemaName] = useState('wrk-cmn_plt_db-');
  const [kndTemplateIds, setKndTemplateIds] = useState('');
  const [copied, setCopied] = useState(false);

  const ids = kndTemplateIds.split(',').map(s => s.trim()).filter(Boolean);
  const idCount = ids.length;

  let generatedSQL = '';
  if (idCount > 0) {
    const schema = escapeSQL(schemaName);
    const whereClause = ids.map(id => `''${escapeSQL(id)}''`).join(', ');
    const BT = String.fromCharCode(96);

    generatedSQL = `SET SQL_SAFE_UPDATES = 0;

SET @schemaName = '${schema}';

START TRANSACTION;

${buildDeleteBlock('sys_forms', 'knd_template_id', whereClause, true)}/* ---------- VERIFY ---------- */
SET @sql = CONCAT(
  'SELECT count(*) AS remaining FROM ${BT}', @schemaName, '${BT}.${BT}sys_forms${BT} ',
  'WHERE ${BT}knd_template_id${BT} IN (${whereClause})'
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
    const a = document.createElement('a'); a.href = url; a.download = 'hard_delete_sys_forms.sql'; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className='space-y-6'>
      <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
        <h3 className='text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2'>
          <Database className='w-4 h-4 text-red-600' /> Configuration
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
            knd_template_id(s) <span className='font-normal text-gray-400'>({idCount} {idCount === 1 ? 'ID' : 'IDs'})</span>
          </label>
          <textarea
            value={kndTemplateIds}
            onChange={e => setKndTemplateIds(e.target.value)}
            placeholder='Enter knd_template_ids separated by commas or newlines:&#10;100000938, 100000939&#10;100000940'
            rows={4}
            className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none resize-y'
          />
        </div>
      </div>

      {generatedSQL && (
        <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
          <div className='flex items-center justify-between mb-3'>
            <h3 className='text-sm font-semibold text-gray-800'>
              Generated SQL — Hard Delete sys_forms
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

/* ---------- Hard Delete Org + Sys Lob Forms ---------- */
export function DeleteOrgSysFormsHardTab() {
  const [schemaName, setSchemaName] = useState('wrk-cmn_plt_db-');
  const [inputMode, setInputMode] = useState('sys_form_id');
  const [sysFormIds, setSysFormIds] = useState('');
  const [kndTemplateIds, setKndTemplateIds] = useState('');
  const [copied, setCopied] = useState(false);

  const sysIds = sysFormIds.split(',').map(s => s.trim()).filter(Boolean);
  const kndIds = kndTemplateIds.split(',').map(s => s.trim()).filter(Boolean);
  const sysIdCount = sysIds.length;
  const kndIdCount = kndIds.length;
  const hasInput = inputMode === 'sys_form_id' ? sysIdCount > 0 : kndIdCount > 0;

  let generatedSQL = '';
  if (hasInput) {
    const schema = escapeSQL(schemaName);
    const BT = String.fromCharCode(96);
    const kndWhereClause = kndIds.map(id => `''${escapeSQL(id)}''`).join(', ');
    const whereClause = inputMode === 'sys_form_id'
      ? sysIds.map(id => `''${escapeSQL(id)}''`).join(', ')
      : `SELECT sys_form_id FROM ${BT}${schema}${BT}.${BT}sys_forms${BT} WHERE knd_template_id IN (${kndWhereClause})`;
    const resolveBlock = inputMode === 'knd_template_id'
      ? `/* ---------- RESOLVE: sys_form_id(s) from knd_template_id(s) ---------- */
SET @sql = CONCAT(
  'SELECT sys_form_id FROM ${BT}', @schemaName, '${BT}.${BT}sys_forms${BT} ',
  'WHERE knd_template_id IN (${kndWhereClause})'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

`
      : '';

    generatedSQL = `SET SQL_SAFE_UPDATES = 0;

SET @schemaName = '${schema}';

START TRANSACTION;

${resolveBlock}${buildDeleteBlock('org_lob_forms', 'sys_form_id', whereClause, true)}${buildDeleteBlock('sys_lob_forms', 'sys_form_id', whereClause, true)}/* ---------- VERIFY ---------- */
SET @sql = CONCAT(
  'SELECT count(*) AS remaining_org FROM ${BT}', @schemaName, '${BT}.${BT}org_lob_forms${BT} ',
  'WHERE ${BT}sys_form_id${BT} IN (${whereClause})'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = CONCAT(
  'SELECT count(*) AS remaining_sys FROM ${BT}', @schemaName, '${BT}.${BT}sys_lob_forms${BT} ',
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
    const a = document.createElement('a'); a.href = url; a.download = 'hard_delete_org_sys_forms.sql'; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className='space-y-6'>
      <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
        <h3 className='text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2'>
          <Database className='w-4 h-4 text-red-600' /> Configuration
        </h3>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mb-4'>
          <div>
            <label className='block text-xs font-semibold text-gray-600 mb-1'>Schema Name</label>
            <input type='text' value={schemaName} onChange={e => setSchemaName(e.target.value)}
              placeholder='wrk-cmn_plt_db-1106014'
              className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none' />
          </div>
          <div>
            <label className='block text-xs font-semibold text-gray-600 mb-1'>Input Mode</label>
            <select value={inputMode} onChange={e => setInputMode(e.target.value)}
              className='w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white'>
              <option value='sys_form_id'>sys_form_id</option>
              <option value='knd_template_id'>knd_template_id</option>
            </select>
          </div>
        </div>
        {inputMode === 'sys_form_id' ? (
          <div>
            <label className='block text-xs font-semibold text-gray-600 mb-1'>
              sys_form_id(s) <span className='font-normal text-gray-400'>({sysIdCount} {sysIdCount === 1 ? 'ID' : 'IDs'})</span>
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
            <label className='block text-xs font-semibold text-gray-600 mb-1'>
              knd_template_id(s) <span className='font-normal text-gray-400'>({kndIdCount} {kndIdCount === 1 ? 'ID' : 'IDs'})</span>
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
        <div className='bg-white rounded-xl border border-gray-200 shadow-sm p-5'>
          <div className='flex items-center justify-between mb-3'>
            <h3 className='text-sm font-semibold text-gray-800'>
              Generated SQL — Hard Delete org_lob_forms + sys_lob_forms (by {inputMode === 'sys_form_id' ? 'sys_form_id' : 'knd_template_id'})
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
