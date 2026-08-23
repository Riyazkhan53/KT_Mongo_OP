import React, { useState } from "react";
import { Plus, Save, Trash2, Pencil, X, Check } from "lucide-react";

export default function PresetManager({
  presets,
  presetNames,
  activePreset,
  currentIdCount,
  onApply,
  onCreate,
  onOverwrite,
  onRename,
  onDelete,
  onReset,
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [newPresetName, setNewPresetName] = useState("");
  const [editingPreset, setEditingPreset] = useState(null);
  const [editName, setEditName] = useState("");

  function handleCreate() {
    const name = newPresetName.trim();
    if (!name || !currentIdCount) return;
    onCreate(name);
    setNewPresetName("");
    setShowCreate(false);
  }

  function handleRename(oldName) {
    const newName = editName.trim();
    if (!newName || newName === oldName) {
      setEditingPreset(null);
      return;
    }
    onRename(oldName, newName);
    setEditingPreset(null);
  }

  return (
    <div className="mb-5 bg-white rounded-xl border border-gray-200 shadow-sm p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Preset Groups</p>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors"
          >
            <Plus className="w-3 h-3" /> New Preset
          </button>
          <button
            onClick={onReset}
            className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-gray-50 text-gray-500 hover:bg-gray-100 border border-gray-200 transition-colors"
          >
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Create new preset inline */}
      {showCreate && (
        <div className="flex items-center gap-2 mb-3 p-3 bg-emerald-50/50 rounded-lg border border-emerald-100">
          <input
            type="text"
            value={newPresetName}
            onChange={e => setNewPresetName(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleCreate()}
            placeholder="Preset name..."
            autoFocus
            className="flex-1 px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
          <span className="text-[11px] text-gray-400">{currentIdCount} IDs from textarea</span>
          <button
            onClick={handleCreate}
            disabled={!newPresetName.trim() || !currentIdCount}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <Save className="w-3 h-3" /> Save
          </button>
          <button
            onClick={() => { setShowCreate(false); setNewPresetName(""); }}
            className="p-1.5 text-gray-400 hover:text-gray-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Preset pills */}
      <div className="flex flex-wrap gap-2">
        {presetNames.map(name => (
          <div
            key={name}
            className={`group flex items-center gap-1 rounded-full border transition-colors ${
              activePreset === name
                ? "bg-indigo-100 border-indigo-300"
                : "bg-indigo-50 border-indigo-200 hover:bg-indigo-100"
            }`}
          >
            {editingPreset === name ? (
              <div className="flex items-center gap-1 px-2 py-1">
                <input
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") handleRename(name);
                    if (e.key === "Escape") setEditingPreset(null);
                  }}
                  autoFocus
                  className="w-28 px-1.5 py-0.5 text-[11px] border border-gray-300 rounded focus:ring-1 focus:ring-indigo-500 outline-none"
                />
                <button onClick={() => handleRename(name)} className="p-0.5 text-emerald-600 hover:text-emerald-800">
                  <Check className="w-3 h-3" />
                </button>
                <button onClick={() => setEditingPreset(null)} className="p-0.5 text-gray-400 hover:text-gray-600">
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <>
                <button
                  onClick={() => onApply(name)}
                  className="px-3 py-1.5 text-xs font-medium text-indigo-700"
                >
                  {name} ({presets[name].length})
                </button>
                <div className="hidden group-hover:flex items-center gap-0.5 pr-1.5">
                  <button
                    onClick={() => onOverwrite(name)}
                    title="Overwrite with current IDs"
                    className="p-0.5 text-indigo-400 hover:text-indigo-700"
                  >
                    <Save className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => { setEditingPreset(name); setEditName(name); }}
                    title="Rename"
                    className="p-0.5 text-indigo-400 hover:text-indigo-700"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => onDelete(name)}
                    title="Delete"
                    className="p-0.5 text-red-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
        {presetNames.length === 0 && (
          <span className="text-xs text-gray-400">No presets. Click "New Preset" to create one.</span>
        )}
      </div>
    </div>
  );
}
