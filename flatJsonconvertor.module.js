const fs = require('fs');
const path = require('path');

const srcPath = path.join(__dirname, 'flatJsonconvertor.js');
const raw = fs.readFileSync(srcPath, 'utf8');

// Safely extract the JSON array from the source file by locating
// the first `[` and the last `]` and parsing that substring.
const start = raw.indexOf('[');
const end = raw.lastIndexOf(']');
if (start === -1 || end === -1) {
  throw new Error('Could not locate JSON array boundaries in flatJsonconvertor.js');
}
const jsonText = raw.slice(start, end + 1);
const data = JSON.parse(jsonText);

function flattenData() {
  const out = [];
  for (const group of data) {
    const admit_id = group.admit_id ?? null;
    const results = group.response && Array.isArray(group.response.result) ? group.response.result : [];
    for (const r of results) {
      out.push({
        admit_id: admit_id,
        generated_by_keyspace_id: r.generated_by_keyspace_id ?? r.generatedByKeyspaceId ?? null,
        id: r.id ?? null,
        status: r.status ?? null,
        purpose: r.purpose ?? null,
        doc_name: r.doc_name ?? r.docName ?? null,
        instancecontrolmode: r.instanceControlMode ?? r.instancecontrolmode ?? null
      });
    }
  }
  return out;
}

if (require.main === module) {
  const out = flattenData();
  const outPath = path.join(__dirname, 'flat_output.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf8');
  console.log('Wrote', outPath);
}

module.exports = { data, flattenData };
