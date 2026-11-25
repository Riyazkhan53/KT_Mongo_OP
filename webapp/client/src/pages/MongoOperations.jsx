import React, { useState } from "react";
import { useConnection } from "../App";
import {
  mongoUpdateFields,
  mongoInsert,
  mongoDelete,
  mongoRawQuery,
  mongoFindPreview,
} from "../api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";
import {
  PenLine,
  Plus,
  Trash2,
  Terminal,
  Eye,
  CheckCircle,
  AlertTriangle,
  Play,
  Search,
  BookOpen,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

const TABS = [
  { id: "update", label: "Update Fields", icon: PenLine },
  { id: "insert", label: "Insert Document", icon: Plus },
  { id: "delete", label: "Delete", icon: Trash2 },
  { id: "raw", label: "Raw Query", icon: Terminal },
];

// ─── Shared result banner ────────────────────────────────────────────────────
function ResultBanner({ result }) {
  if (!result) return null;
  if (result.success) {
    const parts = [];
    if (result.matchedCount !== undefined) parts.push(`Matched: ${result.matchedCount}`);
    if (result.modifiedCount !== undefined) parts.push(`Modified: ${result.modifiedCount}`);
    if (result.upsertedCount) parts.push(`Upserted: ${result.upsertedCount}`);
    if (result.insertedCount !== undefined) parts.push(`Inserted: ${result.insertedCount}`);
    if (result.deletedCount !== undefined) parts.push(`Deleted: ${result.deletedCount}`);
    if (result.insertedId) parts.push(`ID: ${result.insertedId}`);
    if (result.insertedIds) parts.push(`IDs: ${result.insertedIds.join(", ")}`);
    if (result.upsertedId) parts.push(`Upserted ID: ${result.upsertedId}`);
    return (
      <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800">
        <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Operation successful</p>
          {parts.length > 0 && <p className="text-sm mt-1">{parts.join(" · ")}</p>}
        </div>
      </div>
    );
  }
  return null;
}

// ─── Update Fields Tab ───────────────────────────────────────────────────────
function UpdateFieldsTab() {
  const { connection } = useConnection();
  const [filter, setFilter] = useState('{ "template_id": "" }');
  const [updateFields, setUpdateFields] = useState('{\n  \n}');
  const [upsert, setUpsert] = useState(false);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [error, setError] = useState("");

  async function handlePreview() {
    setPreviewLoading(true);
    setError("");
    setPreview(null);
    try {
      const data = await mongoFindPreview({ ...connection, filter, limit: 5 });
      setPreview(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleUpdate() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await mongoUpdateFields({
        ...connection,
        filter,
        updateFields,
        upsert,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500">
        Update specific fields on documents matching a filter using <code className="bg-gray-100 px-1 rounded text-xs">$set</code>.
      </p>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Filter (find documents to update)</label>
          <textarea
            value={filter}
            onChange={e => setFilter(e.target.value)}
            rows={3}
            placeholder='{ "template_id": "100000664" }'
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Fields to Update ($set)</label>
          <textarea
            value={updateFields}
            onChange={e => setUpdateFields(e.target.value)}
            rows={6}
            placeholder='{ "name": "New Name", "purpose": "Updated purpose" }'
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={upsert}
            onChange={e => setUpsert(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="text-sm text-gray-700">Upsert (insert if no match found)</span>
        </label>

        <div className="flex gap-3 pt-2">
          <button
            onClick={handlePreview}
            disabled={previewLoading}
            className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 disabled:opacity-50 transition-colors"
          >
            <Eye className="w-4 h-4" /> Preview Matches
          </button>
          <button
            onClick={handleUpdate}
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <PenLine className="w-4 h-4" /> Update
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />
      {previewLoading && <LoadingSpinner text="Finding matching documents..." />}
      {loading && <LoadingSpinner text="Updating..." />}
      <ResultBanner result={result} />

      {preview && (
        <PreviewPanel data={preview} />
      )}
    </div>
  );
}

// ─── Insert Document Tab ─────────────────────────────────────────────────────
function InsertDocumentTab() {
  const { connection } = useConnection();
  const [documents, setDocuments] = useState('{\n  \n}');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleInsert() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await mongoInsert({ ...connection, documents });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500">
        Insert one or more documents. Use a JSON object for a single document, or an array for multiple.
      </p>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Document(s) JSON</label>
          <textarea
            value={documents}
            onChange={e => setDocuments(e.target.value)}
            rows={12}
            placeholder={'{\n  "template_id": "100000999",\n  "name": "New Template",\n  "category": 0\n}\n\nor an array:\n[\n  { "template_id": "100000999" },\n  { "template_id": "100001000" }\n]'}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>

        <button
          onClick={handleInsert}
          disabled={loading || !documents.trim()}
          className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
        >
          <Plus className="w-4 h-4" /> Insert
        </button>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text="Inserting..." />}
      <ResultBanner result={result} />
    </div>
  );
}

// ─── Delete Tab ──────────────────────────────────────────────────────────────
function DeleteTab() {
  const { connection } = useConnection();
  const [filter, setFilter] = useState('{ "template_id": "" }');
  const [deleteOne, setDeleteOne] = useState(true);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  async function handlePreview() {
    setPreviewLoading(true);
    setError("");
    setPreview(null);
    setConfirmed(false);
    try {
      const data = await mongoFindPreview({ ...connection, filter, limit: 10 });
      setPreview(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleDelete() {
    if (!confirmed) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await mongoDelete({ ...connection, filter, deleteOne });
      setResult(data);
      setConfirmed(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
        <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <p className="text-sm">
          <strong>Caution:</strong> Delete operations are irreversible. Always preview matching documents before deleting.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Filter (find documents to delete)</label>
          <textarea
            value={filter}
            onChange={e => { setFilter(e.target.value); setConfirmed(false); }}
            rows={3}
            placeholder='{ "template_id": "100000664" }'
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none"
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={deleteOne}
            onChange={e => setDeleteOne(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
          />
          <span className="text-sm text-gray-700">Delete only first match (deleteOne)</span>
        </label>

        <div className="flex gap-3 pt-2">
          <button
            onClick={handlePreview}
            disabled={previewLoading}
            className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 disabled:opacity-50 transition-colors"
          >
            <Eye className="w-4 h-4" /> Preview Matches
          </button>

          {preview && preview.total > 0 && (
            <label className="flex items-center gap-2 cursor-pointer bg-red-50 px-4 py-2.5 rounded-lg border border-red-200">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={e => setConfirmed(e.target.checked)}
                className="w-4 h-4 rounded border-red-300 text-red-600 focus:ring-red-500"
              />
              <span className="text-sm text-red-700 font-medium">
                I confirm deletion of {deleteOne ? "1" : preview.total} document{deleteOne || preview.total === 1 ? "" : "s"}
              </span>
            </label>
          )}

          <button
            onClick={handleDelete}
            disabled={loading || !confirmed}
            className="flex items-center gap-2 px-6 py-2.5 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" /> Delete
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />
      {previewLoading && <LoadingSpinner text="Finding matching documents..." />}
      {loading && <LoadingSpinner text="Deleting..." />}
      <ResultBanner result={result} />

      {preview && <PreviewPanel data={preview} />}
    </div>
  );
}

// ─── Query Presets ───────────────────────────────────────────────────────────
const QUERY_PRESETS = [
  {
    group: "Find Queries",
    items: [
      {
        label: "Find by template_id",
        op: "find",
        filter: `{ "template_id": "100000664" }`,
        update: "",
        options: "",
      },
      {
        label: "Find by component (elemMatch)",
        op: "find",
        filter: `{ "co": { "$elemMatch": { "cid": "GG0130", "ver": "1.0" } } }`,
        update: "",
        options: "",
      },
      {
        label: "Find by ruleSets.submit",
        op: "find",
        filter: `{ "ruleSets.submit": "com#M1060#rule1" }`,
        update: "",
        options: "",
      },
      {
        label: "Find with edeps match",
        op: "find",
        filter: `{ "edeps": { "$elemMatch": { "res": "serviceDetails" } } }`,
        update: "",
        options: "",
      },
      {
        label: "Find component with init exists",
        op: "find",
        filter: `{\n  "co": {\n    "$elemMatch": {\n      "lib": "clhhmed",\n      "cid": "M0080",\n      "init": { "$exists": true }\n    }\n  }\n}`,
        update: "",
        options: "",
      },
    ],
  },
  {
    group: "Update — $set",
    items: [
      {
        label: "Set fields by template_id list",
        op: "updateMany",
        filter: `{ "template_id": { "$in": ["100000006", "100000026", "100000052"] } }`,
        update: `{ "$set": { "multiplicity": 1, "scope": 0 } }`,
        options: "",
      },
      {
        label: "Set _meta object by _id",
        op: "updateOne",
        filter: `{ "_id": "ObjectId_HERE" }`,
        update: `{\n  "$set": {\n    "_meta": {\n      "vn_qa_pending": {\n        "doc_name": "#co.clcmn_DocHeader_2_1.docName",\n        "doc_date": "#co.clcmn_DocHeader_2_1.visitDate"\n      }\n    }\n  }\n}`,
        options: "",
      },
      {
        label: "Set co.$.init by elemMatch",
        op: "updateOne",
        filter: `{ "_id": "ObjectId_HERE", "co.cid": "M0080" }`,
        update: `{ "$set": { "co.$.init": { "m0080": "2" } } }`,
        options: "",
      },
      {
        label: "Set nested field with arrayFilters",
        op: "updateMany",
        filter: `{\n  "co": {\n    "$elemMatch": {\n      "lib": "clcmn",\n      "cid": "Timesheet",\n      "ver": "5.0"\n    }\n  }\n}`,
        update: `{ "$set": { "co.$[x]._meta.form_type": "FormType" } }`,
        options: `{ "arrayFilters": [{ "x.cid": "Timesheet", "x.ver": "5.0" }] }`,
      },
      {
        label: "Set co version with arrayFilters",
        op: "updateMany",
        filter: `{\n  "co": {\n    "$elemMatch": {\n      "lib": "clhhmed",\n      "cid": { "$in": ["M1800", "M1810", "M1820"] },\n      "ver": "2.0"\n    }\n  }\n}`,
        update: `{ "$set": { "co.$[elem].ver": "1.0" } }`,
        options: `{\n  "arrayFilters": [\n    {\n      "elem.lib": "clhhmed",\n      "elem.cid": { "$in": ["M1800", "M1810", "M1820"] },\n      "elem.ver": "2.0"\n    }\n  ]\n}`,
      },
      {
        label: "Set chart_map with arrayFilters",
        op: "updateMany",
        filter: `{\n  "co": {\n    "$elemMatch": {\n      "lib": "clskldcmn",\n      "cid": "Prognosis",\n      "ver": "1.0"\n    }\n  }\n}`,
        update: `{ "$set": { "co.$[elem].chart_map.Prognosis": "prognosis" } }`,
        options: `{ "arrayFilters": [{ "elem.lib": "clskldcmn", "elem.cid": "Prognosis", "elem.ver": "1.0" }] }`,
      },
      {
        label: "Set init.hideAutoFill with arrayFilters",
        op: "updateOne",
        filter: `{ "template_id": "100000296", "co": { "$elemMatch": { "cid": "OrderDescription", "ver": "1.0" } } }`,
        update: `{ "$set": { "co.$[x].init.hideAutoFill": true } }`,
        options: `{ "arrayFilters": [{ "x.cid": "OrderDescription", "x.ver": "1.0" }] }`,
      },
      {
        label: "Set co.$.edeps to replace array",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clcmn", "cid": "Timesheet", "ver": "5.0" } }\n}`,
        update: `{ "$set": { "co.$[x].edeps": ["branchSettings"] } }`,
        options: `{ "arrayFilters": [{ "x.cid": { "$exists": true, "$eq": "Timesheet" } }] }`,
      },
      {
        label: "Set layout page name with arrayFilters",
        op: "updateOne",
        filter: `{\n  "$and": [\n    { "template_id": "100000583" },\n    { "layout": { "$exists": true } },\n    { "layout.pages": { "$exists": true } }\n  ]\n}`,
        update: `{ "$set": { "layout.pages.$[x].n": "Transfer Order" } }`,
        options: `{ "arrayFilters": [{ "x.pid": { "$exists": true, "$eq": "12" } }] }`,
      },
    ],
  },
  {
    group: "Update — $addToSet / $push",
    items: [
      {
        label: "$addToSet co.$.cdeps (single)",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clskldcmn", "cid": "OrderDescription", "ver": "1.0" } }\n}`,
        update: `{\n  "$addToSet": {\n    "co.$.cdeps": {\n      "$each": [\n        { "cid": "VisitPlan", "lib": "clskldcmn", "ver": "2.0" },\n        { "cid": "DocHeader", "lib": "clcmn", "ver": "2.1" }\n      ]\n    }\n  }\n}`,
        options: "",
      },
      {
        label: "$addToSet co edeps with arrayFilters",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clcmn", "cid": "Timesheet", "ver": "5.0" } }\n}`,
        update: `{ "$addToSet": { "co.$[x].edeps": "branchSettings" } }`,
        options: `{ "arrayFilters": [{ "x.cid": "Timesheet", "x.ver": "5.0" }] }`,
      },
      {
        label: "$addToSet edeps with $each",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clskldcmn", "cid": "ReasonforDischarge", "ver": "1.0" } }\n}`,
        update: `{ "$addToSet": { "co.$[x].edeps": { "$each": ["dischBillingCodes", "dischReasons"] } } }`,
        options: `{ "arrayFilters": [{ "x.cid": "ReasonforDischarge", "x.ver": "1.0" }] }`,
      },
      {
        label: "$addToSet linkedTemplates",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clskldcmn", "cid": "HomeboundReasons", "ver": "1.0" } },\n  "template_id": { "$in": ["100000019", "100000020"] }\n}`,
        update: `{\n  "$addToSet": {\n    "linkedTemplates": {\n      "purpose": "ord.homebound",\n      "docDesc": "Homebound Order",\n      "templateId": "100000309",\n      "instancemode": 1\n    }\n  }\n}`,
        options: "",
      },
      {
        label: "$addToSet co.$.init.linkedTemplates",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "cid": "Orders", "ver": "1.0", "init.linkedTemplates.templateId": { "$ne": "100000817" } } },\n  "template_id": { "$in": ["100000019", "100000020"] }\n}`,
        update: `{\n  "$addToSet": {\n    "co.$.init.linkedTemplates": {\n      "purpose": "ord.relatedness",\n      "docDesc": "Relatedness Change Order",\n      "templateId": "100000817",\n      "instancemode": 1\n    }\n  }\n}`,
        options: "",
      },
      {
        label: "$addToSet ruleSets.submit",
        op: "updateMany",
        filter: `{\n  "isTest": { "$ne": true },\n  "co": { "$elemMatch": { "cid": "Timesheet", "ver": "5.0", "init.FormType": "eChart" } },\n  "ruleSets": { "$exists": true, "$ne": null }\n}`,
        update: `{\n  "$addToSet": {\n    "ruleSets.submit": {\n      "$each": [\n        "com#Timesheet#rule1",\n        "com#Timesheet#rule2",\n        "com#CaregiverDigitalSign#rule1"\n      ]\n    }\n  }\n}`,
        options: "",
      },
      {
        label: "$addToSet cdeps with arrayFilters",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clskldcmn", "cid": "Notes", "ver": "1.0" } }\n}`,
        update: `{\n  "$addToSet": {\n    "co.$[x].cdeps": {\n      "$each": [\n        { "cid": "CareCoordination", "lib": "clskldcmn", "ver": "8.0" },\n        { "cid": "TodayNotes", "lib": "clskldcmn", "ver": "1.0" }\n      ]\n    }\n  }\n}`,
        options: `{ "arrayFilters": [{ "x.cid": { "$exists": true, "$eq": "Notes" } }] }`,
      },
      {
        label: "$addToSet cdeps with arrayFilters (clhhmed C0300)",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clhhmed", "cid": "C0300", "ver": "1.0" } }\n}`,
        update: `{\n  "$addToSet": {\n    "co.$[x].cdeps": {\n      "$each": [\n        { "cid": "C0100", "lib": "clhhmed", "ver": "1.0" }\n      ]\n    }\n  }\n}`,
        options: `{ "arrayFilters": [{ "x.cid": "C0300", "x.lib": "clhhmed", "x.ver": "1.0" }] }`,
      },
    ],
  },
  {
    group: "Update — $pull",
    items: [
      {
        label: "$pull from ruleSets.submit",
        op: "updateMany",
        filter: `{ "ruleSets.submit": "com#M1060#rule1" }`,
        update: `{ "$pull": { "ruleSets.submit": "com#M1060#rule1" } }`,
        options: "",
      },
      {
        label: "$pull from edeps",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clcmn", "cid": "Timesheet", "ver": "5.0", "edeps": "serviceDetails" } }\n}`,
        update: `{ "$pull": { "edeps": { "res": "serviceDetails" } } }`,
        options: "",
      },
      {
        label: "$pull from co edeps with arrayFilters",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clcmn", "cid": "Timesheet", "ver": "5.0" } }\n}`,
        update: `{ "$pull": { "co.$[x].edeps": "branchSettings" } }`,
        options: `{ "arrayFilters": [{ "x.cid": "Timesheet", "x.ver": "5.0" }] }`,
      },
      {
        label: "$pull cdeps with arrayFilters (clhhmed C0300)",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clhhmed", "cid": "C0300", "ver": "1.0" } }\n}`,
        update: `{\n  "$pull": {\n    "co.$[x].cdeps": { "cid": "C0100", "lib": "clhhmed", "ver": "1.0" }\n  }\n}`,
        options: `{ "arrayFilters": [{ "x.cid": "C0300", "x.lib": "clhhmed", "x.ver": "1.0" }] }`,
      },
    ],
  },
  {
    group: "Set Rules",
    items: [
      {
        label: "Add validation rules to templates",
        op: "updateMany",
        filter: `{\n  "co": { "$elemMatch": { "lib": "clskldcmn", "cid": "PatientInformation", "ver": "1.0" } },\n  "$or": [\n    { "rules.com#PatientInformation#rule18": { "$exists": false } },\n    { "rules.com#PatientInformation#rule19": { "$exists": false } }\n  ]\n}`,
        update: `{\n  "$set": {\n    "rules.com#PatientInformation#rule18": {\n      "eval": ["EQ", "_.clskldcmn_PatientInformation_1_0.cbsa", ""],\n      "action": { "print": { "message": "CBSA Should Not be Blank", "fieldInfo": "", "printType": "error" } }\n    },\n    "rules.com#PatientInformation#rule19": {\n      "eval": ["EQ", "_.clskldcmn_PatientInformation_1_0.county", ""],\n      "action": { "print": { "message": "COUNTY Should Not be Blank", "fieldInfo": "", "printType": "error" } }\n    }\n  }\n}`,
        options: "",
      },
      {
        label: "Add A1250 rules with sub-rules",
        op: "updateMany",
        filter: `{\n  "template_id": { "$in": ["100000566", "100000549"] },\n  "co": { "$elemMatch": { "lib": "clhhmed", "cid": "A1250", "ver": "1.0" } },\n  "rules.com#A1250#rule1": { "$exists": false }\n}`,
        update: `{\n  "$set": {\n    "rules.com#A1250#rule1A": { "eval": ["NEQ", "_.clhhmed_A1250_1_0.A1250.A1250_A", "true"] },\n    "rules.com#A1250#rule1B": { "eval": ["NEQ", "_.clhhmed_A1250_1_0.A1250.A1250_B", "true"] },\n    "rules.com#A1250#rule1": {\n      "eval": ["AND", "out.com#A1250#rule1A", "out.com#A1250#rule1B"],\n      "action": { "print": { "message": "A1250 - Transportation info cannot be blank.", "fieldInfo": "", "printType": "error" } }\n    }\n  }\n}`,
        options: "",
      },
    ],
  },
];

// ─── Raw Query Tab ───────────────────────────────────────────────────────────
const RAW_OPERATIONS = [
  { value: "find", label: "find", desc: "Find documents" },
  { value: "findOne", label: "findOne", desc: "Find one document" },
  { value: "updateOne", label: "updateOne", desc: "Update one document" },
  { value: "updateMany", label: "updateMany", desc: "Update many documents" },
  { value: "insertOne", label: "insertOne", desc: "Insert one document" },
  { value: "insertMany", label: "insertMany", desc: "Insert many documents" },
  { value: "deleteOne", label: "deleteOne", desc: "Delete one document" },
  { value: "deleteMany", label: "deleteMany", desc: "Delete many documents" },
  { value: "replaceOne", label: "replaceOne", desc: "Replace one document" },
  { value: "count", label: "count", desc: "Count documents" },
  { value: "distinct", label: "distinct", desc: "Get distinct values" },
];

function RawQueryTab() {
  const { connection } = useConnection();
  const [operation, setOperation] = useState("find");
  const [filter, setFilter] = useState("{}");
  const [update, setUpdate] = useState('{ "$set": {} }');
  const [document, setDocument] = useState("{}");
  const [options, setOptions] = useState("{}");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState(null);

  const needsFilter = ["find", "findOne", "updateOne", "updateMany", "deleteOne", "deleteMany", "count", "distinct", "replaceOne"].includes(operation);
  const needsUpdate = ["updateOne", "updateMany"].includes(operation);
  const needsDocument = ["insertOne", "insertMany", "replaceOne"].includes(operation);

  function applyPreset(preset) {
    setOperation(preset.op);
    setFilter(preset.filter || "{}");
    setUpdate(preset.update || '{ "$set": {} }');
    setOptions(preset.options || "{}");
    setResult(null);
    setError("");
  }

  async function handleExecute() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await mongoRawQuery({
        ...connection,
        operation,
        filter: needsFilter ? filter : undefined,
        update: needsUpdate ? update : undefined,
        document: needsDocument ? document : undefined,
        options,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500">
        Execute any MongoDB operation directly. Pick a preset or build your own query.
      </p>

      {/* Query Presets */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <button
          onClick={() => setPresetsOpen(!presetsOpen)}
          className="w-full px-5 py-3 flex items-center justify-between text-sm font-semibold text-gray-800 hover:bg-gray-50/50 transition-colors"
        >
          <span className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600" /> Query Presets
            <span className="text-xs font-normal text-gray-400">({QUERY_PRESETS.reduce((n, g) => n + g.items.length, 0)} templates)</span>
          </span>
          {presetsOpen ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
        </button>

        {presetsOpen && (
          <div className="border-t border-gray-100 max-h-[400px] overflow-y-auto">
            {QUERY_PRESETS.map((group, gi) => (
              <div key={gi}>
                <button
                  onClick={() => setExpandedGroup(expandedGroup === gi ? null : gi)}
                  className="w-full px-5 py-2.5 flex items-center justify-between text-xs font-semibold text-gray-600 uppercase tracking-wider bg-gray-50/80 hover:bg-gray-100/80 transition-colors border-b border-gray-100"
                >
                  {group.group} ({group.items.length})
                  {expandedGroup === gi ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
                {expandedGroup === gi && (
                  <div className="divide-y divide-gray-50">
                    {group.items.map((preset, pi) => (
                      <button
                        key={pi}
                        onClick={() => applyPreset(preset)}
                        className="w-full px-5 py-2.5 text-left hover:bg-blue-50/50 transition-colors flex items-center justify-between group"
                      >
                        <span className="text-sm text-gray-700 group-hover:text-blue-700">{preset.label}</span>
                        <span className="text-xs text-gray-400 font-mono">{preset.op}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Operation</label>
          <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
            {RAW_OPERATIONS.map(op => (
              <button
                key={op.value}
                onClick={() => setOperation(op.value)}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  operation === op.value
                    ? "bg-blue-50 border-blue-300 text-blue-700"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
                title={op.desc}
              >
                {op.label}
              </button>
            ))}
          </div>
        </div>

        {needsFilter && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Filter</label>
            <textarea
              value={filter}
              onChange={e => setFilter(e.target.value)}
              rows={5}
              placeholder='{ "template_id": "100000664" }'
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
        )}

        {needsUpdate && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Update</label>
            <textarea
              value={update}
              onChange={e => setUpdate(e.target.value)}
              rows={6}
              placeholder='{ "$set": { "name": "New Name" } }'
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
        )}

        {needsDocument && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Document</label>
            <textarea
              value={document}
              onChange={e => setDocument(e.target.value)}
              rows={6}
              placeholder='{ "template_id": "100000999", "name": "New Template" }'
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Options <span className="text-gray-400 font-normal">(optional — arrayFilters, upsert, limit, etc.)</span>
          </label>
          <textarea
            value={options}
            onChange={e => setOptions(e.target.value)}
            rows={3}
            placeholder='{ "arrayFilters": [{ "x.cid": "Timesheet" }], "upsert": true }'
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>

        <button
          onClick={handleExecute}
          disabled={loading}
          className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          <Play className="w-4 h-4" /> Execute
        </button>
      </div>

      <ErrorBanner message={error} />
      {loading && <LoadingSpinner text={`Running ${operation}...`} />}

      {result && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50">
            <h3 className="font-semibold text-gray-800 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              Result — <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">{result.operation}</code>
              {result.count !== undefined && <span className="text-sm font-normal text-gray-500">({result.count} docs)</span>}
              {result.matchedCount !== undefined && <span className="text-sm font-normal text-gray-500">(matched: {result.matchedCount}, modified: {result.modifiedCount})</span>}
              {result.deletedCount !== undefined && <span className="text-sm font-normal text-gray-500">(deleted: {result.deletedCount})</span>}
              {result.insertedId && <span className="text-sm font-normal text-gray-500">(id: {result.insertedId})</span>}
              {result.insertedCount !== undefined && <span className="text-sm font-normal text-gray-500">(inserted: {result.insertedCount})</span>}
            </h3>
          </div>
          <pre className="p-5 bg-gray-900 text-emerald-300 text-xs overflow-auto max-h-[500px] whitespace-pre-wrap">
            {JSON.stringify(result.data ?? result, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

// ─── Preview Panel (shared) ──────────────────────────────────────────────────
function PreviewPanel({ data }) {
  if (!data || !data.data) return null;
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50">
        <h3 className="font-semibold text-gray-800">
          <Search className="w-4 h-4 inline mr-1.5" />
          Preview: {data.count} of {data.total} matching document{data.total !== 1 ? "s" : ""}
        </h3>
      </div>
      {data.data.length === 0 ? (
        <div className="p-5 text-center text-gray-500 text-sm">No documents match this filter.</div>
      ) : (
        <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0">
              <tr className="bg-gray-50">
                <th className="px-3 py-2.5 text-left font-semibold text-gray-600 uppercase">#</th>
                <th className="px-3 py-2.5 text-left font-semibold text-gray-600 uppercase">_id</th>
                <th className="px-3 py-2.5 text-left font-semibold text-gray-600 uppercase">template_id</th>
                <th className="px-3 py-2.5 text-left font-semibold text-gray-600 uppercase">name</th>
                <th className="px-3 py-2.5 text-left font-semibold text-gray-600 uppercase">Keys</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.data.map((doc, i) => (
                <tr key={i} className="hover:bg-gray-50/50">
                  <td className="px-3 py-2 text-gray-400">{i + 1}</td>
                  <td className="px-3 py-2 font-mono text-gray-600 max-w-[160px] truncate">{String(doc._id)}</td>
                  <td className="px-3 py-2 font-mono text-gray-900">{doc.template_id || "-"}</td>
                  <td className="px-3 py-2 text-gray-700 max-w-xs truncate">{doc.name || "-"}</td>
                  <td className="px-3 py-2 text-gray-500">{Object.keys(doc).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function MongoOperations() {
  const [activeTab, setActiveTab] = useState("update");

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <PenLine className="w-6 h-6 text-blue-600" /> Mongo Operations
        </h2>
        <p className="text-gray-500 mt-1">
          Insert, update, delete, or run raw queries against your MongoDB collection
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-gray-200 mb-6">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {activeTab === "update" && <UpdateFieldsTab />}
      {activeTab === "insert" && <InsertDocumentTab />}
      {activeTab === "delete" && <DeleteTab />}
      {activeTab === "raw" && <RawQueryTab />}
    </div>
  );
}
