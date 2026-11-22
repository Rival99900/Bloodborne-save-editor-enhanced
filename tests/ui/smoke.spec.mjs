// Every page of the editor opens with the fixture save, without script
// errors or untranslated keys, in English and in French.
import { expect, test } from "@playwright/test";
import { openEditor, rawKeys } from "./fixtures.mjs";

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
