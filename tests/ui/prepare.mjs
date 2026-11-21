// Writes tests/ui/fixtures/save.json from a test save of src-tauri/saves,
// through the ignored Rust test `ui_fixture` (same parser as the application).
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
execFileSync("cargo", ["test", "-q", "--lib", "ui_fixture", "--", "--ignored"], {
  cwd: path.join(root, "src-tauri"),
  stdio: "inherit",
  env: {
    ...process.env,
    BBSE_UI_SAVE: "testsave5",
    BBSE_UI_FIXTURE: path.join(root, "tests/ui/fixtures/save.json"),
  },
});
