const { ObjectId, Int32, Long } = require("bson");

function mongoShellStringify(value, indent = 2, depth = 0) {
  const pad = " ".repeat(depth * indent);

  if (value instanceof ObjectId) {
    return `ObjectId("${value.toHexString()}")`;
  }

  if (value instanceof Int32) {
    return `NumberInt(${value.valueOf()})`;
  }

  if (value instanceof Long) {
    return `NumberLong("${value.toString()}")`;
  }

  if (value instanceof Date) {
    return `ISODate("${value.toISOString()}")`;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return `[\n${value
      .map(v => pad + " ".repeat(indent) + mongoShellStringify(v, indent, depth + 1))
      .join(",\n")}\n${pad}]`;
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (!entries.length) return "{}";

    return `{\n${entries
      .map(
        ([k, v]) =>
          `${pad}${" ".repeat(indent)}"${k}" : ${mongoShellStringify(v, indent, depth + 1)}`
      )
      .join(",\n")}\n${pad}}`;
  }

  if (typeof value === "string") return `"${value}"`;
  return String(value);
}

module.exports = mongoShellStringify;
