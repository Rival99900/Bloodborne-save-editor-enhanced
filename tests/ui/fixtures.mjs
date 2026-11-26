// Loads the mock data (fixture save + catalogues from src-tauri/resources)
// and opens the editor with the fake backend.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const resources = path.join(here, "../../src-tauri/resources");
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

export function mockData() {
  const upgrades = readJson(path.join(resources, "upgrades.json"));
  return {
    make_save: readJson(path.join(here, "fixtures/save.json")),
    return_weapons: readJson(path.join(resources, "weapons.json")),
    return_armors: readJson(path.join(resources, "armors.json")),
    return_items: readJson(path.join(resources, "items.json")),
    return_gem_effects: upgrades.gemEffects,
    return_rune_effects: upgrades.runeEffects,
    bloodborne_patch_catalog: readJson(path.join(here, "fixtures/bloodborne_patch_catalog.json")),
    get_capacity_summary: {
      inventory_free: 1900,
      storage_free: 1900,
      gems_free: 40,
      runes_free: 40,
      shared_upgrade_pool: true,
    },
    get_direct_upgrade_capacity: true,
    return_cut_effects: {
      231156: {
        name: "Cut effect",
        effect: "Unknown blood damage parameter (cut effect, tier 1 rank 56)",
        rating: 0,
        level: 0,
        note: "",
      },
    },
    add_direct_upgrade: { save: readJson(path.join(here, "fixtures/save.json")) },
    world: readJson(path.join(here, "fixtures/world.json")),
  };
}

const mock = fs.readFileSync(path.join(here, "tauri-mock.js"), "utf8");
const data = JSON.stringify(mockData());

/** Opens the editor in `language` with the fixture save loaded. */
export async function openEditor(page, language = "en", storage = {}) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(
    `window.__MOCK_DATA__ = ${data};
     localStorage.setItem("bloodborne-save-editor.language.v1", ${JSON.stringify(language)});
     for (const [key, value] of Object.entries(${JSON.stringify(storage)})) localStorage.setItem(key, value);
     ${mock}`,
  );
  await page.goto("/");
  await page.click("#openSave");
  await page.locator(".sidebar__nav a").first().waitFor();
  await page.waitForTimeout(800);
  return errors;
}

/** Leaf texts that look like untranslated keys (`bulk.tab.items`). */
export async function rawKeys(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("body *")]
      // Raw bytes shown as ASCII are data and links show their address, not text of the interface.
      .filter(
        (element) =>
          element.children.length === 0 &&
          element.offsetParent &&
          !element.closest(".hex__ascii, a[href^='http']"),
      )
      .map((element) => element.textContent.trim())
      .filter(
        (text) =>
          /^[a-z][a-zA-Z0-9]*\.[a-zA-Z0-9.]+$/.test(text) &&
          !/\.(csv|json|gif|webp)$/.test(text) &&
          !/^v\d/.test(text),
      ),
  );
}
