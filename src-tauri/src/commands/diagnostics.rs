//! Error log of the interface (`<app log dir>/editor.log`) for bug reports.

use std::{fs, io::Write, path::PathBuf};
use tauri::{AppHandle, Manager};

/// The log is renamed to editor.old.log past this size, so it never grows forever.
const MAX_LOG_BYTES: u64 = 1024 * 1024;

fn log_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_log_dir()
        .map_err(|error| error.to_string())?;
    fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
    Ok(dir.join("editor.log"))
}

/// Appends one line (`level`, `message`) with a Unix timestamp.
#[tauri::command]
pub(crate) fn append_log(app: AppHandle, level: String, message: String) -> Result<(), String> {
    let path = log_path(&app)?;
    if fs::metadata(&path).map(|meta| meta.len()).unwrap_or(0) > MAX_LOG_BYTES {
        let _ = fs::rename(&path, path.with_file_name("editor.old.log"));
    }
    let seconds = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|time| time.as_secs())
        .unwrap_or(0);
    let line = message.replace('\n', " ⏎ ");
    let mut file = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(|error| error.to_string())?;
    writeln!(file, "{seconds} [{level}] {line}").map_err(|error| error.to_string())
}

/// Path of the log, shown in the copied diagnostics.
#[tauri::command]
pub(crate) fn log_location(app: AppHandle) -> Result<String, String> {
    log_path(&app).map(|path| path.display().to_string())
}
