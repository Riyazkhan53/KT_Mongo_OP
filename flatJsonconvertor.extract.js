const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, 'flatJsonconvertor.js');
let content;
try {
  content = fs.readFileSync(src, 'utf8');
} catch (err) {
  console.error('Failed to read source file:', err.message);
  process.exit(1);
}

// Robustly extract JSON array from the source file in case of
// trailing characters outside the array.
let data;
const start = content.indexOf('[');
const end = content.lastIndexOf(']');
if (start === -1 || end === -1) {
  console.error('Could not find JSON array boundaries in flatJsonconvertor.js');
  process.exit(1);
}
const jsonText = content.slice(start, end + 1);
try {
  data = JSON.parse(jsonText);
} catch (err) {
  console.error('Failed to parse JSON from flatJsonconvertor.js:', err.message);
  process.exit(1);
}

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
  const args = process.argv.slice(2);
  const missingGenerated = args.includes('--missing-generated') || args.includes('--no-generated-id');
  const hasGenerated = args.includes('--has-generated') || args.includes('--exclude-null');
  // purpose filter: --purpose=VALUE or alias --only-changeorder
  const purposeArg = args.find(a => a.startsWith('--purpose='));
  const purposeFilter = purposeArg ? purposeArg.split('=')[1] : null;
  const onlyChangeOrder = args.includes('--only-changeorder');

  const out = flattenData();
  let filtered;
  if (missingGenerated) {
    filtered = out.filter(o => o.generated_by_keyspace_id == null);
  } else if (hasGenerated) {
    filtered = out.filter(o => o.generated_by_keyspace_id != null);
  } else {
    filtered = out;
  }

  // apply purpose filter if requested
  if (purposeFilter) {
    filtered = filtered.filter(o => String(o.purpose) === purposeFilter);
  } else if (onlyChangeOrder) {
    filtered = filtered.filter(o => String(o.purpose) === 'ord.changeorder');
  }

  // exclude-purpose support
  const excludePurposeArg = args.find(a => a.startsWith('--exclude-purpose='));
  const excludePurpose = excludePurposeArg ? excludePurposeArg.split('=')[1] : null;
  const excludeChangeOrder = args.includes('--exclude-changeorder') || args.includes('--no-changeorder');
  if (excludePurpose) {
    filtered = filtered.filter(o => String(o.purpose) !== excludePurpose);
  } else if (excludeChangeOrder) {
    filtered = filtered.filter(o => String(o.purpose) !== 'ord.changeorder');
  }

  const outPath = path.join(__dirname, 'flat_output.json');
  try {
    fs.writeFileSync(outPath, JSON.stringify(filtered, null, 2), 'utf8');
    console.log('Wrote', outPath);
  } catch (err) {
    console.error('Failed to write output file:', err.message);
    process.exit(1);
  }
  // also print to stdout
  console.log(JSON.stringify(filtered, null, 2));
}

module.exports = { flattenData };
