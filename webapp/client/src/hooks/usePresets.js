import { useState, useEffect, useCallback } from "react";

const DEFAULT_PRESETS = {
  "MJHS Templates": [
    "100000499", "100000461", "100000567", "100000669", "100000670",
    "100000671", "100000668", "100000740", "100000464", "100000476",
    "100000508", "100000447", "100000359", "100000664", "100000666",
    "100000746", "100000017", "100000739",
  ],
  "VNA Templates": [
    "100000476", "100000017", "100000464", "100000856", "100000573",
    "100000520", "100000521", "100000500", "100000499", "100000488",
    "100000498", "100000527", "100000539", "100000324", "100000487",
    "100000348", "100000463", "100000461", "100000489", "100000485",
    "100000577", "100000450", "100000451", "100000586", "100000447",
    "100000508",
  ],
  "Hospice Templates": [
    "100000582", "100000012", "100000013", "100000378", "100000016",
    "100000854", "100000828", "100000452", "100000025", "100000714",
    "100000391", "100000603", "100000033",
  ],
};

const STORAGE_KEY = "mongoop_presets";

function loadPresets() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return DEFAULT_PRESETS;
}

function persistPresets(presets) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
}

// Shared hook — any component using this reads/writes the same localStorage key
export default function usePresets() {
  const [presets, setPresetsState] = useState(loadPresets);

  // Sync across tabs / components remounting
  useEffect(() => {
    function onStorage(e) {
      if (e.key === STORAGE_KEY && e.newValue) {
        try { setPresetsState(JSON.parse(e.newValue)); } catch {}
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setPresets = useCallback((updater) => {
    setPresetsState(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      persistPresets(next);
      return next;
    });
  }, []);

  const createPreset = useCallback((name, idList) => {
    if (!name || !idList.length) return;
    setPresets(prev => ({ ...prev, [name]: idList }));
  }, [setPresets]);

  const deletePreset = useCallback((name) => {
    setPresets(prev => {
      const copy = { ...prev };
      delete copy[name];
      return copy;
    });
  }, [setPresets]);

  const renamePreset = useCallback((oldName, newName) => {
    if (!newName || newName === oldName) return;
    setPresets(prev => {
      const copy = {};
      Object.entries(prev).forEach(([k, v]) => {
        copy[k === oldName ? newName : k] = v;
      });
      return copy;
    });
  }, [setPresets]);

  const overwritePreset = useCallback((name, idList) => {
    if (!idList.length) return;
    setPresets(prev => ({ ...prev, [name]: idList }));
  }, [setPresets]);

  const resetDefaults = useCallback(() => {
    setPresets(DEFAULT_PRESETS);
  }, [setPresets]);

  return {
    presets,
    presetNames: Object.keys(presets),
    createPreset,
    deletePreset,
    renamePreset,
    overwritePreset,
    resetDefaults,
  };
}
