import { describe, expect, it } from "vitest";
import table from "../../../src-tauri/resources/shortcuts.json";
import { AREA_KEYS, areaKey, shortcutLabel } from "./shortcutNames";

const t = (key, values = {}) => `${key}${values.flag ? `:${values.flag}` : ""}`;

describe("shortcut names", () => {
  it("knows every area of the table", () => {
    for (const shortcut of table.shortcuts) {
      expect(AREA_KEYS[shortcut.area], shortcut.area).toBeTruthy();
    }
    expect(areaKey("Somewhere")).toBe("shortcuts.areas.other");
  });
  it("translates the kind and keeps the object name", () => {
    expect(shortcutLabel({ name: "Door · Entrance" }, t)).toBe("shortcuts.kinds.door · Entrance");
    expect(shortcutLabel({ name: "Lever · 02" }, t)).toBe("shortcuts.kinds.lever · 02");
    expect(shortcutLabel({ name: "Flag 12409453" }, t)).toBe("shortcuts.kinds.flag:12409453");
    expect(shortcutLabel({ name: "o282000 / o280001_0000" }, t)).toBe(
      "shortcuts.kinds.object · o282000 / o280001_0000",
    );
  });
});
