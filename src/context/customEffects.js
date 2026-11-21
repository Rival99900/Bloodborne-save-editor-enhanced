// Personal library of Gem and Rune effect numbers (Gem Forge / Rune Forge):
// numbers outside the game catalogue (unknown, cut or found in a save) with a
// name, the value seen in game and a test status. Kept in localStorage,
// exported and imported as JSON.
import { useCallback, useState } from "react";

const STORAGE_KEY = "bloodborne-save-editor.custom-effects.v1";
const SOURCE_KEY = "bloodborne-save-editor.effect-list-source.v1";
export const CUSTOM_EFFECT_LIMIT = 300;
export const CUSTOM_EFFECT_STATUSES = ["untested", "works", "noEffect", "crash"];
export const CUSTOM_EFFECT_KINDS = ["Gem", "Rune"];
export const EFFECT_LIST_SOURCES = ["game", "custom", "both"];
const EXPORT_KIND = "bloodborne-save-editor-enhanced-custom-effects";
const NO_EFFECT_ID = 4294967295;

/** "165624", "0x000286F8" or "286F8h" -> 165624; null when not a valid number. */
export function parseEffectNumber(input) {
  const text = String(input ?? "").trim();
  if (!text) return null;
  const hex = text.match(/^(?:0x([0-9a-f]+)|([0-9a-f]+)h)$/i);
  const value = hex
    ? Number.parseInt(hex[1] ?? hex[2], 16)
    : /^\d+$/.test(text)
      ? Number(text)
      : NaN;
  if (!Number.isSafeInteger(value) || value <= 0 || value >= NO_EFFECT_ID) return null;
  return value;
}

const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `effect-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function normalizeCustomEffect(entry = {}) {
  const value = parseEffectNumber(entry.value);
  if (value === null) return null;
  const clean = (text, max) => (typeof text === "string" ? text.trim().slice(0, max) : "");
  return {
    id: typeof entry.id === "string" && entry.id ? entry.id : newId(),
    value,
    name: clean(entry.name, 80) || `Effect ${value}`,
    observed: clean(entry.observed, 80),
    kind: CUSTOM_EFFECT_KINDS.includes(entry.kind) ? entry.kind : "Gem",
    status: CUSTOM_EFFECT_STATUSES.includes(entry.status) ? entry.status : "untested",
    notes: clean(entry.notes, 400),
  };
}

function load() {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.map(normalizeCustomEffect).filter(Boolean).slice(0, CUSTOM_EFFECT_LIMIT)
      : [];
  } catch {
    return [];
  }
}

function persist(entries) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (error) {
    console.warn("Unable to keep the custom effects.", error);
  }
}

function loadSource() {
  try {
    const saved = globalThis.localStorage?.getItem(SOURCE_KEY);
    return EFFECT_LIST_SOURCES.includes(saved) ? saved : "game";
  } catch {
    return "game";
  }
}

/** Merges imported entries: same number and kind = the imported one wins. */
export function mergeCustomEffects(current, imported) {
  const key = (entry) => `${entry.kind}|${entry.value}`;
  const byKey = new Map(current.map((entry) => [key(entry), entry]));
  let added = 0;
  for (const entry of imported) {
    if (!byKey.has(key(entry))) added += 1;
    byKey.set(key(entry), { ...entry, id: byKey.get(key(entry))?.id ?? entry.id });
  }
  return { entries: [...byKey.values()].slice(0, CUSTOM_EFFECT_LIMIT), added };
}

export function useCustomEffects() {
  const [customEffects, setCustomEffects] = useState(load);
  const [effectListSource, setSource] = useState(loadSource);

  const update = useCallback((next) => {
    persist(next);
    setCustomEffects(next);
  }, []);

  function saveCustomEffect(entry) {
    const normalized = normalizeCustomEffect(entry);
    if (!normalized) throw new Error("invalidNumber");
    const others = customEffects.filter(
      (item) =>
        item.id !== normalized.id &&
        !(item.kind === normalized.kind && item.value === normalized.value),
    );
    update([normalized, ...others].slice(0, CUSTOM_EFFECT_LIMIT));
    return normalized;
  }

  function deleteCustomEffect(id) {
    update(customEffects.filter((entry) => entry.id !== id));
  }

  function exportCustomEffects() {
    return {
      schemaVersion: 1,
      kind: EXPORT_KIND,
      exportedAt: new Date().toISOString(),
      effects: customEffects,
    };
  }

  /** Returns the number of new entries; throws Error("format") on a foreign file. */
  function importCustomEffects(payload) {
    const raw = Array.isArray(payload)
      ? payload
      : payload?.kind === EXPORT_KIND
        ? payload.effects
        : null;
    if (!Array.isArray(raw)) throw new Error("format");
    const imported = raw
      .map((entry) => normalizeCustomEffect({ ...entry, id: undefined }))
      .filter(Boolean);
    const { entries, added } = mergeCustomEffects(customEffects, imported);
    update(entries);
    return added;
  }

  function setEffectListSource(source) {
    if (!EFFECT_LIST_SOURCES.includes(source)) return;
    setSource(source);
    try {
      globalThis.localStorage?.setItem(SOURCE_KEY, source);
    } catch {
      // The choice simply lasts for this session.
    }
  }

  return {
    customEffects,
    saveCustomEffect,
    deleteCustomEffect,
    exportCustomEffects,
    importCustomEffects,
    effectListSource,
    setEffectListSource,
  };
}
