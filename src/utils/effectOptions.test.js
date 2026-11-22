import { describe, expect, it } from "vitest";
import { buildEffectOptions, isOutsideCatalogue, unlistedEffects } from "./effectOptions";
import {
  mergeCustomEffects,
  normalizeCustomEffect,
  parseEffectNumber,
} from "../context/customEffects";

const game = [
  { value: "165620", label: "Physical ATK UP +27.2%" },
  { value: "165621", label: "Physical ATK UP +28%" },
];
const custom = [
  { value: 165624, name: "Phys rank 24", observed: "+30%", status: "works", kind: "Gem" },
];
const cut = [
  { value: "165620", label: "dup" },
  { value: "231156", label: "Unknown blood damage parameter" },
];

describe("buildEffectOptions", () => {
  it("returns the game list untouched", () => {
    expect(buildEffectOptions({ game, custom, cut, source: "game" })).toBe(game);
  });
  it("returns only custom and cut entries, sorted", () => {
    const options = buildEffectOptions({ game, custom, cut, source: "custom" });
    expect(options.map((option) => option.value)).toEqual(["165620", "165624", "231156"]);
    expect(options[1].label).toBe("★ Phys rank 24 (+30%)");
    expect(options[2].label.startsWith("✂ ")).toBe(true);
  });
  it("merges without duplicating a game number", () => {
    const options = buildEffectOptions({ game, custom, cut, source: "both" });
    expect(options.map((option) => option.value)).toEqual(["165620", "165621", "165624", "231156"]);
  });
});

describe("catalogue checks", () => {
  const ids = new Set(game.map((option) => Number(option.value)));
  it("ignores the empty slot", () => {
    expect(isOutsideCatalogue(4294967295, ids)).toBe(false);
    expect(isOutsideCatalogue(165624, ids)).toBe(true);
  });
  it("lists unlisted effects of an upgrade", () => {
    expect(
      unlistedEffects(
        [
          [165620, "a"],
          [165624, "b"],
          [165624, "b"],
          [4294967295, "-"],
        ],
        ids,
      ),
    ).toEqual([{ value: 165624, label: "b" }]);
  });
});

describe("custom effect library", () => {
  it("parses decimal and hexadecimal numbers", () => {
    expect(parseEffectNumber("165624")).toBe(165624);
    expect(parseEffectNumber("0x000286F8")).toBe(165624);
    expect(parseEffectNumber("286F8h")).toBe(165624);
    expect(parseEffectNumber("abc")).toBe(null);
    expect(parseEffectNumber("0")).toBe(null);
  });
  it("normalizes unknown statuses and kinds", () => {
    const entry = normalizeCustomEffect({ value: "0x386F4", name: "x", status: "??", kind: "??" });
    expect(entry.value).toBe(231156);
    expect(entry.status).toBe("untested");
    expect(entry.kind).toBe("Gem");
  });
  it("merges imports without duplicates", () => {
    const current = [normalizeCustomEffect({ value: 1, name: "a" })];
    const result = mergeCustomEffects(
      current,
      [
        { value: 1, name: "b" },
        { value: 2, name: "c" },
      ].map(normalizeCustomEffect),
    );
    expect(result.added).toBe(1);
  });
});
