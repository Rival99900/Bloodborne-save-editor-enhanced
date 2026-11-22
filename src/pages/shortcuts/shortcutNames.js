// Shortcut names come from the game's map objects ("Door · Entrance",
// "Lever · 02"). The kind is translated; the object part is kept as in the
// game files, so it can be found in the research notes.
export const AREA_KEYS = {
  "Byrgenwerth / Lecture Building": "byrgenwerth",
  Cainhurst: "cainhurst",
  "Cathedral Ward": "cathedralWard",
  "Central Yharnam": "centralYharnam",
  "Fishing Hamlet": "fishingHamlet",
  "Forbidden Woods": "forbiddenWoods",
  "Hemwick Charnel Lane": "hemwick",
  "Hunter’s Nightmare": "huntersNightmare",
  "Nightmare Frontier": "nightmareFrontier",
  "Nightmare of Mensis": "mensis",
  "Old Yharnam": "oldYharnam",
  "Research Hall": "researchHall",
  "Upper Cathedral Ward": "upperCathedral",
  "Yahar’gul": "yahargul",
};

export const areaKey = (area) => `shortcuts.areas.${AREA_KEYS[area] ?? "other"}`;

export function shortcutLabel(shortcut, t) {
  const [kind, ...rest] = shortcut.name.split(" · ");
  const detail = rest.join(" · ");
  if (kind === "Door") return `${t("shortcuts.kinds.door")} · ${detail}`;
  if (kind === "Lever") return `${t("shortcuts.kinds.lever")} · ${detail}`;
  const flag = /^Flag (\d+)$/.exec(shortcut.name);
  if (flag) return t("shortcuts.kinds.flag", { flag: flag[1] });
  return `${t("shortcuts.kinds.object")} · ${shortcut.name}`;
}
