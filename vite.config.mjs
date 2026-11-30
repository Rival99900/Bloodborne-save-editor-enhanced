import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  build: {
    // Stylesheets are written with CSS nesting; the build flattens it so the
    // older WebKitGTK of some Linux distributions reads it too.
    cssTarget: ["chrome105", "safari15"],
    rolldownOptions: {
      output: {
        // The 14 interface languages are bundled with the app (the selected
        // one must be ready at start-up), each in its own chunk; React and
        // the other dependencies in a vendor chunk.
        codeSplitting: {
          groups: [
            {
              name: (id) => `locale-${/locales[\\/]([\w-]+)\.json$/.exec(id)[1]}`,
              test: /[\\/]i18n[\\/]locales[\\/][\w-]+\.json$/,
            },
            { name: "vendor", test: /[\\/]node_modules[\\/]/ },
          ],
        },
      },
    },
  },
  // Playwright specs live in tests/ui and run with `npm run test:ui`.
  test: { exclude: ["**/node_modules/**", "tests/ui/**", "tests/readme/**"] },
  server: {
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
});
