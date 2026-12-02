// Every page of the editor opens with the fixture save, without script
// errors or untranslated keys, in English and in French.
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { mockData, openEditor, rawKeys } from "./fixtures.mjs";

for (const language of ["en", "fr"]) {
  test(`every page renders (${language})`, async ({ page }) => {
    const errors = await openEditor(page, language);
    const links = page.locator(".sidebar__nav a");
    const count = await links.count();
    expect(count).toBeGreaterThanOrEqual(9);
    for (let index = 0; index < count; index += 1) {
      await links.nth(index).click();
      await page.waitForTimeout(400);
      expect(await rawKeys(page), `page ${index}`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

test("bulk actions: tabs, Gem slots and import selection", async ({ page }) => {
  const errors = await openEditor(page);
  await page.getByRole("button", { name: "Bulk actions" }).click();
  const tabs = page.locator(".bulk-dialog__tabs button");
  await expect(tabs).toHaveCount(5);

  await tabs.nth(2).click();
  await page.locator(".bulk-dialog select").nth(1).selectOption("5");
  await page.locator(".bulk-dialog__footer .control-button--primary").click();
  const calls = await page.evaluate(() => window.__MOCK_CALLS__);
  const open = calls.find(([name]) => name === "open_all_weapon_slots");
  expect(open?.[1]).toMatchObject({ shape: "Radial", count: 5, isStorage: false });

  await tabs.nth(4).click();
  await page.evaluate(() => {
    window.__SAVE_PATH__ = "/tmp/inventory.json";
  });
  await page.locator(".bulk-dialog__inline button").first().click();
  const written = await page.evaluate(() => window.__WRITTEN__?.contents);
  expect(JSON.parse(written).format).toBe("bloodborne-save-editor.container.v2");
  expect(errors).toEqual([]);
});

test("tools: Gem finder lists the Gems of the save", async ({ page }) => {
  const errors = await openEditor(page);
  await page.locator(".sidebar__nav a", { hasText: "Tools" }).click();
  await page.locator(".tools-workspace .bulk-dialog__tabs button").nth(1).click();
  await expect(page.locator(".gem-finder__table tbody tr").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("custom effect lists: library, cut effects and experimental add", async ({ page }) => {
  const library = [{ id: "a", value: 165624, name: "Phys rank 24", kind: "Gem", status: "works" }];
  const errors = await openEditor(page, "en", {
    "bloodborne-save-editor.custom-effects.v1": JSON.stringify(library),
    "bloodborne-save-editor.effect-list-source.v1": "custom",
  });
  await page.locator(".sidebar__nav a", { hasText: "Inventory" }).first().click();
  await page.getByRole("button", { name: "Add an item" }).click();
  await page.locator('.inventory-dialog__controls [aria-label="Catalog"]').first().click();
  await page.locator('[role="option"]', { hasText: "Blood Gems" }).click();
  await expect(page.locator(".direct-upgrade-builder__source .dark-select__trigger")).toContainText(
    "Custom",
  );

  const first = page.locator(".direct-upgrade-builder__effects .select-search input").first();
  await first.click();
  const menu = page.locator(".select-search__menu");
  await expect(menu).toContainText("★ Phys rank 24");
  await expect(menu).toContainText("✂ Unknown blood damage parameter");
  await menu.getByText("★ Phys rank 24").click();

  await page.locator(".inventory-dialog__card--add button", { hasText: /^Add/ }).last().click();
  const calls = await page.evaluate(() => window.__MOCK_CALLS__);
  const add = calls.find(([name]) => name === "add_direct_upgrade");
  expect(add?.[1]).toMatchObject({ upgradeType: "Gem", experimental: true });
  expect(add?.[1].effectIds[0]).toBe(165624);
  expect(errors).toEqual([]);
});

test("recent saves can be removed one by one", async ({ page }) => {
  const errors = await openEditor(page, "en", {
    "bloodborne-save-editor.recent-files.v1": JSON.stringify([
      { path: "D:/a/userdata0001", name: "userdata0001", openedAt: 2 },
      { path: "D:/a/userdata0002", name: "userdata0002", openedAt: 1 },
    ]),
  });
  await page.locator(".file-menu__trigger").click();
  const before = await page.locator(".file-menu__recent").count();
  await page.getByRole("button", { name: "Remove userdata0002 from the list" }).click();
  await expect(page.locator(".file-menu__recent")).toHaveCount(before - 1);
  await expect(page.locator(".file-menu__panel")).toContainText("userdata0001");
  await expect(page.locator(".file-menu__panel")).not.toContainText("userdata0002");
  expect(errors).toEqual([]);
});

test("chalice altars: catalogue, glyph check, crash guard and assignment", async ({ page }) => {
  const errors = await openEditor(page, "en");
  await page.locator(".sidebar__nav a", { hasText: "Chalices" }).click();
  await expect(page.locator(".altar-card")).toHaveCount(6);
  await expect(page.locator(".altar-card").nth(4)).toContainText("cummmfpk");

  await page.locator(".chalices__glyph input").fill("not-a-glyph");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.locator(".chalices__detail")).toContainText("is not in the catalogue");
  await page.locator(".chalices__glyph input").fill("8i29rqz3");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.locator(".chalices__detail-glyph")).toHaveText("8i29rqz3");
  await page.getByRole("button", { name: "Put on altar 1" }).click();
  await expect(page.locator(".altar-card").first()).toContainText("8i29rqz3");

  // Reported crashes stay hidden, and need an explicit confirmation.
  await expect(page.getByRole("button", { name: "Reported crashes" })).toHaveCount(0);
  await page
    .locator(".chalices__check", { hasText: "Show reported crashes" })
    .locator("input")
    .check();
  await page.getByRole("button", { name: "Reported crashes" }).click();
  await page.locator(".chalices__row").first().click();
  await expect(page.getByRole("button", { name: "Put on altar 1" })).toBeDisabled();
  await page.locator(".chalices__crash input").check();
  await expect(page.getByRole("button", { name: "Put on altar 1" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("shortcuts: bulk actions touch tested entries only", async ({ page }) => {
  const errors = await openEditor(page, "en");
  await page.locator(".sidebar__nav a", { hasText: "Shortcuts" }).click();
  await expect(page.locator(".shortcuts__area")).toHaveCount(14);
  await page.getByRole("button", { name: "Lock the tested ones" }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  const calls = await page.evaluate(() => window.__MOCK_CALLS__);
  const set = calls.filter(([name]) => name === "set_shortcuts").at(-1);
  const tested = await page.evaluate(() =>
    window.__MOCK_DATA__.world.shortcuts.filter((s) => s.verified).map((s) => s.eventFlag),
  );
  expect(set[1].changes.length).toBeGreaterThan(0);
  for (const change of set[1].changes) {
    expect(tested).toContain(change.eventFlag);
    expect(change.open).toBe(false);
  }
  expect(errors).toEqual([]);
});

test("hex editor: regions, search, write and jump from the inventory", async ({ page }) => {
  const errors = await openEditor(page, "en");
  await page.locator('[role="listbox"]').focus();
  await page.keyboard.press("ArrowDown");
  await page.getByRole("button", { name: "View bytes" }).click();
  await expect(page.locator(".hex__detail")).toContainText("Inventory");

  await page.locator(".hex__search input").fill("46 41 43 45");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator(".hex__detail")).toContainText("Found at");
  await page.locator(".hex__write input").fill("zz");
  await page.getByRole("button", { name: "Write", exact: true }).click();
  await expect(page.locator(".hex__detail")).toContainText("two hex digits");
  await page.locator(".hex__write input").fill("47");
  await page.getByRole("button", { name: "Write", exact: true }).click();
  await expect(page.locator(".hex__detail")).toContainText("1 byte(s) written");
  expect(errors).toEqual([]);
});

test("Forge presets keep custom effects", async ({ page }) => {
  const library = [{ id: "a", value: 165624, name: "Phys rank 24", kind: "Gem", status: "works" }];
  const errors = await openEditor(page, "en", {
    "bloodborne-save-editor.custom-effects.v1": JSON.stringify(library),
    "bloodborne-save-editor.effect-list-source.v1": "both",
  });
  await page.getByRole("button", { name: "Blood Gems", exact: true }).click();
  await page.locator('[role="listbox"]').focus();
  await page.keyboard.press("ArrowDown");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const first = page.locator(".upgrade-editor .select-search input").nth(1);
  await first.click();
  await first.fill("Phys rank 24");
  await page.locator(".select-search__menu").getByText("★ Phys rank 24").click();
  await page.locator(".upgrade-editor__preset-save input").fill("Custom test");
  await page.getByRole("button", { name: "Save as preset" }).click();
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("bloodborne-save-editor.personal-forge-presets.v2")),
  );
  expect(stored[0].effects[0][0]).toBe(165624);
  // Reset the first effect, then reload the preset from the Forge.
  await page.getByRole("button", { name: /Gem Forge/ }).click();
  await page.getByRole("button", { name: /My presets/ }).click();
  await page.getByRole("button", { name: "Load into draft" }).first().click();
  await page.waitForTimeout(300);
  const values = await page
    .locator(".upgrade-editor .select-search input")
    .evaluateAll((inputs) => inputs.map((input) => input.value));
  expect(values[1]).toContain("Phys rank 24");
  expect(errors).toEqual([]);
});

test("hex editor: the wheel over the bytes does not scroll the page", async ({ page }) => {
  const errors = await openEditor(page, "en");
  await page.locator(".sidebar__nav a", { hasText: "Hex editor" }).click();
  await page.locator(".hex__grid").hover();
  await page.waitForTimeout(200);
  const shell = page.locator(".page-shell");
  const before = await shell.evaluate((element) => element.scrollTop);
  const firstRow = await page.locator(".hex__row .hex__offset").nth(1).textContent();
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(200);
  expect(await shell.evaluate((element) => element.scrollTop)).toBe(before);
  expect(await page.locator(".hex__row .hex__offset").nth(1).textContent()).not.toBe(firstRow);
  expect(errors).toEqual([]);
});

test("shortcut map: markers toggle the draft", async ({ page }) => {
  const errors = await openEditor(page, "en");
  await page.locator(".sidebar__nav a", { hasText: "Shortcuts" }).click();
  await page.locator(".shortcuts__area-title").first().click();
  await expect(page.locator(".shortcut-map__marker").first()).toBeVisible();
  await page.locator(".shortcut-map__marker").first().click();
  await expect(page.locator(".shortcut-map__marker.is-changed")).toHaveCount(1);
  await page.locator(".shortcut-map__close").click();
  await expect(page.locator(".shortcuts__actions")).toContainText("1 change(s) to confirm");
  expect(errors).toEqual([]);
});

test("NPC quests: flags are read, writing needs the unlock", async ({ page }) => {
  const errors = await openEditor(page, "en");
  await page.locator(".sidebar__nav a", { hasText: "NPCs" }).click();
  await expect(page.locator(".npc-quests__npc")).toHaveCount(24);
  await expect(page.locator(".npc-quests__flag input").first()).toBeDisabled();
  await page.locator(".npc-quests__unlock input").check();
  await page.locator(".npc-quests__flag input").first().click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  const calls = await page.evaluate(() => window.__MOCK_CALLS__);
  const set = calls.filter(([name]) => name === "set_event_flags").at(-1);
  expect(set[1].changes).toHaveLength(1);
  expect(set[1].changes[0].flag).toBe(1360);
  expect(errors).toEqual([]);
});

test("research catalogue: every family can be added, with a risk note", async ({ page }) => {
  const errors = await openEditor(page, "en");
  const openResearch = async () => {
    await page.getByRole("button", { name: "Add an item" }).click();
    await page.locator(".inventory-dialog__controls .dark-select__trigger").first().click();
    await expect(page.locator('[role="option"]', { hasText: "Research" })).toHaveText("Research");
    await page.locator('[role="option"]', { hasText: "Research" }).click();
  };
  await openResearch();
  const dialog = page.locator("#replaceScreen");
  await expect(dialog).toContainText("The hair and body parts were tested in game");
  await expect(dialog).not.toContainText(/untested|not tested/i);
  await expect(dialog.locator(".exp-badge, .chalices__crash")).toHaveCount(0);
  await expect(page.locator("#confirmReplace")).toBeDisabled();
  // Styles shared with the Chalices page must load without opening it first.
  const chip = await page
    .locator(".chalices__chip")
    .first()
    .evaluate((element) => getComputedStyle(element).borderTopStyle);
  expect(chip).toBe("solid");
  await page.locator(".research-catalog__row").first().click();
  await page.locator("#confirmReplace").click();

  // One entry of each family: items, Roaming weapons, hair and body parts.
  for (const family of ["Roaming", "Hair"]) {
    await openResearch();
    await page.locator(".chalices__chip", { hasText: family }).click();
    await page.locator(".research-catalog__row").first().click();
    await page.locator("#confirmReplace").click();
    await expect(page.locator("#replaceScreen")).toHaveCount(0);
  }
  const calls = await page.evaluate(() => window.__MOCK_CALLS__);
  expect(calls.find(([name]) => name === "add_item")?.[1]).toMatchObject({ id: 800 });
  const equipment = calls
    .filter(([name]) => name === "add_direct_equipment")
    .map(([, args]) => args);
  expect(equipment.map((args) => args.isArmor)).toEqual([false, true]);
  expect(errors).toEqual([]);
});

test("character slots: actions follow the selected slot", async ({ page }) => {
  const errors = await openEditor(page, "en");
  const sidebar = page.locator(".sidebar__nav");
  await expect(sidebar.locator("a", { hasText: "Shortcuts" })).toContainText("β");
  await expect(sidebar.locator("a", { hasText: "Character copy" })).not.toContainText("β");
  await sidebar.locator("a", { hasText: "Character copy" }).click();
  await expect(page.locator(".slots__info a")).toHaveAttribute("href", "https://garlicsaves.com/");
  await page.getByRole("button", { name: "Choose userdata0010…" }).click();
  const slot = (n) => page.locator(".slots__slot").nth(n);
  const actions = page.locator(".slots__actions");
  await expect(page.locator(".slots__slot")).toHaveCount(10);
  await expect(slot(1)).toContainText("Level 120");
  await expect(slot(4)).toBeDisabled();

  // Empty slot: only the copy.
  await slot(5).click();
  await expect(actions.getByRole("button")).toHaveCount(1);
  await actions.getByRole("button", { name: "Copy to slot 5" }).click();
  await expect(page.locator(".slots-page")).toContainText("Copied to slot 5");
  let calls = await page.evaluate(() => window.__MOCK_CALLS__);
  expect(calls.find(([name]) => name === "copy_character_slot")?.[1]).toMatchObject({ target: 5 });

  // Occupied slots: information, move and delete, never the copy.
  await slot(0).click();
  await expect(actions.getByRole("button", { name: /Copy/ })).toHaveCount(0);
  await expect(actions.getByRole("button", { name: "Move" })).toBeDisabled();
  await expect(actions.getByRole("button", { name: "Delete" })).toBeDisabled();
  await expect(actions).toContainText("This is the open character");
  await slot(2).click();
  await expect(actions.getByRole("button", { name: "Information" })).toBeDisabled();
  await expect(actions.getByRole("button", { name: "Move" })).toBeDisabled();
  await expect(actions.getByRole("button", { name: "Delete" })).toBeEnabled();

  await slot(1).click();
  await actions.getByRole("button", { name: "Information" }).click();
  const info = page.locator(".slot-info");
  await expect(info.locator(".slot-info__tiles")).toContainText("30");
  await expect(info.locator(".slot-info__group").first()).toBeVisible();
  // Items show their picture, or "?" for cut content without one.
  await info.locator(".slot-info__group summary").first().click();
  await expect(
    info.locator(".slot-info__items li").first().locator(".slot-info__thumb"),
  ).toBeVisible();
  // Each progression counter opens its list.
  const counter = (name) => info.locator(".slot-info__counter", { hasText: name });
  await counter("Bosses defeated").click();
  await expect(counter("Bosses defeated")).toHaveAttribute("aria-expanded", "true");
  await expect(info.locator(".slot-info__list li").first()).toContainText(/Dead|Alive/);
  await counter("Shortcuts open").click();
  await expect(info.locator(".slot-info__areas h4").first()).toBeVisible();
  await counter("Chalice altars used").click();
  await expect(info.locator(".slot-info__list li")).toHaveCount(6);
  await counter("NPC quest flags set").click();
  await expect(info.locator(".slot-info__list [role=progressbar]").first()).toBeVisible();
  await info.getByRole("button", { name: "Close" }).click();
  await expect(info).toHaveCount(0);

  // Edit sits between Move and Delete and opens another editor window.
  await expect(actions.getByRole("button")).toHaveText(["Information", "Move", "Edit", "Delete"]);
  await expect(actions.locator(".exp-badge")).toHaveCount(0);
  await actions.getByRole("button", { name: "Edit" }).click();
  await expect(page.locator(".slots-page")).toContainText(
    "userdata0001 opened in a new editor window",
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => window.__MOCK_CALLS__.find(([name]) => name === "open_character_slot")?.[1],
      ),
    )
    .toMatchObject({ slot: 1 });

  await actions.getByRole("button", { name: "Move" }).click();
  await expect(slot(3)).toBeDisabled();
  await slot(6).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Move" }).click();
  await expect(page.locator(".slots-page")).toContainText("Moved to slot 6");
  await expect(slot(1)).toContainText("Empty");
  await expect(slot(6)).toContainText("Second");

  await slot(3).click();
  await actions.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.locator(".slots-page")).toContainText("Slot 3 emptied. Character file kept");
  calls = await page.evaluate(() => window.__MOCK_CALLS__);
  expect(calls.find(([name]) => name === "move_character_slot")?.[1]).toMatchObject({
    from: 1,
    to: 6,
  });
  expect(calls.find(([name]) => name === "delete_character_slot")?.[1]).toMatchObject({
    slot: 3,
  });
  expect(errors).toEqual([]);
});

test("a second editor window opens the save it was given", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(
    `window.__MOCK_DATA__ = ${JSON.stringify(mockData())};
     window.__STARTUP_SAVE__ = "/saves/userdata0001";
     ${fs.readFileSync(new URL("./tauri-mock.js", import.meta.url), "utf8")}`,
  );
  await page.goto("/");
  // No file dialog: the save is loaded on its Inventory right away.
  await expect(page.locator(".sidebar__nav a").first()).toBeVisible();
  await expect(page.locator(".filters")).toBeVisible();
  const calls = await page.evaluate(() => window.__MOCK_CALLS__);
  expect(calls.find(([name]) => name === "make_save")?.[1]).toMatchObject({
    path: "/saves/userdata0001",
  });
  expect(calls.some(([name]) => name === "plugin:dialog|open")).toBe(false);
  expect(errors).toEqual([]);
});

test("Gems screen: changing a slot shape keeps the new shape", async ({ page }) => {
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  const errors = await openEditor(page, "en");
  await page.locator('.filters-button[aria-label="Right-hand weapons"]').click();
  await page.locator('[role="listbox"] canvas').first().click();
  await page.getByRole("button", { name: "Gems", exact: true }).click();
  const trigger = page.locator(".shape-selector__trigger").first();
  const before = await trigger.locator("img").getAttribute("src");
  await trigger.click();
  await page.locator(".shape-selector button:not(.shape-selector__trigger)").nth(2).click();
  await expect(trigger.locator("img")).not.toHaveAttribute("src", before);
  const calls = await page.evaluate(() => window.__MOCK_CALLS__);
  expect(calls.some(([name]) => name === "edit_slot")).toBe(true);
  expect(consoleErrors.filter((text) => text.includes("slot shape"))).toEqual([]);
  expect(errors).toEqual([]);
});

test("the All list keeps the category order of the buttons", async ({ page }) => {
  const errors = await openEditor(page, "en");
  const save = mockData().make_save;
  const first = save.inventory.articles.Consumable[0].info.item_name;
  await expect(page.locator('[role="listbox"] [role="option"]').first()).toHaveAccessibleName(
    new RegExp(first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
  expect(errors).toEqual([]);
});
