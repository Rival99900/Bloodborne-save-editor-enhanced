// README animations (`npm run readme:record`): each scene of scenes.spec.mjs
// drives the editor with the fake backend of the interface tests and is
// saved as an animated WebP in assets/. Needs ffmpeg built with libwebp.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "scenes.spec.mjs",
  timeout: 180_000,
  fullyParallel: true,
  workers: 3,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:5181",
    // 900×473 once scaled, the size of the README animations.
    viewport: { width: 1290, height: 678 },
    deviceScaleFactor: 1,
    actionTimeout: 15_000,
    launchOptions: process.env.PLAYWRIGHT_CHROME
      ? { executablePath: process.env.PLAYWRIGHT_CHROME, args: ["--no-sandbox"] }
      : {},
  },
  webServer: {
    command: "npx vite --host 127.0.0.1 --port 5181 --strictPort",
    cwd: "../..",
    url: "http://127.0.0.1:5181",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
