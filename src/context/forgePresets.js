// Personal Gem/Rune Forge presets: stored in localStorage, exported and
// imported as JSON. Used by ItemsProvider through useUserForgePresets().
import { useState } from "react";

const USER_FORGE_PRESETS_STORAGE_KEY = "bloodborne-save-editor.personal-forge-presets.v2";
const LEGACY_USER_GEM_PRESETS_STORAGE_KEY = "bloodborne-save-editor.user-gem-presets.v1";
const LEGACY_USER_RUNE_PRESETS_STORAGE_KEY = "bloodborne-save-editor.user-rune-presets.v1";
const NO_EFFECT_ID = 4294967295;
const USER_FORGE_PRESET_LIMIT = 60;

const VALID_FORGE_SHAPES = {
  Gem: ["Radial", "Triangle", "Waning", "Circle", "Droplet"],
  Rune: ["-", "Oath"],
};

function normalizePersonalForgePreset(preset = {}) {
  const sourceType =
    String(preset.sourceType ?? preset.forgeType ?? "Gem").toLowerCase() === "rune"
      ? "Rune"
      : "Gem";
  const fallbackName = `Custom Forge ${sourceType}`;
  const requestedName = String(preset.name ?? preset.info?.name ?? fallbackName).trim();
  const effects = Array.isArray(preset.effects)
    ? preset.effects.slice(0, 6).map((effect) => {
        // Imported files may hold [id, label] pairs or bare ids.
        const [id, label] = Array.isArray(effect) ? effect : [effect, undefined];
        return [
          Number.isInteger(Number(id)) && Number(id) >= 0 ? Number(id) : NO_EFFECT_ID,
          typeof label === "string" && label.trim() ? label : "No Effect",
        ];
      })
    : [];

  while (effects.length < 6) effects.push([NO_EFFECT_ID, "No Effect"]);

  return {
    id:
      typeof preset.id === "string" && preset.id.trim()
        ? preset.id
        : (globalThis.crypto?.randomUUID?.() ??
          `forge-preset-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    name: (requestedName || fallbackName).slice(0, 60),
    sourceType,
    shape: VALID_FORGE_SHAPES[sourceType].includes(String(preset.shape ?? "").trim())
      ? String(preset.shape).trim()
      : VALID_FORGE_SHAPES[sourceType][0],
    effects,
    info: {
      name: String(preset.info?.name ?? requestedName ?? fallbackName).slice(0, 80),
      effect: String(preset.info?.effect ?? effects[0][1] ?? "No Effect").slice(0, 140),
      rating: Number.isFinite(Number(preset.info?.rating)) ? Number(preset.info.rating) : 0,
      level: Number.isFinite(Number(preset.info?.level)) ? Number(preset.info.level) : 0,
      note: String(
        preset.info?.note ?? "Personal Forge preset shared by Gem Forge and Rune Forge.",
      ).slice(0, 240),
    },
    createdAt: typeof preset.createdAt === "string" ? preset.createdAt : new Date().toISOString(),
  };
}

function readStoredPresets(storageKey) {
  try {
    const saved = globalThis.localStorage?.getItem(storageKey);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadPersonalForgePresets() {
  // Version 2 uses a single collection. The two previous collections are included once
  // during loading, so existing saved Gem and Rune presets remain available immediately.
  const stored = [
    ...readStoredPresets(USER_FORGE_PRESETS_STORAGE_KEY),
    ...readStoredPresets(LEGACY_USER_GEM_PRESETS_STORAGE_KEY).map((preset) => ({
      ...preset,
      sourceType: preset.sourceType ?? "Gem",
    })),
    ...readStoredPresets(LEGACY_USER_RUNE_PRESETS_STORAGE_KEY).map((preset) => ({
      ...preset,
      sourceType: preset.sourceType ?? "Rune",
    })),
  ];
  const seenIds = new Set();

  return stored
    .map(normalizePersonalForgePreset)
    .filter((preset) => {
      if (seenIds.has(preset.id)) return false;
      seenIds.add(preset.id);
      return true;
    })
    .slice(0, USER_FORGE_PRESET_LIMIT);
}

function persistPersonalForgePresets(presets) {
  try {
    globalThis.localStorage?.setItem(USER_FORGE_PRESETS_STORAGE_KEY, JSON.stringify(presets));
  } catch (error) {
    console.warn("Unable to persist personal Forge presets.", error);
  }
}

export function useUserForgePresets() {
  const [userForgePresets, setUserForgePresets] = useState(loadPersonalForgePresets);

  function saveUserForgePreset(preset) {
    const normalized = normalizePersonalForgePreset(preset);
    setUserForgePresets((current) => {
      const next = [normalized, ...current.filter((entry) => entry.id !== normalized.id)].slice(
        0,
        USER_FORGE_PRESET_LIMIT,
      );
      persistPersonalForgePresets(next);
      return next;
    });
    return normalized;
  }

  function deleteUserForgePreset(id) {
    setUserForgePresets((current) => {
      const next = current.filter((entry) => entry.id !== id);
      persistPersonalForgePresets(next);
      return next;
    });
  }

  function duplicateUserForgePreset(id) {
    const source = userForgePresets.find((preset) => preset.id === id);
    if (!source) return null;
    return saveUserForgePreset({
      ...source,
      id: undefined,
      name: `${source.name} Copy`.slice(0, 60),
      createdAt: new Date().toISOString(),
    });
  }

  function exportUserForgePresets() {
    return {
      schemaVersion: 1,
      kind: "bloodborne-save-editor-enhanced-forge-presets",
      exportedAt: new Date().toISOString(),
      presets: userForgePresets,
    };
  }

  function importUserForgePresets(payload) {
    const rawPresets = Array.isArray(payload) ? payload : payload?.presets;
    if (!Array.isArray(rawPresets)) {
      throw new Error("The selected file does not contain a preset list.");
    }

    const imported = rawPresets
      .filter((preset) => preset && typeof preset === "object")
      .slice(0, USER_FORGE_PRESET_LIMIT)
      .map((preset) =>
        normalizePersonalForgePreset({
          ...preset,
          id: undefined,
          createdAt: new Date().toISOString(),
        }),
      )
      // A preset without any real effect cannot be applied.
      .filter((preset) => preset.effects.some(([id]) => id !== NO_EFFECT_ID));
    // Computed from the current list, not inside the state updater: React may
    // run the updater later, which made the import report 0 presets.
    const signature = (preset) =>
      `${preset.sourceType}|${preset.shape}|${preset.name}|${JSON.stringify(preset.effects)}`;
    const existingSignatures = new Set(userForgePresets.map(signature));
    const uniqueImported = imported.filter((preset) => {
      const key = signature(preset);
      if (existingSignatures.has(key)) return false;
      existingSignatures.add(key);
      return true;
    });
    const importedCount = Math.min(
      uniqueImported.length,
      Math.max(0, USER_FORGE_PRESET_LIMIT - userForgePresets.length),
    );
    if (importedCount > 0) {
      const next = [...uniqueImported.slice(0, importedCount), ...userForgePresets];
      persistPersonalForgePresets(next);
      setUserForgePresets(next);
    }
    return importedCount;
  }

  return {
    userForgePresets,
    saveUserForgePreset,
    deleteUserForgePreset,
    duplicateUserForgePreset,
    exportUserForgePresets,
    importUserForgePresets,
  };
}
