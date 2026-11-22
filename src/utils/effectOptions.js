// Effect lists of the Gem/Rune editors: the game catalogue, the custom list
// (personal library + cut effects) or both, merged in number order so a
// custom entry sits next to the game effects of the same family.

/** Library entry -> option shaped like a catalogue entry. */
export function customEffectOption(entry, statusLabel) {
  const label = `★ ${entry.name}${entry.observed ? ` (${entry.observed})` : ""}`;
  return {
    value: String(entry.value),
    label,
    sourceLabel: entry.name,
    name: "Custom effect",
    rating: 0,
    level: 0,
    note: entry.notes,
    origin: "custom",
    status: entry.status,
    searchTerms: [entry.name, entry.observed, entry.notes, String(entry.value), statusLabel].filter(
      Boolean,
    ),
  };
}

/** Cut effect (already localised by useCatalogs) -> option with its mark. */
export function cutEffectOption(entry) {
  return { ...entry, label: `✂ ${entry.label}`, origin: "cut" };
}

/**
 * @param {object} lists
 * @param {Array} lists.game     catalogue options (value = number as text)
 * @param {Array} lists.custom   personal library entries (customEffects)
 * @param {Array} lists.cut      cut effects from useCatalogs
 * @param {"game"|"custom"|"both"} source
 */
export function buildEffectOptions({
  game = [],
  custom = [],
  cut = [],
  source = "game",
  statusLabel,
}) {
  if (source === "game") return game;
  const known = new Set(game.map((option) => Number(option.value)));
  const extra = [
    ...custom.map((entry) => customEffectOption(entry, statusLabel?.(entry.status))),
    ...cut.map(cutEffectOption),
  ].filter((option, index, all) => {
    // One option per number: library first, then cut, never a game number twice.
    const value = Number(option.value);
    if (source === "both" && known.has(value)) return false;
    return all.findIndex((other) => Number(other.value) === value) === index;
  });
  if (source === "custom") return extra.sort((a, b) => Number(a.value) - Number(b.value));
  return [...game, ...extra].sort((a, b) => Number(a.value) - Number(b.value));
}

/** True when a number is outside the game catalogue (sent as "experimental"). */
export function isOutsideCatalogue(value, gameIds) {
  const number = Number(value);
  return number !== 4294967295 && !gameIds.has(number);
}

/** Effects of an upgrade that are not in the game catalogue (to add to the library). */
// One entry per number: a Gem can carry the same effect in several slots.
export function unlistedEffects(effects = [], gameIds) {
  const seen = new Set();
  return effects
    .filter(([value]) => isOutsideCatalogue(value, gameIds))
    .map(([value, label]) => ({ value: Number(value), label }))
    .filter((entry) => !seen.has(entry.value) && seen.add(entry.value));
}
