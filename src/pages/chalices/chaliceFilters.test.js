import { describe, expect, it } from "vitest";
import { rewardMatches } from "./chaliceFilters";

const dungeon = (category, description) => ({ category, description, glyph: "x" });

describe("chalice reward filters", () => {
  it("finds weapons by keyword", () => {
    expect(rewardMatches("uncanny", dungeon("equipment", "L1: Uncanny Saw Cleaver"))).toBe(true);
    expect(rewardMatches("lost", dungeon("equipment", "L2: Lost Kirkhammer"))).toBe(true);
    expect(rewardMatches("lost", dungeon("equipment", "L2: Lostrum"))).toBe(false);
  });
  it("treats the Blood Gem category as a gem reward", () => {
    expect(rewardMatches("gems", dungeon("bloodgems", "Radials | L1"))).toBe(true);
    expect(rewardMatches("gems", dungeon("farming", "Blood Echoes Farm"))).toBe(false);
  });
  it("finds echoes and materials", () => {
    expect(rewardMatches("echoes", dungeon("farming", "Blood Echoes Farm"))).toBe(true);
    expect(
      rewardMatches("materials", dungeon("farming", "Blood Stone Chunk & Blood Rock Farm")),
    ).toBe(true);
  });
});
