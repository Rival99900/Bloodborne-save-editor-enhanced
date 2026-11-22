// Reward filters of the chalice catalogue. Descriptions are community notes in
// English, so a reward is recognised by keywords (and the Blood Gem category).
export const REWARDS = ["uncanny", "lost", "gems", "echoes", "materials"];

const PATTERNS = {
  uncanny: /uncanny/i,
  lost: /\blost\b/i,
  echoes: /\becho/i,
  materials: /blood ?stone|blood ?rock|chunk|coldblood|ritual/i,
};

export function rewardMatches(reward, dungeon) {
  if (reward === "gems")
    return dungeon.category === "bloodgems" || /\bgems?\b/i.test(dungeon.description);
  return PATTERNS[reward]?.test(dungeon.description) ?? true;
}

const FAVORITES_KEY = "bloodborne-save-editor.chalice-favorites.v1";

export function readFavorites() {
  try {
    const value = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((entry) => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

export function writeFavorites(list) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(list.slice(0, 500)));
  } catch {
    // Favorites are a convenience; they are simply not remembered.
  }
}
