const fs = require('fs');
const XLSX = require('xlsx');
const jsonData = require('./Enum.json');

const rows = [];
const mergeRanges = [];
let currentRow = 1; // Start from 1 since 0 is the header

Object.entries(jsonData).forEach(([componentPath, entries]) => {
  let groupRowStart = currentRow;
  let rowCount = 0;

  entries.forEach(({ type, options }) => {
    Object.entries(options).forEach(([fieldName, fieldLabel]) => {
      rows.push({
        "Component Path": componentPath,
        "Storing Field Name": fieldName,
        "Field Type": type,
        "Field Name": fieldLabel,
        "Values": ""
      });
      rowCount++;
      currentRow++;
    });
  });

  if (rowCount > 1) {
    mergeRanges.push({
      s: { r: groupRowStart, c: 0 },
      e: { r: groupRowStart + rowCount - 1, c: 0 }
    });
  }
});

const worksheet = XLSX.utils.json_to_sheet(rows);

// Apply merges
worksheet["!merges"] = mergeRanges;

// Center align all Component Path cells that are merged
mergeRanges.forEach(range => {
  const cellRef = XLSX.utils.encode_cell({ r: range.s.r, c: range.s.c });
  if (worksheet[cellRef]) {
    worksheet[cellRef].s = {
      alignment: {
        vertical: "center",
        horizontal: "center"
      }
    };
  }
});

const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, worksheet, 'ENUM Export');

// Enable styling support in writeFile
XLSX.writeFile(workbook, 'Generated_ENUM_Structure_Merged.xlsx', { cellStyles: true });

console.log('✅ Excel with merged + centered Component Path generated!');
