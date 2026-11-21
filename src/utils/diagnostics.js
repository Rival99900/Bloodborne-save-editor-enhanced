// Collects the last interface errors, writes them to the backend log
// (editor.log) and builds the "Copy diagnostics" text for bug reports.
import { invoke } from "@tauri-apps/api/core";

const MAX_ENTRIES = 30;
const entries = [];

function record(level, parts) {
  const message = parts
    .map((part) => (part instanceof Error ? `${part.message}\n${part.stack ?? ""}` : String(part)))
    .join(" ")
    .slice(0, 2000);
  entries.push({ at: new Date().toISOString(), level, message });
  if (entries.length > MAX_ENTRIES) entries.shift();
  if (globalThis.__TAURI_INTERNALS__) {
    invoke("append_log", { level, message }).catch(() => {});
  }
}

/** Listens to script errors and console.error, once, at start-up. */
export function installDiagnostics() {
  if (globalThis.__bbseDiagnostics) return;
  globalThis.__bbseDiagnostics = true;
  window.addEventListener("error", (event) => record("error", [event.error ?? event.message]));
  window.addEventListener("unhandledrejection", (event) => record("error", [event.reason]));
  const original = console.error.bind(console);
  console.error = (...parts) => {
    record("error", parts);
    original(...parts);
  };
}

/** Plain text for a bug report: versions, save name, last errors. */
export async function buildDiagnostics({ version, language, saveName }) {
  let logPath = "";
  try {
    logPath = globalThis.__TAURI_INTERNALS__ ? await invoke("log_location") : "";
  } catch {
    logPath = "";
  }
  const lines = [
    `Bloodborne Save Editor Enhanced v${version}`,
    `Language: ${language}`,
    `System: ${navigator.userAgent}`,
    `Save: ${saveName || "none"}`,
    `Log file: ${logPath || "unavailable"}`,
    "",
    entries.length ? "Last errors:" : "No error recorded in this session.",
    ...entries.map((entry) => `${entry.at} [${entry.level}] ${entry.message}`),
  ];
  return lines.join("\n");
}

export const diagnosticEntries = () => [...entries];
