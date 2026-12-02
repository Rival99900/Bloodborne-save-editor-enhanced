// Interface tests (`npm run test:ui`): the editor runs in Vite with a fake
// Tauri backend (tests/ui/tauri-mock.js) and the fixture save.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/ui",
  timeout: 60_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:5180",
    viewport: { width: 1290, height: 760 },
    // Local runs can use an installed Chrome: PLAYWRIGHT_CHROME=/usr/bin/google-chrome
    launchOptions: process.env.PLAYWRIGHT_CHROME
      ? { executablePath: process.env.PLAYWRIGHT_CHROME, args: ["--no-sandbox"] }
      : {},
  },
  webServer: {
    // Bind IPv4 explicitly: on the CI runners "localhost" resolves to ::1 and the
    // check on 127.0.0.1 then waits forever.
    command: "npx vite --host 127.0.0.1 --port 5180 --strictPort",
    url: "http://127.0.0.1:5180",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
