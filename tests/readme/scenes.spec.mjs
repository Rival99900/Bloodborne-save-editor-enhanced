// Scenes of the README animations (assets/<name>.webp). Run with
// `npm run readme:record` (all) or add `-g <name>` for one scene.
import { test } from "@playwright/test";
import fs from "node:fs";
import { mockData } from "../ui/fixtures.mjs";
import { cursorScript, point, startRecording, type } from "./recorder.mjs";

const mock = fs.readFileSync(new URL("../ui/tauri-mock.js", import.meta.url), "utf8");
const demo = fs.readFileSync(new URL("./demo-mock.js", import.meta.url), "utf8");
const data = JSON.stringify(mockData());

/** Opens the editor with the fixture save, then starts recording. */
async function open(page, language = "en", storage = {}) {
  await page.addInitScript(
    `window.__MOCK_DATA__ = ${data};
     localStorage.setItem("bloodborne-save-editor.language.v1", ${JSON.stringify(language)});
     for (const [key, value] of Object.entries(${JSON.stringify(storage)})) localStorage.setItem(key, value);
     ${mock}
     ${demo}
     ${cursorScript}`,
  );
  await page.goto("/");
  await page.click("#openSave");
  await page.locator(".sidebar__nav a").first().waitFor();
  // Start once the Inventory is drawn, without the loading screen.
  await page.locator('[role="listbox"] canvas').first().waitFor();
  await page
    .locator(".operation-state")
    .waitFor({ state: "detached" })
    .catch(() => {});
  await page.mouse.move(700, 380);
  await page.waitForTimeout(1200);
  return startRecording(page);
}

const nav = (page, href) => page.locator(`.sidebar__nav a[href="${href}"]`);
const button = (page, name) => page.getByRole("button", { name, exact: true });
const filter = (page, name) => page.locator(`.filters-button[aria-label="${name}"]`);
const item = (page, index) => page.locator('[role="listbox"] canvas').nth(index);
const wait = (page, ms = 900) => page.waitForTimeout(ms);

test("overview", async ({ page }) => {
  const rec = await open(page);
  for (const href of ["/storage", "/stats", "/character", "/bosses", "/chalices", "/tools", "/"]) {
    await point(page, nav(page, href));
    await wait(page, 1100);
  }
  await rec.save("overview");
});

test("itemAmount", async ({ page }) => {
  const rec = await open(page);
  await point(page, filter(page, "Consumables"));
  await wait(page, 600);
  await point(page, item(page, 1));
  await wait(page, 500);
  const amount = page.locator("#item-quantity");
  await point(page, amount);
  await amount.fill("");
  await amount.pressSequentially("20", { delay: 120 });
  await point(page, page.locator(".editQuantity").first().locator("button"));
  await wait(page, 1500);
  await rec.save("itemAmount");
});

test("addItems", async ({ page }) => {
  const rec = await open(page);
  await point(page, button(page, "Add an item"));
  await wait(page, 700);
  await type(page, page.getByPlaceholder("Search items"), "Blood Vial");
  await wait(page, 700);
  await point(page, page.locator(".inventory-dialog canvas").first());
  await wait(page, 600);
  await point(page, page.locator(".inventory-dialog button", { hasText: /^Add/ }).last());
  await wait(page, 1500);
  await rec.save("addItems");
});

test("transform", async ({ page }) => {
  const rec = await open(page);
  await point(page, filter(page, "Right-hand weapons"));
  await wait(page, 600);
  await point(page, item(page, 0));
  await point(page, button(page, "Replace item"));
  await wait(page, 700);
  await type(page, page.locator(".catalog-picker__search input"), "Ludwig");
  await wait(page, 800);
  await point(page, page.locator(".catalog-picker__results canvas").first());
  await wait(page, 600);
  await point(page, page.locator(".replace-dialog__actions button").last());
  await wait(page, 1500);
  await rec.save("transform");
});

test("addFavorites", async ({ page }) => {
  const rec = await open(page);
  await point(page, filter(page, "Consumables"));
  await point(page, item(page, 2));
  await point(page, button(page, "Add to favorites"));
  await wait(page, 600);
  await point(page, item(page, 4));
  await point(page, button(page, "Add to favorites"));
  await wait(page, 600);
  await point(page, button(page, "Favorites only"));
  await wait(page, 1200);
  await point(page, button(page, "Favorites only"));
  await type(page, page.locator("#inventory-search"), "Blood");
  await wait(page, 1500);
  await rec.save("addFavorites");
});

test("bulkActions", async ({ page }) => {
  const rec = await open(page);
  await point(page, button(page, "Bulk actions"));
  await wait(page, 900);
  const tabs = page.locator(".bulk-dialog__tabs button");
  for (let index = 1; index < 5; index += 1) {
    await point(page, tabs.nth(index));
    await wait(page, 1100);
  }
  await point(page, tabs.nth(0));
  await wait(page, 1000);
  await rec.save("bulkActions");
});

test("editGemsRunes", async ({ page }) => {
  const rec = await open(page);
  await point(page, filter(page, "Blood Gems"));
  await point(page, item(page, 0));
  await point(page, button(page, "Edit"));
  await wait(page, 900);
  const effect = page.locator(".upgrade-editor .select-search input").nth(1);
  await type(page, effect, "Physical");
  await wait(page, 700);
  await point(page, page.locator('.select-search__menu [style*="cursor: pointer"]').nth(3));
  await wait(page, 1500);
  await rec.save("editGemsRunes");
});

test("gemRuneForge", async ({ page }) => {
  const rec = await open(page);
  await point(page, filter(page, "Blood Gems"));
  await point(page, item(page, 0));
  await point(page, button(page, "Edit"));
  await wait(page, 700);
  await point(page, page.getByRole("button", { name: /Gem Forge/ }));
  await wait(page, 900);
  await point(page, page.getByRole("button", { name: "Load into draft" }).nth(2));
  await wait(page, 1800);
  await rec.save("gemRuneForge");
});

test("gemSlots", async ({ page }) => {
  const rec = await open(page);
  await point(page, filter(page, "Right-hand weapons"));
  await point(page, item(page, 0));
  await point(page, button(page, "Gems"));
  await wait(page, 1200);
  await point(page, page.locator(".shape-selector__trigger").first());
  await wait(page, 700);
  await point(page, page.locator(".shape-selector button:not(.shape-selector__trigger)").nth(2));
  await wait(page, 1800);
  await rec.save("gemSlots");
});

test("stats", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/stats"));
  await wait(page, 700);
  for (const [name, value] of [
    ["Vitality", "50"],
    ["Strength", "40"],
    ["Bloodtinge", "45"],
  ]) {
    await type(page, page.locator(`#stat-${name}`), value);
  }
  await point(page, button(page, "Recalculate level and HP"));
  await wait(page, 900);
  await point(page, button(page, "Confirm"));
  await wait(page, 1500);
  await rec.save("stats");
});

test("character", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/character"));
  await wait(page, 700);
  for (const [id, value] of [
    ["#stat-Echoes", "999999"],
    ["#stat-Insight", "99"],
  ]) {
    await type(page, page.locator(id), value);
  }
  await point(page, page.getByRole("button", { name: /^Origin/ }).first());
  await wait(page, 600);
  await point(page, page.locator('[role="option"]').nth(3));
  await wait(page, 600);
  await point(page, button(page, "Confirm"));
  await wait(page, 1500);
  await rec.save("character");
});

test("teleport", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/character"));
  await wait(page, 600);
  const teleport = page.getByRole("button", { name: /^Teleport/ }).first();
  await point(page, teleport);
  await wait(page, 600);
  await point(page, page.locator('[role="option"]').nth(5));
  await wait(page, 700);
  const lamps = page.locator(".lamp-control input[type=checkbox], .lamps input[type=checkbox]");
  if (await lamps.count()) {
    await point(page, lamps.nth(2));
    await point(page, lamps.nth(3));
  }
  await point(page, button(page, "Confirm"));
  await wait(page, 1500);
  await rec.save("teleport");
});

test("bosses", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/bosses"));
  await wait(page, 700);
  for (const index of [0, 3]) {
    await point(page, page.locator(".dark-select__trigger").nth(index));
    await wait(page, 500);
    await point(page, page.locator('[role="option"]', { hasText: "Alive" }));
    await wait(page, 900);
  }
  await rec.save("bosses");
});

test("flags", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/flags"));
  await wait(page, 700);
  await point(page, page.locator(".flag-card__details-button").first());
  await wait(page, 1300);
  await point(page, page.locator(".flag-card__details-button").first());
  await point(page, page.locator(".flag-card button", { hasText: "Apply" }).first());
  await wait(page, 900);
  await point(page, page.getByRole("alertdialog").getByRole("button", { name: "Apply" }));
  await wait(page, 1500);
  await rec.save("flags");
});

test("npcs", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/npcs"));
  await wait(page, 900);
  await point(page, page.locator(".npc-quests__unlock input"));
  await wait(page, 500);
  await point(page, page.locator(".npc-quests__flag input").first());
  await point(page, page.locator(".npc-quests__flag input").nth(1));
  await wait(page, 500);
  await point(page, button(page, "Confirm"));
  await wait(page, 1500);
  await rec.save("npcs");
});

test("tools", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/tools"));
  await wait(page, 1200);
  const tabs = page.locator(".tools-workspace .bulk-dialog__tabs button");
  await point(page, tabs.nth(1));
  await wait(page, 1400);
  await point(page, tabs.nth(2));
  await wait(page, 1400);
  await rec.save("tools");
});

test("patch", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/patches"));
  await wait(page, 900);
  const title = page.locator("main select").first();
  await point(page, title, { click: false });
  await title.selectOption("CUSA00900");
  await wait(page, 900);
  const boxes = page.locator("main input[type=checkbox]");
  for (const index of [0, 1, 2]) await point(page, boxes.nth(index));
  await wait(page, 600);
  const preview = page.getByRole("button", { name: /Preview/ });
  if (await preview.count()) await point(page, preview.first());
  await wait(page, 1800);
  await rec.save("patch");
});

test("changelog", async ({ page }) => {
  const rec = await open(page);
  await point(page, filter(page, "Consumables"));
  for (const [index, value] of [
    [1, "15"],
    [2, "20"],
  ]) {
    await point(page, item(page, index));
    await type(page, page.locator("#item-quantity"), value);
    await point(page, page.locator(".editQuantity").first().locator("button"));
    await wait(page, 600);
  }
  await point(page, page.locator(".control-button--history"));
  await wait(page, 2200);
  await rec.save("changelog");
});

test("language", async ({ page }) => {
  const rec = await open(page);
  for (const language of ["Français", "Deutsch", "Español", "Русский", "English"]) {
    await point(page, page.locator(".language-picker__trigger"));
    await wait(page, 500);
    await point(page, page.locator('[role="option"]', { hasText: language }).first());
    await wait(page, 1100);
  }
  await rec.save("language");
});

test("chalices", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/chalices"));
  await wait(page, 800);
  await type(page, page.getByPlaceholder("Search a glyph or a reward"), "Isz");
  await wait(page, 700);
  await point(page, page.locator(".chalices__row").first());
  await wait(page, 800);
  await point(page, button(page, "Put on altar 1"));
  await wait(page, 1500);
  await rec.save("chalices");
});

test("shortcuts", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/shortcuts"));
  await wait(page, 800);
  await point(page, page.locator(".shortcuts__area-title").first());
  await wait(page, 1200);
  const markers = page.locator(".shortcut-map__marker");
  await point(page, markers.first());
  await wait(page, 600);
  if ((await markers.count()) > 1) await point(page, markers.nth(1));
  await wait(page, 800);
  await point(page, page.locator(".shortcut-map__close"));
  await wait(page, 600);
  await point(page, button(page, "Confirm"));
  await wait(page, 1500);
  await rec.save("shortcuts");
});

test("hexEditor", async ({ page }) => {
  const rec = await open(page);
  await point(page, filter(page, "Consumables"));
  await point(page, item(page, 0));
  await point(page, button(page, "View bytes"));
  await wait(page, 1200);
  await type(page, page.locator(".hex__search input"), "46 41 43 45");
  await point(page, button(page, "Next"));
  await wait(page, 900);
  await point(page, page.locator(".hex__grid"), { click: false });
  for (let step = 0; step < 4; step += 1) {
    await page.mouse.wheel(0, 240);
    await wait(page, 350);
  }
  await wait(page, 1200);
  await rec.save("hexEditor");
});

test("research", async ({ page }) => {
  const rec = await open(page);
  await point(page, button(page, "Add an item"));
  await wait(page, 600);
  await point(page, page.locator(".inventory-dialog__controls .dark-select__trigger").first());
  await wait(page, 500);
  await point(page, page.locator('[role="option"]', { hasText: "Research" }));
  await wait(page, 900);
  await point(page, page.locator(".research-catalog__row").nth(2));
  await wait(page, 700);
  await point(page, page.locator(".chalices__chip").nth(2));
  await wait(page, 800);
  await point(page, page.locator(".research-catalog__row").nth(1));
  await wait(page, 600);
  await point(page, page.locator("#confirmReplace"));
  await wait(page, 1500);
  await rec.save("research");
});

test("characterSlots", async ({ page }) => {
  const rec = await open(page);
  await point(page, nav(page, "/slots"));
  await wait(page, 700);
  await point(page, page.locator(".slots__panel button"));
  await wait(page, 800);
  const slot = (index) => page.locator(".slots__slot").nth(index);
  await point(page, slot(5));
  await wait(page, 700);
  await point(page, slot(1));
  await wait(page, 600);
  await point(page, button(page, "Information"));
  await wait(page, 900);
  const info = page.locator(".slot-info");
  await point(page, info.locator(".slot-info__group summary").first());
  await wait(page, 900);
  await point(page, info.locator(".slot-info__counter").first());
  await wait(page, 1200);
  await point(page, info.locator(".slot-info__counter").nth(2));
  await wait(page, 1300);
  await point(page, info.getByRole("button", { name: "Close" }));
  await wait(page, 500);
  await point(page, button(page, "Edit"));
  await wait(page, 1500);
  await rec.save("characterSlots");
});
