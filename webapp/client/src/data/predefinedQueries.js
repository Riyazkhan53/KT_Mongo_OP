// Each query has:
//   id, name, category, description, type (updateOne/updateMany/find/aggregate/etc),
//   collection (optional override), params (user-editable fields),
//   buildOperations(params, collection) → returns array of { type, filter, update, options, document }

const PREDEFINED_QUERIES = [

  // ═══════════════════════════════════════════════════════════════════════════
  // COMPONENT OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "update-component-ver",
    name: "Update Component Version",
    category: "Component Operations",
    description: "Change version of a component (e.g., M1800 ver 2.0 → 1.0) across all templates containing it, using arrayFilters.",
    type: "updateMany",
    params: [
      { key: "lib", label: "Library", default: "clhhmed", placeholder: "clhhmed" },
      { key: "cids", label: "Component CIDs (comma-separated)", default: "M1800,M1810,M1820,M1830,M1840,M1850,M1860,M1870", placeholder: "M1800,M1810" },
      { key: "oldVer", label: "Old Version", default: "2.0", placeholder: "2.0" },
      { key: "newVer", label: "New Version", default: "1.0", placeholder: "1.0" },
    ],
    buildOperations(p) {
      const cidList = p.cids.split(",").map(s => s.trim()).filter(Boolean);
      return [{
        type: "updateMany",
        filter: { co: { $elemMatch: { lib: p.lib, cid: { $in: cidList }, ver: p.oldVer } } },
        update: { $set: { "co.$[elem].ver": p.newVer } },
        options: { arrayFilters: [{ "elem.lib": p.lib, "elem.cid": { $in: cidList }, "elem.ver": p.oldVer }] },
      }];
    },
  },

  {
    id: "add-cdeps-to-component",
    name: "Add cdeps to Component",
    category: "Component Operations",
    description: "Add component dependencies (cdeps) to a component using $addToSet + $each.",
    type: "updateMany",
    params: [
      { key: "lib", label: "Target Component Library", default: "clskldcmn", placeholder: "clskldcmn" },
      { key: "cid", label: "Target Component CID", default: "OrderDescription", placeholder: "OrderDescription" },
      { key: "ver", label: "Target Component Version", default: "1.0", placeholder: "1.0" },
      { key: "cdeps", label: "New cdeps (JSON array)", default: '[\n  { "cid": "DocHeader", "lib": "clcmn", "ver": "2.1" }\n]', placeholder: '[{"cid":"...","lib":"...","ver":"..."}]', multiline: true },
    ],
    buildOperations(p) {
      const cdeps = JSON.parse(p.cdeps);
      return [{
        type: "updateMany",
        filter: { co: { $elemMatch: { lib: p.lib, cid: p.cid, ver: p.ver } } },
        update: { $addToSet: { "co.$.cdeps": { $each: cdeps } } },
      }];
    },
  },

  {
    id: "set-component-edeps",
    name: "Set/Replace Component edeps",
    category: "Component Operations",
    description: "Replace the entire edeps array on a component using arrayFilters.",
    type: "updateMany",
    params: [
      { key: "lib", label: "Library", default: "clcmn", placeholder: "clcmn" },
      { key: "cid", label: "Component CID", default: "Timesheet", placeholder: "Timesheet" },
      { key: "ver", label: "Version", default: "5.0", placeholder: "5.0" },
      { key: "edeps", label: "New edeps (JSON array)", default: '["branchSettings"]', placeholder: '["branchSettings"]' },
    ],
    buildOperations(p) {
      const edeps = JSON.parse(p.edeps);
      return [{
        type: "updateMany",
        filter: { co: { $elemMatch: { lib: p.lib, cid: p.cid, ver: p.ver } } },
        update: { $set: { "co.$[x].edeps": edeps } },
        options: { arrayFilters: [{ "x.cid": { $exists: true, $eq: p.cid } }] },
      }];
    },
  },

  {
    id: "add-edeps-to-component",
    name: "Add edeps to Component",
    category: "Component Operations",
    description: "Add edeps entries to a component using $addToSet + arrayFilters.",
    type: "updateMany",
    params: [
      { key: "lib", label: "Library", default: "clskldcmn", placeholder: "clskldcmn" },
      { key: "cid", label: "Component CID", default: "ReasonforDischarge", placeholder: "ReasonforDischarge" },
      { key: "ver", label: "Version", default: "1.0", placeholder: "1.0" },
      { key: "edeps", label: "edeps to add (JSON array)", default: '["dischBillingCodes", "dischReasons"]', placeholder: '["val1","val2"]' },
    ],
    buildOperations(p) {
      const edeps = JSON.parse(p.edeps);
      return [{
        type: "updateMany",
        filter: { co: { $elemMatch: { lib: p.lib, cid: p.cid, ver: p.ver } } },
        update: { $addToSet: { "co.$[x].edeps": { $each: edeps } } },
        options: { arrayFilters: [{ "x.cid": p.cid, "x.ver": p.ver }] },
      }];
    },
  },

  {
    id: "pull-edeps-from-component",
    name: "Remove edeps from Component",
    category: "Component Operations",
    description: "Remove specific edeps entries from a component using $pull + arrayFilters.",
    type: "updateMany",
    params: [
      { key: "lib", label: "Library", default: "clcmn", placeholder: "clcmn" },
      { key: "cid", label: "Component CID", default: "Timesheet", placeholder: "Timesheet" },
      { key: "ver", label: "Version", default: "5.0", placeholder: "5.0" },
      { key: "edepValue", label: "edep value to remove", default: "branchSettings", placeholder: "branchSettings" },
    ],
    buildOperations(p) {
      return [{
        type: "updateMany",
        filter: { co: { $elemMatch: { lib: p.lib, cid: p.cid, ver: p.ver } } },
        update: { $pull: { "co.$[x].edeps": p.edepValue } },
        options: { arrayFilters: [{ "x.cid": p.cid, "x.ver": p.ver }] },
      }];
    },
  },

  {
    id: "set-component-init-field",
    name: "Set Component init Field",
    category: "Component Operations",
    description: "Set a specific field inside a component's init object using arrayFilters.",
    type: "updateMany",
    params: [
      { key: "cid", label: "Component CID", default: "OrderDescription", placeholder: "OrderDescription" },
      { key: "ver", label: "Version", default: "1.0", placeholder: "1.0" },
      { key: "templateIds", label: "Template IDs (comma-separated, empty=all)", default: "", placeholder: "100000296" },
      { key: "fieldPath", label: "Init field path (e.g. hideAutoFill)", default: "hideAutoFill", placeholder: "hideAutoFill" },
      { key: "fieldValue", label: "Value (JSON)", default: "true", placeholder: "true" },
    ],
    buildOperations(p) {
      const filter = { co: { $elemMatch: { cid: p.cid, ver: p.ver } } };
      if (p.templateIds) {
        const ids = p.templateIds.split(",").map(s => s.trim()).filter(Boolean);
        filter.template_id = ids.length === 1 ? ids[0] : { $in: ids };
      }
      let val;
      try { val = JSON.parse(p.fieldValue); } catch { val = p.fieldValue; }
      return [{
        type: "updateMany",
        filter,
        update: { $set: { [`co.$[x].init.${p.fieldPath}`]: val } },
        options: { arrayFilters: [{ "x.cid": p.cid, "x.ver": p.ver }] },
      }];
    },
  },

  {
    id: "set-component-meta-field",
    name: "Set Component _meta Field",
    category: "Component Operations",
    description: "Set a _meta field on a component using arrayFilters (e.g., co.$[x]._meta.form_type).",
    type: "updateMany",
    params: [
      { key: "cid", label: "Component CID", default: "Timesheet", placeholder: "Timesheet" },
      { key: "ver", label: "Version", default: "5.0", placeholder: "5.0" },
      { key: "metaField", label: "Meta field name", default: "form_type", placeholder: "form_type" },
      { key: "metaValue", label: "Value (JSON)", default: '"FormType"', placeholder: '"FormType"' },
    ],
    buildOperations(p) {
      let val;
      try { val = JSON.parse(p.metaValue); } catch { val = p.metaValue; }
      return [{
        type: "updateMany",
        filter: { co: { $elemMatch: { cid: p.cid, ver: p.ver } } },
        update: { $set: { [`co.$[x]._meta.${p.metaField}`]: val } },
        options: { arrayFilters: [{ "x.cid": p.cid, "x.ver": p.ver }] },
      }];
    },
  },

  {
    id: "unset-component-chart-map",
    name: "Unset Component chart_map Field",
    category: "Component Operations",
    description: "Remove a specific chart_map field from a component using arrayFilters + $unset (only when the current value matches).",
    type: "updateMany",
    params: [
      { key: "lib", label: "Library", default: "clcmn", placeholder: "clcmn" },
      { key: "cid", label: "Component CID", default: "CaregiverDigitalSign", placeholder: "CaregiverDigitalSign" },
      { key: "ver", label: "Version", default: "1.0", placeholder: "1.0" },
      { key: "mapKey", label: "chart_map key to remove", default: "primary_clinician_co_sign_req", placeholder: "primary_clinician_co_sign_req" },
      { key: "mapValue", label: "Current chart_map value", default: "Approve_sign.pri_cli_co_sign_req", placeholder: "Approve_sign.pri_cli_co_sign_req" },
    ],
    buildOperations(p) {
      return [{
        type: "updateMany",
        filter: {
          co: {
            $elemMatch: {
              lib: p.lib,
              cid: p.cid,
              ver: p.ver,
              [`chart_map.${p.mapKey}`]: p.mapValue,
            },
          },
        },
        update: { $unset: { [`co.$[elem].chart_map.${p.mapKey}`]: "" } },
        options: {
          arrayFilters: [{
            "elem.lib": p.lib,
            "elem.cid": p.cid,
            "elem.ver": p.ver,
            [`elem.chart_map.${p.mapKey}`]: p.mapValue,
          }],
        },
      }];
    },
  },

  {
    id: "set-component-meta-conditional",
    name: "Set Component _meta Field (Conditional)",
    category: "Component Operations",
    description: "Set a _meta field on a component only when it is missing or has a different value, using arrayFilters.",
    type: "updateMany",
    params: [
      { key: "lib", label: "Library", default: "clcmn", placeholder: "clcmn" },
      { key: "cid", label: "Component CID", default: "CaregiverDigitalSign", placeholder: "CaregiverDigitalSign" },
      { key: "ver", label: "Version", default: "1.0", placeholder: "1.0" },
      { key: "metaField", label: "Meta field name", default: "primary_clinician_co_sign_req", placeholder: "primary_clinician_co_sign_req" },
      { key: "metaValue", label: "Value", default: "Approve_sign.pri_cli_co_sign_req", placeholder: "Approve_sign.pri_cli_co_sign_req" },
    ],
    buildOperations(p) {
      return [{
        type: "updateMany",
        filter: {
          co: {
            $elemMatch: {
              lib: p.lib,
              cid: p.cid,
              ver: p.ver,
              $or: [
                { [`_meta.${p.metaField}`]: { $exists: false } },
                { [`_meta.${p.metaField}`]: { $ne: p.metaValue } },
              ],
            },
          },
        },
        update: { $set: { [`co.$[elem]._meta.${p.metaField}`]: p.metaValue } },
        options: {
          arrayFilters: [{
            "elem.lib": p.lib,
            "elem.cid": p.cid,
            "elem.ver": p.ver,
          }],
        },
      }];
    },
  },

  {
    id: "unset-component-meta",
    name: "Unset Component meta Field",
    category: "Component Operations",
    description: "Remove a specific meta field from a component using arrayFilters + $unset.",
    type: "updateMany",
    params: [
      { key: "lib", label: "Library", default: "clcmn", placeholder: "clcmn" },
      { key: "cid", label: "Component CID", default: "CaregiverDigitalSign", placeholder: "CaregiverDigitalSign" },
      { key: "ver", label: "Version", default: "1.0", placeholder: "1.0" },
      { key: "metaField", label: "meta key to remove", default: "primary_clinician_co_sign_req", placeholder: "primary_clinician_co_sign_req" },
    ],
    buildOperations(p) {
      return [{
        type: "updateMany",
        filter: { co: { $elemMatch: { lib: p.lib, cid: p.cid, ver: p.ver } } },
        update: { $unset: { [`co.$[elem].meta.${p.metaField}`]: "" } },
        options: { arrayFilters: [{ "elem.lib": p.lib, "elem.cid": p.cid, "elem.ver": p.ver }] },
      }];
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // RULES OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "add-rules",
    name: "Add Rules to Templates",
    category: "Rules",
    description: "Add validation rules ($set) to templates matching a component filter. Rules are added only if they don't already exist.",
    type: "updateMany",
    params: [
      { key: "lib", label: "Component Library", default: "clskldcmn", placeholder: "clskldcmn" },
      { key: "cid", label: "Component CID", default: "PatientInformation", placeholder: "PatientInformation" },
      { key: "ver", label: "Component Version", default: "1.0", placeholder: "1.0" },
      { key: "rules", label: "Rules JSON object", default: '{\n  "com#PatientInformation#rule18": {\n    "eval": ["EQ", "_.clskldcmn_PatientInformation_1_0.cbsa", ""],\n    "action": { "print": { "message": "CBSA Should Not be Blank", "fieldInfo": "", "printType": "error" } }\n  }\n}', placeholder: '{ "ruleKey": { "eval": [...], "action": {...} } }', multiline: true },
    ],
    buildOperations(p) {
      const rules = JSON.parse(p.rules);
      const ruleKeys = Object.keys(rules);
      const existsCheck = ruleKeys.map(k => ({ [`rules.${k}`]: { $exists: false } }));
      return [{
        type: "updateMany",
        filter: {
          co: { $elemMatch: { lib: p.lib, cid: p.cid, ver: p.ver } },
          $or: existsCheck,
        },
        update: {
          $set: Object.fromEntries(ruleKeys.map(k => [`rules.${k}`, rules[k]])),
        },
      }];
    },
  },

  {
    id: "add-ruleset-submit",
    name: "Add Rules to ruleSets.submit",
    category: "Rules",
    description: "Add rule keys to ruleSets.submit array using $addToSet.",
    type: "updateMany",
    params: [
      { key: "lib", label: "Component Library filter", default: "clcmn", placeholder: "clcmn" },
      { key: "cid", label: "Component CID filter", default: "Timesheet", placeholder: "Timesheet" },
      { key: "ver", label: "Component Version filter", default: "5.0", placeholder: "5.0" },
      { key: "initField", label: "Component init field filter (key=value, optional)", default: "FormType=eChart", placeholder: "FormType=eChart" },
      { key: "ruleKeys", label: "Rule keys to add (comma-separated)", default: "com#Timesheet#rule1,com#Timesheet#rule2,com#CaregiverDigitalSign#rule1", placeholder: "com#Rule#rule1" },
    ],
    buildOperations(p) {
      const filter = {
        isTest: { $ne: true },
        co: { $elemMatch: { lib: p.lib, cid: p.cid, ver: p.ver } },
        ruleSets: { $exists: true, $ne: null },
      };
      if (p.initField) {
        const [k, v] = p.initField.split("=");
        filter.co.$elemMatch[`init.${k.trim()}`] = v.trim();
      }
      const keys = p.ruleKeys.split(",").map(s => s.trim()).filter(Boolean);
      return [{
        type: "updateMany",
        filter,
        update: { $addToSet: { "ruleSets.submit": { $each: keys } } },
      }];
    },
  },

  {
    id: "pull-ruleset-submit",
    name: "Remove Rule from ruleSets.submit",
    category: "Rules",
    description: "Remove a specific rule key from ruleSets.submit using $pull.",
    type: "updateMany",
    params: [
      { key: "ruleKey", label: "Rule key to remove", default: "com#M1060#rule1", placeholder: "com#M1060#rule1" },
    ],
    buildOperations(p) {
      return [{
        type: "updateMany",
        filter: { "ruleSets.submit": p.ruleKey },
        update: { $pull: { "ruleSets.submit": p.ruleKey } },
      }];
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // LINKED TEMPLATES
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "add-linked-template",
    name: "Add Linked Template (top-level)",
    category: "Linked Templates",
    description: "Add a linked template entry to the top-level linkedTemplates array.",
    type: "updateMany",
    params: [
      { key: "filterLib", label: "Filter: Component Library", default: "clskldcmn", placeholder: "clskldcmn" },
      { key: "filterCid", label: "Filter: Component CID", default: "HomeboundReasons", placeholder: "HomeboundReasons" },
      { key: "filterVer", label: "Filter: Component Version", default: "1.0", placeholder: "1.0" },
      { key: "templateIds", label: "Template IDs to update (comma-separated, empty=all)", default: "", placeholder: "100000019,100000020" },
      { key: "purpose", label: "Linked Template purpose", default: "ord.homebound", placeholder: "ord.homebound" },
      { key: "docDesc", label: "Linked Template docDesc", default: "Homebound Order", placeholder: "Homebound Order" },
      { key: "templateId", label: "Linked Template templateId", default: "100000309", placeholder: "100000309" },
      { key: "instancemode", label: "instancemode", default: "1", placeholder: "1" },
    ],
    buildOperations(p) {
      const filter = { co: { $elemMatch: { lib: p.filterLib, cid: p.filterCid, ver: p.filterVer } } };
      if (p.templateIds) {
        const ids = p.templateIds.split(",").map(s => s.trim()).filter(Boolean);
        if (ids.length) filter.template_id = { $in: ids };
      }
      return [{
        type: "updateMany",
        filter,
        update: {
          $addToSet: {
            linkedTemplates: {
              purpose: p.purpose,
              docDesc: p.docDesc,
              templateId: p.templateId,
              instancemode: parseInt(p.instancemode, 10),
            },
          },
        },
      }];
    },
  },

  {
    id: "add-linked-template-co",
    name: "Add Linked Template (inside co.init)",
    category: "Linked Templates",
    description: "Add a linked template entry inside a component's init.linkedTemplates array using positional $.",
    type: "updateMany",
    params: [
      { key: "cid", label: "Component CID", default: "Orders", placeholder: "Orders" },
      { key: "ver", label: "Component Version", default: "1.0", placeholder: "1.0" },
      { key: "templateIds", label: "Template IDs to update (comma-separated)", default: "100000019,100000020", placeholder: "100000019" },
      { key: "excludeTemplateId", label: "Exclude if this templateId already linked (optional)", default: "100000817", placeholder: "" },
      { key: "purpose", label: "purpose", default: "ord.relatedness", placeholder: "ord.relatedness" },
      { key: "docDesc", label: "docDesc", default: "Relatedness Change Order", placeholder: "Relatedness Change Order" },
      { key: "linkedTemplateId", label: "templateId to add", default: "100000817", placeholder: "100000817" },
      { key: "instancemode", label: "instancemode", default: "1", placeholder: "1" },
    ],
    buildOperations(p) {
      const filter = {
        co: { $elemMatch: { cid: p.cid, ver: p.ver } },
      };
      if (p.templateIds) {
        const ids = p.templateIds.split(",").map(s => s.trim()).filter(Boolean);
        if (ids.length) filter.template_id = { $in: ids };
      }
      if (p.excludeTemplateId) {
        filter.co.$elemMatch["init.linkedTemplates.templateId"] = { $ne: p.excludeTemplateId };
      }
      return [{
        type: "updateMany",
        filter,
        update: {
          $addToSet: {
            "co.$.init.linkedTemplates": {
              purpose: p.purpose,
              docDesc: p.docDesc,
              templateId: p.linkedTemplateId,
              instancemode: parseInt(p.instancemode, 10),
            },
          },
        },
      }];
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // TEMPLATE FIELDS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "set-scope-multiplicity",
    name: "Set scope & multiplicity",
    category: "Template Fields",
    description: "Set multiplicity and scope on templates matching given IDs.",
    type: "updateMany",
    params: [
      { key: "templateIds", label: "Template IDs (comma-separated)", default: "", placeholder: "100000006,100000026,100000052" },
      { key: "multiplicity", label: "multiplicity", default: "1", placeholder: "1" },
      { key: "scope", label: "scope", default: "0", placeholder: "0" },
    ],
    buildOperations(p) {
      const ids = p.templateIds.split(",").map(s => s.trim()).filter(Boolean);
      return [{
        type: "updateMany",
        filter: { template_id: { $in: ids } },
        update: { $set: { multiplicity: parseInt(p.multiplicity, 10), scope: parseInt(p.scope, 10) } },
      }];
    },
  },

  {
    id: "set-template-meta",
    name: "Set Template _meta Object",
    category: "Template Fields",
    description: "Set the _meta object on a template by _id or template_id.",
    type: "updateOne",
    params: [
      { key: "objectId", label: "Document _id (ObjectId hex)", default: "", placeholder: "65322c2bc45e854d7b667dd6" },
      { key: "templateId", label: "OR template_id", default: "", placeholder: "100000583" },
      { key: "metaJson", label: "_meta JSON object", default: '{\n  "vn_qa_pending": {\n    "doc_name": "#co.clcmn_DocHeader_2_1.docName"\n  }\n}', placeholder: '{ ... }', multiline: true },
    ],
    buildOperations(p) {
      const filter = {};
      if (p.objectId) filter._id = p.objectId;
      else if (p.templateId) filter.template_id = p.templateId;
      const meta = JSON.parse(p.metaJson);
      return [{
        type: "updateOne",
        filter,
        update: { $set: { _meta: meta } },
      }];
    },
  },

  {
    id: "add-edeps-to-template",
    name: "Add edeps to Template (top-level)",
    category: "Template Fields",
    description: "Add an entry to the top-level template edeps array using $addToSet.",
    type: "updateMany",
    params: [
      { key: "filterLib", label: "Filter: Component lib", default: "clcmn", placeholder: "clcmn" },
      { key: "filterCid", label: "Filter: Component cid", default: "Timesheet", placeholder: "Timesheet" },
      { key: "filterVer", label: "Filter: Component ver", default: "5.0", placeholder: "5.0" },
      { key: "edepEntry", label: "edep entry JSON", default: '{ "res": "serviceDetails" }', placeholder: '{ "res": "..." }' },
    ],
    buildOperations(p) {
      const entry = JSON.parse(p.edepEntry);
      return [{
        type: "updateMany",
        filter: {
          co: { $elemMatch: { lib: p.filterLib, cid: p.filterCid, ver: p.filterVer } },
        },
        update: { $addToSet: { edeps: entry } },
      }];
    },
  },

  {
    id: "pull-edeps-from-template",
    name: "Remove edeps from Template (top-level)",
    category: "Template Fields",
    description: "Remove an entry from the top-level edeps array using $pull.",
    type: "updateMany",
    params: [
      { key: "filterLib", label: "Filter: Component lib", default: "clcmn", placeholder: "clcmn" },
      { key: "filterCid", label: "Filter: Component cid", default: "Timesheet", placeholder: "Timesheet" },
      { key: "filterVer", label: "Filter: Component ver", default: "5.0", placeholder: "5.0" },
      { key: "edepMatch", label: "edep match JSON", default: '{ "res": "serviceDetails" }', placeholder: '{ "res": "..." }' },
    ],
    buildOperations(p) {
      const match = JSON.parse(p.edepMatch);
      return [{
        type: "updateMany",
        filter: {
          co: { $elemMatch: { lib: p.filterLib, cid: p.filterCid, ver: p.filterVer } },
        },
        update: { $pull: { edeps: match } },
      }];
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYOUT OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "update-layout-page-name",
    name: "Update Layout Page Name",
    category: "Layout",
    description: "Update a page name in layout.pages using arrayFilters (e.g., rename a page by pid).",
    type: "updateMany",
    params: [
      { key: "templateId", label: "template_id", default: "100000583", placeholder: "100000583" },
      { key: "pid", label: "Page ID (pid)", default: "12", placeholder: "12" },
      { key: "newName", label: "New page name", default: "Transfer Order", placeholder: "Transfer Order" },
      { key: "targetCollection", label: "Collection (override)", default: "lob_config", placeholder: "lob_config" },
    ],
    buildOperations(p) {
      return [{
        type: "updateMany",
        filter: {
          $and: [
            { template_id: p.templateId },
            { layout: { $exists: true } },
            { "layout.pages": { $exists: true } },
          ],
        },
        update: { $set: { "layout.pages.$[x].n": p.newName } },
        options: { arrayFilters: [{ "x.pid": { $exists: true, $eq: p.pid } }] },
      }];
    },
    collection: "lob_config",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // FIND / QUERY
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "find-templates-with-component",
    name: "Find Templates with Component",
    category: "Find / Query",
    description: "Find templates containing a specific component.",
    type: "find",
    params: [
      { key: "lib", label: "Library", default: "clhhmed", placeholder: "clhhmed" },
      { key: "cid", label: "Component CID", default: "GG0130", placeholder: "GG0130" },
      { key: "ver", label: "Version", default: "1.0", placeholder: "1.0" },
    ],
    buildOperations(p) {
      return [{
        type: "find",
        filter: { co: { $elemMatch: { lib: p.lib, cid: p.cid, ver: p.ver } } },
        options: { limit: 50 },
      }];
    },
  },

  {
    id: "find-templates-with-rule",
    name: "Find Templates with Rule",
    category: "Find / Query",
    description: "Find templates that reference a rule key in ruleSets.submit.",
    type: "find",
    params: [
      { key: "ruleKey", label: "Rule Key", default: "com#M1060#rule1", placeholder: "com#M1060#rule1" },
    ],
    buildOperations(p) {
      return [{
        type: "find",
        filter: { "ruleSets.submit": p.ruleKey },
        options: { limit: 50 },
      }];
    },
  },

  {
    id: "find-templates-with-without-component",
    name: "Find Templates WITH one Component but WITHOUT another",
    category: "Find / Query",
    description: "Aggregate to find templates that have component A but lack component B.",
    type: "aggregate",
    params: [
      { key: "hasCid", label: "Has Component CID", default: "M1800", placeholder: "M1800" },
      { key: "lacksCid", label: "Lacks Component CID", default: "AdlButtons", placeholder: "AdlButtons" },
      { key: "lacksVer", label: "Lacks Component Version", default: "1.0", placeholder: "1.0" },
    ],
    buildOperations(p) {
      return [{
        type: "aggregate",
        filter: [
          {
            $match: {
              $and: [
                { co: { $elemMatch: { cid: p.hasCid } } },
                { co: { $not: { $elemMatch: { cid: p.lacksCid, ver: p.lacksVer } } } },
              ],
            },
          },
          { $project: { _id: 0, template_id: 1, name: 1 } },
        ],
      }];
    },
  },

  {
    id: "find-component-with-init",
    name: "Find Component with init field",
    category: "Find / Query",
    description: "Find templates where a component has an init field.",
    type: "find",
    params: [
      { key: "lib", label: "Library", default: "clhhmed", placeholder: "clhhmed" },
      { key: "cid", label: "Component CID", default: "M0080", placeholder: "M0080" },
      { key: "hasInit", label: "Check init exists", default: "true", placeholder: "true" },
    ],
    buildOperations(p) {
      const elemMatch = { lib: p.lib, cid: p.cid };
      if (p.hasInit === "true") elemMatch.init = { $exists: true };
      return [{
        type: "find",
        filter: { co: { $elemMatch: elemMatch } },
        options: { limit: 50 },
      }];
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // EDEPS (Template-level) OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "visitplan-edeps-append",
    name: "VisitPlan — Append to edeps.data (forEach)",
    category: "edeps Operations",
    description: "Find templates with a component, iterate each doc, and append a value to edeps[].data if the dependency matches (like the VisitPlan/chart/periods fix).",
    type: "foreachUpdate",
    params: [
      { key: "lib", label: "Component Library", default: "clskldcmn", placeholder: "clskldcmn" },
      { key: "cid", label: "Component CID", default: "VisitPlan", placeholder: "VisitPlan" },
      { key: "ver", label: "Component Version", default: "3.0", placeholder: "3.0" },
      { key: "edepRes", label: "edeps.res to match", default: "chart", placeholder: "chart" },
      { key: "appendValue", label: "Value to append to edeps.data", default: "periods", placeholder: "periods" },
    ],
    buildOperations(p) {
      return [{
        type: "foreachUpdate",
        filter: { co: { $elemMatch: { lib: p.lib, cid: p.cid, ver: p.ver } } },
        forEach: {
          type: "edeps-append",
          coMatch: { lib: p.lib, cid: p.cid, ver: p.ver },
          edepsField: "edeps",
          edepsMatch: { res: p.edepRes },
          appendField: "data",
          appendValue: p.appendValue,
        },
      }];
    },
  },

  {
    id: "add-edeps-if-component-has-edeps",
    name: "Add edeps entry if component has edeps field",
    category: "edeps Operations",
    description: "updateMany: Add an edeps entry to template-level edeps if component has a specific edeps value and the template doesn't already have the target edeps.res.",
    type: "updateMany",
    params: [
      { key: "lib", label: "Component Library", default: "clcmn", placeholder: "clcmn" },
      { key: "cid", label: "Component CID", default: "Timesheet", placeholder: "Timesheet" },
      { key: "ver", label: "Component Version", default: "5.0", placeholder: "5.0" },
      { key: "coEdeps", label: "Component edeps value to check", default: "serviceDetails", placeholder: "serviceDetails" },
      { key: "addRes", label: "edeps.res to add at template level", default: "serviceDetails", placeholder: "serviceDetails" },
    ],
    buildOperations(p) {
      return [{
        type: "updateMany",
        filter: {
          co: { $elemMatch: { lib: p.lib, cid: p.cid, ver: p.ver, edeps: p.coEdeps } },
          "edeps.res": { $ne: p.addRes },
        },
        update: { $addToSet: { edeps: { res: p.addRes } } },
      }];
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // OTHER / MISC
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "add-module-to-privileges",
    name: "Add Module to CDAPrivileges",
    category: "Other Collections",
    description: "Add a new module with privileges to a CDAPrivileges document using $addToSet.",
    type: "updateOne",
    params: [
      { key: "moduleName", label: "Module Name", default: "Client Notes Activities", placeholder: "Client Notes Activities" },
      { key: "privileges", label: "Privileges JSON array", default: '[\n  { "id": "1094", "name": "Add Client Notes" },\n  { "id": "1095", "name": "Edit Client Notes" },\n  { "id": "1096", "name": "Delete Client Notes" }\n]', placeholder: '[{"id":"...","name":"..."}]', multiline: true },
      { key: "targetCollection", label: "Collection", default: "CDAPrivileges", placeholder: "CDAPrivileges" },
    ],
    buildOperations(p) {
      const privs = JSON.parse(p.privileges);
      return [{
        type: "updateOne",
        filter: {},
        update: {
          $addToSet: {
            modules: { name: p.moduleName, privileges: privs },
          },
        },
      }];
    },
    collection: "CDAPrivileges",
  },

  {
    id: "clear-co-on-drafts",
    name: "Clear co array on Drafts",
    category: "Other Collections",
    description: "Set co to empty array on knd_drafts matching a keyspace_id.",
    type: "updateMany",
    params: [
      { key: "keyspaceId", label: "keyspace_id", default: "", placeholder: "01J0QHPBQ00REBVZTX4VQYCYXR" },
      { key: "targetCollection", label: "Collection", default: "knd_drafts", placeholder: "knd_drafts" },
    ],
    buildOperations(p) {
      return [{
        type: "updateMany",
        filter: { keyspace_id: p.keyspaceId },
        update: { $set: { co: [] } },
      }];
    },
    collection: "knd_drafts",
  },
];

export default PREDEFINED_QUERIES;

// Group by category for display
export function groupByCategory(queries) {
  const groups = {};
  queries.forEach(q => {
    if (!groups[q.category]) groups[q.category] = [];
    groups[q.category].push(q);
  });
  return groups;
}
