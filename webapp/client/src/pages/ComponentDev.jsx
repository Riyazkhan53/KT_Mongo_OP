import React, { useState, useCallback, useRef } from "react";
import { v4 as uuidv4 } from "uuid";
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Paintbrush,
  Copy,
  Trash2,
  Code,
  Eye,
  GripVertical,
  Plus,
  Download,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  X,
  Check,
  Settings2,
} from "lucide-react";
import { copyToClipboard } from "../utils/clipboard";

// ─── MUI Component Definitions ──────────────────────────────────────────────
const COMPONENT_PALETTE = [
  {
    category: "Input",
    items: [
      { type: "TextField", label: "Text Field", icon: "Aa", defaults: { label: "Label", variant: "outlined", size: "medium", fullWidth: true, required: false, disabled: false, helperText: "", placeholder: "", multiline: false, rows: 1, type: "text" } },
      { type: "Select", label: "Select", icon: "▼", defaults: { label: "Select", variant: "outlined", size: "medium", fullWidth: true, options: "Option 1, Option 2, Option 3", required: false, disabled: false } },
      { type: "Autocomplete", label: "Autocomplete", icon: "🔍", defaults: { label: "Autocomplete", variant: "outlined", size: "medium", fullWidth: true, options: "Option 1, Option 2, Option 3", multiple: false, freeSolo: false } },
    ],
  },
  {
    category: "Selection",
    items: [
      { type: "Checkbox", label: "Checkbox", icon: "☑", defaults: { label: "Checkbox", checked: false, disabled: false, color: "primary" } },
      { type: "RadioGroup", label: "Radio Group", icon: "◉", defaults: { label: "Radio Group", options: "Option 1, Option 2, Option 3", row: true, defaultValue: "" } },
      { type: "Switch", label: "Switch", icon: "⊘", defaults: { label: "Switch", checked: false, disabled: false, color: "primary" } },
      { type: "ToggleButtonGroup", label: "Toggle Buttons", icon: "⊞", defaults: { label: "", options: "Left, Center, Right", exclusive: true, size: "medium", color: "primary" } },
    ],
  },
  {
    category: "Display",
    items: [
      { type: "Typography", label: "Typography", icon: "T", defaults: { text: "Heading Text", variant: "h6", color: "textPrimary", align: "left", gutterBottom: true } },
      { type: "Divider", label: "Divider", icon: "─", defaults: { variant: "fullWidth", textAlign: "center", text: "" } },
      { type: "Alert", label: "Alert", icon: "⚠", defaults: { severity: "info", variant: "standard", text: "This is an alert message" } },
      { type: "Chip", label: "Chip", icon: "◖", defaults: { label: "Chip", variant: "outlined", color: "primary", size: "medium", clickable: false, deletable: false } },
    ],
  },
  {
    category: "Action",
    items: [
      { type: "Button", label: "Button", icon: "▶", defaults: { label: "Button", variant: "contained", color: "primary", size: "medium", fullWidth: false, disabled: false, startIcon: "", endIcon: "" } },
      { type: "IconButton", label: "Icon Button", icon: "◎", defaults: { icon: "Delete", color: "primary", size: "medium", disabled: false } },
      { type: "Fab", label: "FAB", icon: "⊕", defaults: { icon: "Add", color: "primary", size: "medium", variant: "circular" } },
    ],
  },
  {
    category: "Feedback",
    items: [
      { type: "LinearProgress", label: "Progress Bar", icon: "▰", defaults: { variant: "indeterminate", color: "primary", value: 50 } },
      { type: "CircularProgress", label: "Circular Progress", icon: "◔", defaults: { variant: "indeterminate", color: "primary", size: 40, value: 50 } },
    ],
  },
  {
    category: "Layout",
    items: [
      { type: "Paper", label: "Paper / Card", icon: "▢", defaults: { elevation: 2, variant: "elevation", padding: 2 } },
      { type: "Box", label: "Spacer Box", icon: "⬜", defaults: { height: 16 } },
    ],
  },
];

const GRID_SIZES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MUI_COLORS = ["primary", "secondary", "error", "warning", "info", "success"];
const TYPOGRAPHY_VARIANTS = ["h1", "h2", "h3", "h4", "h5", "h6", "subtitle1", "subtitle2", "body1", "body2", "caption", "overline"];

// ─── Palette Draggable Item ─────────────────────────────────────────────────
function PaletteItem({ item }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${item.type}`,
    data: { fromPalette: true, componentType: item.type, defaults: item.defaults },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`flex items-center gap-2 px-3 py-2 bg-white rounded-lg border border-gray-200 cursor-grab hover:border-blue-300 hover:bg-blue-50 transition-colors text-xs ${isDragging ? "opacity-40" : ""}`}
    >
      <span className="w-5 h-5 flex items-center justify-center text-sm bg-gray-100 rounded">{item.icon}</span>
      <span className="font-medium text-gray-700">{item.label}</span>
    </div>
  );
}

// ─── Sortable Canvas Item ───────────────────────────────────────────────────
function CanvasItem({ item, isSelected, onSelect, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative group col-span-${item.gridSize} min-h-[56px] rounded-lg border-2 transition-all cursor-pointer ${isSelected ? "border-blue-500 bg-blue-50/50 shadow-md" : "border-dashed border-gray-300 bg-white hover:border-gray-400"}`}
      onClick={(e) => { e.stopPropagation(); onSelect(item.id); }}
    >
      {/* Drag handle */}
      <div {...attributes} {...listeners} className="absolute top-1 left-1 cursor-grab text-gray-400 hover:text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity">
        <GripVertical className="w-4 h-4" />
      </div>
      {/* Grid size badge */}
      <div className="absolute top-1 right-8 text-[10px] font-mono text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">
        lg={item.gridSize}
      </div>
      {/* Delete */}
      <button onClick={(e) => { e.stopPropagation(); onDelete(item.id); }} className="absolute top-1 right-1 text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity">
        <X className="w-4 h-4" />
      </button>
      {/* Preview */}
      <div className="p-3 pt-6">
        <ComponentPreview item={item} />
      </div>
    </div>
  );
}

// ─── Component Preview (visual mock) ────────────────────────────────────────
function ComponentPreview({ item }) {
  const p = item.props;
  switch (item.type) {
    case "TextField":
      return (
        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-600">{p.label}{p.required && <span className="text-red-500">*</span>}</label>
          <div className={`px-3 py-2 border rounded text-sm text-gray-400 ${p.disabled ? "bg-gray-100" : "bg-white"} border-gray-300`}>
            {p.placeholder || p.label}
          </div>
          {p.helperText && <p className="text-[10px] text-gray-400">{p.helperText}</p>}
        </div>
      );
    case "Select":
      return (
        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-600">{p.label}</label>
          <div className="px-3 py-2 border border-gray-300 rounded text-sm text-gray-400 bg-white flex justify-between items-center">
            <span>Select...</span><ChevronDown className="w-3 h-3" />
          </div>
        </div>
      );
    case "Autocomplete":
      return (
        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-600">{p.label}</label>
          <div className="px-3 py-2 border border-gray-300 rounded text-sm text-gray-400 bg-white">Search...</div>
        </div>
      );
    case "Checkbox":
      return (
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={p.checked} readOnly className="w-4 h-4 rounded" />
          {p.label}
        </label>
      );
    case "RadioGroup":
      return (
        <div>
          <p className="text-xs font-medium text-gray-600 mb-1">{p.label}</p>
          <div className={`flex ${p.row ? "flex-row gap-4" : "flex-col gap-1"}`}>
            {p.options.split(",").map((o, i) => (
              <label key={i} className="flex items-center gap-1.5 text-sm text-gray-700">
                <input type="radio" name={item.id} readOnly className="w-3.5 h-3.5" /> {o.trim()}
              </label>
            ))}
          </div>
        </div>
      );
    case "Switch":
      return (
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <div className={`w-9 h-5 rounded-full relative ${p.checked ? "bg-blue-500" : "bg-gray-300"}`}>
            <div className={`w-4 h-4 bg-white rounded-full absolute top-0.5 transition-all ${p.checked ? "left-[18px]" : "left-0.5"}`} />
          </div>
          {p.label}
        </label>
      );
    case "ToggleButtonGroup":
      return (
        <div className="flex border border-gray-300 rounded overflow-hidden">
          {p.options.split(",").map((o, i) => (
            <button key={i} className={`px-3 py-1.5 text-xs font-medium border-r last:border-r-0 border-gray-300 ${i === 0 ? "bg-blue-50 text-blue-700" : "bg-white text-gray-600"}`}>{o.trim()}</button>
          ))}
        </div>
      );
    case "Typography":
      const sizeMap = { h1: "text-3xl", h2: "text-2xl", h3: "text-xl", h4: "text-lg", h5: "text-base", h6: "text-sm", subtitle1: "text-base text-gray-600", subtitle2: "text-sm text-gray-600", body1: "text-sm", body2: "text-xs", caption: "text-[10px] text-gray-500", overline: "text-[10px] uppercase tracking-widest text-gray-500" };
      return <p className={`${sizeMap[p.variant] || "text-sm"} font-medium`}>{p.text}</p>;
    case "Divider":
      return p.text ? (
        <div className="flex items-center gap-3"><div className="flex-1 h-px bg-gray-300" /><span className="text-xs text-gray-500">{p.text}</span><div className="flex-1 h-px bg-gray-300" /></div>
      ) : <hr className="border-gray-300" />;
    case "Alert":
      const alertColors = { info: "bg-blue-50 text-blue-800 border-blue-200", success: "bg-green-50 text-green-800 border-green-200", warning: "bg-yellow-50 text-yellow-800 border-yellow-200", error: "bg-red-50 text-red-800 border-red-200" };
      return <div className={`px-3 py-2 rounded border text-xs ${alertColors[p.severity] || alertColors.info}`}>{p.text}</div>;
    case "Chip":
      return <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${p.variant === "outlined" ? "border border-blue-300 text-blue-700" : "bg-blue-100 text-blue-800"}`}>{p.label}</span>;
    case "Button":
      const btnStyles = { contained: "bg-blue-600 text-white", outlined: "border border-blue-600 text-blue-600", text: "text-blue-600" };
      return <button className={`px-4 py-2 rounded text-sm font-medium ${btnStyles[p.variant] || btnStyles.contained} ${p.disabled ? "opacity-50" : ""}`}>{p.label}</button>;
    case "IconButton":
      return <button className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-blue-600 hover:bg-gray-200 text-sm">⊘</button>;
    case "Fab":
      return <button className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center text-xl shadow-lg">+</button>;
    case "LinearProgress":
      return (
        <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
          {p.variant === "determinate" ? <div className="h-full bg-blue-600 rounded-full" style={{ width: `${p.value}%` }} /> : <div className="h-full bg-blue-600 rounded-full w-1/3 animate-pulse" />}
        </div>
      );
    case "CircularProgress":
      return <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />;
    case "Paper":
      return <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 text-xs text-gray-400 text-center">Paper / Card Container</div>;
    case "Box":
      return <div style={{ height: p.height }} className="bg-gray-100 rounded border border-dashed border-gray-300" />;
    default:
      return <div className="text-xs text-gray-400">{item.type}</div>;
  }
}

// ─── Properties Panel ───────────────────────────────────────────────────────
function PropertiesPanel({ item, onChange, onGridChange }) {
  if (!item) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        Select a component to edit its properties
      </div>
    );
  }

  function updateProp(key, value) {
    onChange(item.id, { ...item.props, [key]: value });
  }

  const commonFields = (
    <div className="space-y-3">
      <div>
        <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1">Grid Size (lg)</label>
        <div className="flex flex-wrap gap-1">
          {GRID_SIZES.map(s => (
            <button key={s} onClick={() => onGridChange(item.id, s)} className={`w-7 h-7 rounded text-xs font-medium ${item.gridSize === s ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>{s}</button>
          ))}
        </div>
      </div>
      <hr className="border-gray-200" />
    </div>
  );

  function renderField(key, value, label) {
    if (typeof value === "boolean") {
      return (
        <label key={key} className="flex items-center justify-between">
          <span className="text-xs text-gray-600">{label || key}</span>
          <input type="checkbox" checked={value} onChange={e => updateProp(key, e.target.checked)} className="w-4 h-4 rounded" />
        </label>
      );
    }
    if (key === "variant" && item.type === "Typography") {
      return (
        <div key={key}>
          <label className="block text-xs text-gray-600 mb-1">{label || key}</label>
          <select value={value} onChange={e => updateProp(key, e.target.value)} className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs">
            {TYPOGRAPHY_VARIANTS.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      );
    }
    if (key === "color") {
      return (
        <div key={key}>
          <label className="block text-xs text-gray-600 mb-1">{label || key}</label>
          <select value={value} onChange={e => updateProp(key, e.target.value)} className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs">
            {MUI_COLORS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      );
    }
    if (key === "variant" && (item.type === "Button" || item.type === "TextField" || item.type === "Select" || item.type === "Autocomplete")) {
      const variants = item.type === "Button" ? ["contained", "outlined", "text"] : ["outlined", "filled", "standard"];
      return (
        <div key={key}>
          <label className="block text-xs text-gray-600 mb-1">{label || key}</label>
          <select value={value} onChange={e => updateProp(key, e.target.value)} className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs">
            {variants.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      );
    }
    if (key === "size") {
      return (
        <div key={key}>
          <label className="block text-xs text-gray-600 mb-1">{label || key}</label>
          <select value={value} onChange={e => updateProp(key, e.target.value)} className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs">
            <option value="small">small</option><option value="medium">medium</option><option value="large">large</option>
          </select>
        </div>
      );
    }
    if (key === "severity") {
      return (
        <div key={key}>
          <label className="block text-xs text-gray-600 mb-1">{label || key}</label>
          <select value={value} onChange={e => updateProp(key, e.target.value)} className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs">
            <option value="info">info</option><option value="success">success</option><option value="warning">warning</option><option value="error">error</option>
          </select>
        </div>
      );
    }
    if (key === "align") {
      return (
        <div key={key}>
          <label className="block text-xs text-gray-600 mb-1">{label || key}</label>
          <select value={value} onChange={e => updateProp(key, e.target.value)} className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs">
            <option value="left">left</option><option value="center">center</option><option value="right">right</option><option value="justify">justify</option>
          </select>
        </div>
      );
    }
    if (key === "type" && item.type === "TextField") {
      return (
        <div key={key}>
          <label className="block text-xs text-gray-600 mb-1">{label || key}</label>
          <select value={value} onChange={e => updateProp(key, e.target.value)} className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs">
            {["text", "password", "email", "number", "tel", "url", "date", "time"].map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      );
    }
    if (typeof value === "number") {
      return (
        <div key={key}>
          <label className="block text-xs text-gray-600 mb-1">{label || key}</label>
          <input type="number" value={value} onChange={e => updateProp(key, Number(e.target.value))} className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs" />
        </div>
      );
    }
    return (
      <div key={key}>
        <label className="block text-xs text-gray-600 mb-1">{label || key}</label>
        <input type="text" value={value} onChange={e => updateProp(key, e.target.value)} className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs" />
      </div>
    );
  }

  return (
    <div className="space-y-4 p-1">
      <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
        <Settings2 className="w-4 h-4 text-blue-600" />
        {item.type}
      </div>
      {commonFields}
      <div className="space-y-3">
        {Object.entries(item.props).map(([key, value]) => renderField(key, value))}
      </div>
    </div>
  );
}

// ─── Code Generator ─────────────────────────────────────────────────────────
function generateMuiCode(items) {
  const imports = new Set();
  imports.add("Grid");

  items.forEach(item => {
    switch (item.type) {
      case "TextField": imports.add("TextField"); break;
      case "Select": imports.add("FormControl"); imports.add("InputLabel"); imports.add("Select"); imports.add("MenuItem"); break;
      case "Autocomplete": imports.add("Autocomplete"); imports.add("TextField"); break;
      case "Checkbox": imports.add("FormControlLabel"); imports.add("Checkbox"); break;
      case "RadioGroup": imports.add("FormControl"); imports.add("FormLabel"); imports.add("RadioGroup"); imports.add("FormControlLabel"); imports.add("Radio"); break;
      case "Switch": imports.add("FormControlLabel"); imports.add("Switch"); break;
      case "ToggleButtonGroup": imports.add("ToggleButtonGroup"); imports.add("ToggleButton"); break;
      case "Typography": imports.add("Typography"); break;
      case "Divider": imports.add("Divider"); break;
      case "Alert": imports.add("Alert"); break;
      case "Chip": imports.add("Chip"); break;
      case "Button": imports.add("Button"); break;
      case "IconButton": imports.add("IconButton"); break;
      case "Fab": imports.add("Fab"); imports.add("AddIcon"); break;
      case "LinearProgress": imports.add("LinearProgress"); break;
      case "CircularProgress": imports.add("CircularProgress"); break;
      case "Paper": imports.add("Paper"); break;
      case "Box": imports.add("Box"); break;
    }
  });

  const muiImports = [...imports].filter(i => i !== "AddIcon");
  const iconImports = imports.has("AddIcon") ? "\nimport AddIcon from '@mui/icons-material/Add';" : "";

  let code = `import React from 'react';\nimport { ${muiImports.join(", ")} } from '@mui/material';${iconImports}\n\nexport default function GeneratedForm() {\n  return (\n    <Grid container spacing={2}>\n`;

  items.forEach(item => {
    const p = item.props;
    code += `      <Grid item xs={12} lg={${item.gridSize}}>\n`;

    switch (item.type) {
      case "TextField": {
        const attrs = [];
        attrs.push(`label="${p.label}"`);
        if (p.variant !== "outlined") attrs.push(`variant="${p.variant}"`);
        if (p.size !== "medium") attrs.push(`size="${p.size}"`);
        if (p.fullWidth) attrs.push("fullWidth");
        if (p.required) attrs.push("required");
        if (p.disabled) attrs.push("disabled");
        if (p.multiline) { attrs.push("multiline"); attrs.push(`rows={${p.rows}}`); }
        if (p.placeholder) attrs.push(`placeholder="${p.placeholder}"`);
        if (p.helperText) attrs.push(`helperText="${p.helperText}"`);
        if (p.type !== "text") attrs.push(`type="${p.type}"`);
        code += `        <TextField ${attrs.join(" ")} />\n`;
        break;
      }
      case "Select": {
        const options = p.options.split(",").map(o => o.trim());
        code += `        <FormControl${p.fullWidth ? " fullWidth" : ""}${p.variant !== "outlined" ? ` variant="${p.variant}"` : ""}${p.size !== "medium" ? ` size="${p.size}"` : ""}>\n`;
        code += `          <InputLabel>${p.label}</InputLabel>\n`;
        code += `          <Select label="${p.label}"${p.required ? " required" : ""}${p.disabled ? " disabled" : ""}>\n`;
        options.forEach(o => {
          code += `            <MenuItem value="${o}">${o}</MenuItem>\n`;
        });
        code += `          </Select>\n`;
        code += `        </FormControl>\n`;
        break;
      }
      case "Autocomplete": {
        const options = p.options.split(",").map(o => o.trim());
        code += `        <Autocomplete\n`;
        code += `          options={[${options.map(o => `'${o}'`).join(", ")}]}\n`;
        if (p.multiple) code += `          multiple\n`;
        if (p.freeSolo) code += `          freeSolo\n`;
        code += `          renderInput={(params) => <TextField {...params} label="${p.label}"${p.variant !== "outlined" ? ` variant="${p.variant}"` : ""} />}\n`;
        if (p.fullWidth) code += `          fullWidth\n`;
        code += `        />\n`;
        break;
      }
      case "Checkbox":
        code += `        <FormControlLabel control={<Checkbox${p.color !== "primary" ? ` color="${p.color}"` : ""}${p.disabled ? " disabled" : ""} />} label="${p.label}" />\n`;
        break;
      case "RadioGroup": {
        const options = p.options.split(",").map(o => o.trim());
        code += `        <FormControl>\n`;
        code += `          <FormLabel>${p.label}</FormLabel>\n`;
        code += `          <RadioGroup${p.row ? " row" : ""}${p.defaultValue ? ` defaultValue="${p.defaultValue}"` : ""}>\n`;
        options.forEach(o => {
          code += `            <FormControlLabel value="${o}" control={<Radio />} label="${o}" />\n`;
        });
        code += `          </RadioGroup>\n`;
        code += `        </FormControl>\n`;
        break;
      }
      case "Switch":
        code += `        <FormControlLabel control={<Switch${p.color !== "primary" ? ` color="${p.color}"` : ""}${p.disabled ? " disabled" : ""} />} label="${p.label}" />\n`;
        break;
      case "ToggleButtonGroup": {
        const options = p.options.split(",").map(o => o.trim());
        code += `        <ToggleButtonGroup${p.exclusive ? " exclusive" : ""} size="${p.size}" color="${p.color}">\n`;
        options.forEach(o => {
          code += `          <ToggleButton value="${o.toLowerCase()}">${o}</ToggleButton>\n`;
        });
        code += `        </ToggleButtonGroup>\n`;
        break;
      }
      case "Typography":
        code += `        <Typography variant="${p.variant}"${p.color !== "textPrimary" ? ` color="${p.color}"` : ""}${p.align !== "left" ? ` align="${p.align}"` : ""}${p.gutterBottom ? " gutterBottom" : ""}>${p.text}</Typography>\n`;
        break;
      case "Divider":
        if (p.text) {
          code += `        <Divider${p.textAlign !== "center" ? ` textAlign="${p.textAlign}"` : ""}>${p.text}</Divider>\n`;
        } else {
          code += `        <Divider />\n`;
        }
        break;
      case "Alert":
        code += `        <Alert severity="${p.severity}"${p.variant !== "standard" ? ` variant="${p.variant}"` : ""}>${p.text}</Alert>\n`;
        break;
      case "Chip":
        code += `        <Chip label="${p.label}"${p.variant !== "outlined" ? "" : ` variant="outlined"`} color="${p.color}"${p.size !== "medium" ? ` size="${p.size}"` : ""}${p.clickable ? " clickable" : ""}${p.deletable ? " onDelete={() => {}}" : ""} />\n`;
        break;
      case "Button": {
        const attrs = [];
        attrs.push(`variant="${p.variant}"`);
        if (p.color !== "primary") attrs.push(`color="${p.color}"`);
        if (p.size !== "medium") attrs.push(`size="${p.size}"`);
        if (p.fullWidth) attrs.push("fullWidth");
        if (p.disabled) attrs.push("disabled");
        code += `        <Button ${attrs.join(" ")}>${p.label}</Button>\n`;
        break;
      }
      case "IconButton":
        code += `        <IconButton color="${p.icon}"${p.size !== "medium" ? ` size="${p.size}"` : ""}${p.disabled ? " disabled" : ""}>\n          {/* Add icon here */}\n        </IconButton>\n`;
        break;
      case "Fab":
        code += `        <Fab color="${p.color}"${p.size !== "medium" ? ` size="${p.size}"` : ""}>\n          <AddIcon />\n        </Fab>\n`;
        break;
      case "LinearProgress":
        code += `        <LinearProgress${p.variant !== "indeterminate" ? ` variant="${p.variant}" value={${p.value}}` : ""} color="${p.color}" />\n`;
        break;
      case "CircularProgress":
        code += `        <CircularProgress${p.variant !== "indeterminate" ? ` variant="${p.variant}" value={${p.value}}` : ""} color="${p.color}" size={${p.size}} />\n`;
        break;
      case "Paper":
        code += `        <Paper${p.variant !== "elevation" ? ` variant="${p.variant}"` : ` elevation={${p.elevation}}`} sx={{ p: ${p.padding} }}>\n          {/* Content here */}\n        </Paper>\n`;
        break;
      case "Box":
        code += `        <Box sx={{ height: ${p.height} }} />\n`;
        break;
    }

    code += `      </Grid>\n`;
  });

  code += `    </Grid>\n  );\n}\n`;
  return code;
}

// ─── Main Component ─────────────────────────────────────────────────────────
export default function ComponentDev() {
  const [canvasItems, setCanvasItems] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [showCode, setShowCode] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState(
    Object.fromEntries(COMPONENT_PALETTE.map(c => [c.category, true]))
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: "canvas" });

  const selectedItem = canvasItems.find(i => i.id === selectedId);

  function handleDragEnd(event) {
    const { active, over } = event;
    if (!active) return;

    // Dragging from palette to canvas
    if (active.data.current?.fromPalette) {
      const { componentType, defaults } = active.data.current;
      const newItem = {
        id: uuidv4(),
        type: componentType,
        gridSize: 6,
        props: { ...defaults },
      };
      setCanvasItems(prev => [...prev, newItem]);
      setSelectedId(newItem.id);
      return;
    }

    // Reorder within canvas
    if (over && active.id !== over.id) {
      setCanvasItems(prev => {
        const oldIndex = prev.findIndex(i => i.id === active.id);
        const newIndex = prev.findIndex(i => i.id === over.id);
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  }

  function handleDelete(id) {
    setCanvasItems(prev => prev.filter(i => i.id !== id));
    if (selectedId === id) setSelectedId(null);
  }

  function handleDuplicate() {
    if (!selectedItem) return;
    const dup = { ...selectedItem, id: uuidv4(), props: { ...selectedItem.props } };
    setCanvasItems(prev => {
      const idx = prev.findIndex(i => i.id === selectedItem.id);
      const next = [...prev];
      next.splice(idx + 1, 0, dup);
      return next;
    });
    setSelectedId(dup.id);
  }

  function handlePropsChange(id, newProps) {
    setCanvasItems(prev => prev.map(i => i.id === id ? { ...i, props: newProps } : i));
  }

  function handleGridChange(id, size) {
    setCanvasItems(prev => prev.map(i => i.id === id ? { ...i, gridSize: size } : i));
  }

  function handleClearCanvas() {
    setCanvasItems([]);
    setSelectedId(null);
  }

  function toggleCategory(cat) {
    setExpandedCategories(prev => ({ ...prev, [cat]: !prev[cat] }));
  }

  const generatedCode = generateMuiCode(canvasItems);

  function handleCopyCode() {
    copyToClipboard(generatedCode);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  }

  function handleDownloadCode() {
    const blob = new Blob([generatedCode], { type: "text/javascript" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "GeneratedForm.jsx";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex h-full">
        {/* Left: Component Palette */}
        <div className="w-56 border-r border-gray-200 bg-gray-50 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-gray-200 bg-white">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
              <Paintbrush className="w-4 h-4 text-blue-600" /> Components
            </h3>
            <p className="text-[10px] text-gray-400 mt-0.5">Drag onto canvas</p>
          </div>
          <div className="flex-1 overflow-auto p-2 space-y-2">
            {COMPONENT_PALETTE.map(cat => (
              <div key={cat.category}>
                <button
                  onClick={() => toggleCategory(cat.category)}
                  className="flex items-center gap-1 w-full text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider py-1 px-1 hover:text-gray-700"
                >
                  {expandedCategories[cat.category] ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  {cat.category}
                </button>
                {expandedCategories[cat.category] && (
                  <div className="space-y-1 ml-1">
                    {cat.items.map(item => (
                      <PaletteItem key={item.type} item={item} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Center: Canvas */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Toolbar */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 bg-white">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-gray-800">Canvas</h2>
              <span className="text-[10px] text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                {canvasItems.length} component{canvasItems.length !== 1 ? "s" : ""}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {selectedItem && (
                <button onClick={handleDuplicate} className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">
                  <Copy className="w-3 h-3" /> Duplicate
                </button>
              )}
              <button onClick={handleClearCanvas} disabled={!canvasItems.length} className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-600 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-40">
                <RotateCcw className="w-3 h-3" /> Clear
              </button>
              <button
                onClick={() => setShowCode(!showCode)}
                disabled={!canvasItems.length}
                className={`flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors disabled:opacity-40 ${showCode ? "bg-blue-600 text-white border-blue-600" : "bg-white text-blue-600 border-blue-300 hover:bg-blue-50"}`}
              >
                {showCode ? <Eye className="w-3 h-3" /> : <Code className="w-3 h-3" />}
                {showCode ? "Preview" : "View Code"}
              </button>
            </div>
          </div>

          {/* Canvas area or Code view */}
          {showCode ? (
            <div className="flex-1 overflow-auto bg-gray-900 relative">
              <div className="absolute top-3 right-3 flex gap-2 z-10">
                <button onClick={handleCopyCode} className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-gray-700 text-gray-200 rounded-lg hover:bg-gray-600">
                  {codeCopied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                  {codeCopied ? "Copied!" : "Copy"}
                </button>
                <button onClick={handleDownloadCode} className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-gray-700 text-gray-200 rounded-lg hover:bg-gray-600">
                  <Download className="w-3 h-3" /> Download
                </button>
              </div>
              <pre className="p-5 text-sm text-emerald-300 font-mono whitespace-pre overflow-auto">{generatedCode}</pre>
            </div>
          ) : (
            <div
              ref={setDropRef}
              onClick={() => setSelectedId(null)}
              className={`flex-1 overflow-auto p-6 transition-colors ${isOver ? "bg-blue-50/50" : "bg-gray-100/50"}`}
            >
              {canvasItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-400">
                  <Plus className="w-12 h-12 mb-3 text-gray-300" />
                  <p className="text-sm font-medium">Drag components here</p>
                  <p className="text-xs mt-1">Build your MUI form layout</p>
                </div>
              ) : (
                <div className="max-w-5xl mx-auto">
                  {/* 12-col grid indicator */}
                  <div className="grid grid-cols-12 gap-1 mb-3">
                    {Array.from({ length: 12 }, (_, i) => (
                      <div key={i} className="h-1 bg-gray-200 rounded" />
                    ))}
                  </div>
                  <SortableContext items={canvasItems.map(i => i.id)} strategy={verticalListSortingStrategy}>
                    <div className="grid grid-cols-12 gap-3">
                      {canvasItems.map(item => (
                        <CanvasItem
                          key={item.id}
                          item={item}
                          isSelected={item.id === selectedId}
                          onSelect={setSelectedId}
                          onDelete={handleDelete}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Properties Panel */}
        <div className="w-64 border-l border-gray-200 bg-white flex flex-col overflow-hidden">
          <div className="p-3 border-b border-gray-200">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-purple-600" /> Properties
            </h3>
          </div>
          <div className="flex-1 overflow-auto p-3">
            <PropertiesPanel
              item={selectedItem}
              onChange={handlePropsChange}
              onGridChange={handleGridChange}
            />
          </div>
        </div>
      </div>
    </DndContext>
  );
}
