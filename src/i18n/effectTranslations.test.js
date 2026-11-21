import { describe, expect, it } from "vitest";
import { localizeEffectText, tagEffectTranslations } from "./effectTranslations";

const fr = tagEffectTranslations(
  {
    "Physical ATK UP +0.3%": "Attaque physique : +0.3%",
    "Add slashing ATK": "Ajout ATK tranchante",
  },
  "fr",
);

describe("localizeEffectText", () => {
  it("translates catalogue labels as before", () => {
    expect(localizeEffectText(fr, "Physical ATK UP +0.3%")).toBe("Attaque physique : +0.3%");
  });
  it("translates the beyond-catalogue suffix and the base name", () => {
    expect(localizeEffectText(fr, "Physical ATK UP (rank 24, beyond the catalogue)")).toBe(
      "Attaque physique (rang 24, hors catalogue)",
    );
  });
  it("translates the cut effect suffixes", () => {
    expect(localizeEffectText(fr, "Add slashing ATK (cut effect, tier 1 rank 1)")).toBe(
      "Ajout ATK tranchante (effet coupé, niveau 1 rang 1)",
    );
    expect(localizeEffectText(fr, "Blood damage reduction (cut effect, level 2)")).toBe(
      "Blood damage reduction (effet coupé, niveau 2)",
    );
  });
  it("keeps English when the language is unknown", () => {
    expect(localizeEffectText({}, "Physical ATK UP (rank 24, beyond the catalogue)")).toBe(
      "Physical ATK UP (rank 24, beyond the catalogue)",
    );
  });
});
