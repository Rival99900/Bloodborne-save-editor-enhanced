// Every backend command called by the interface is registered in lib.rs, so a
// typo in a command name fails the build instead of the running application.
import assert from "node:assert/strict";
import fs from "node:fs";

export default async function commands({ sourceFiles }) {
  const lib = fs.readFileSync("src-tauri/src/lib.rs", "utf8");
  const handler = lib.slice(lib.indexOf("generate_handler!["));
  const registered = new Set(
    [...handler.matchAll(/commands::\w+::(\w+)/g)].map((match) => match[1]),
  );
  assert(registered.size > 50, "the command list of lib.rs was not found");

  const called = new Map();
  const patterns = [
    // invoke("name", …)
    /invoke\(\s*["'`]([a-z0-9_]+)["'`]/g,
    // runBulk(label, "name", …) in BulkActions
    /runBulk\([^,]+,\s*["'`]([a-z0-9_]+)["'`]/g,
    // runSlotCommand("name", …) in Character copy
    /runSlotCommand\(\s*["'`]([a-z0-9_]+)["'`]/g,
  ];
  for (const file of sourceFiles("src").filter((name) => !/\.test\.js$/.test(name))) {
    const source = fs.readFileSync(file, "utf8");
    for (const pattern of patterns) {
      for (const match of source.matchAll(pattern)) {
        if (!called.has(match[1])) called.set(match[1], file);
      }
    }
  }
  const missing = [...called].filter(([name]) => !registered.has(name));
  assert.deepEqual(
    missing.map(([name, file]) => `${name} (${file})`),
    [],
    "commands called by the interface but not registered in lib.rs",
  );
  return `${called.size} commands called, ${registered.size} registered`;
}
