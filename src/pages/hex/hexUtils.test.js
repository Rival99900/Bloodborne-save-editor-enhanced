import { describe, expect, it } from "vitest";
import { formatOffset, parseOffset, parsePattern, regionAt } from "./hexUtils";

describe("byte editor helpers", () => {
  it("parses offsets", () => {
    expect(parseOffset("0x10")).toBe(16);
    expect(parseOffset("10h")).toBe(16);
    expect(parseOffset("16")).toBe(16);
    expect(parseOffset("-1")).toBe(null);
    expect(parseOffset("zz")).toBe(null);
    expect(formatOffset(255)).toBe("0x0000FF");
  });
  it("parses hex and text patterns", () => {
    expect(parsePattern("40 F0 ff ff")).toEqual([0x40, 0xf0, 0xff, 0xff]);
    expect(parsePattern("40F0")).toEqual([0x40, 0xf0]);
    expect(parsePattern("4")).toBe(null);
    expect(parsePattern("GG")).toBe(null);
    expect(parsePattern("FACE", "text")).toEqual([70, 65, 67, 69]);
    expect(parsePattern("", "text")).toBe(null);
  });
  it("picks the most specific region", () => {
    const regions = [
      { key: "flags", start: 100, length: 1000 },
      { key: "altar", start: 300, length: 124 },
    ];
    expect(regionAt(regions, 320).key).toBe("altar");
    expect(regionAt(regions, 150).key).toBe("flags");
    expect(regionAt(regions, 50)).toBe(null);
  });
});
