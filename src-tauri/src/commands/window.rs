//! Start-up of the main window.
//!
//! The window is created hidden (tauri.conf.json, "visible": false) so the
//! webview starts on a window that has a real size. Minimizing the window
//! while the webview was still loading (white screen) closed the editor.

use std::{thread, time::Duration};
use tauri::{AppHandle, Manager, WebviewWindow};

/// Longest wait for the interface before the window is shown anyway.
const SHOW_FALLBACK: Duration = Duration::from_secs(6);

fn show(window: &WebviewWindow) {
    if !window.is_visible().unwrap_or(false) {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// Called by the interface once its first screen is drawn.
#[tauri::command]
pub(crate) fn show_main_window(window: WebviewWindow) {
    show(&window);
}

/// Shows the window even if the interface never calls back (script error),
/// so the editor can never stay invisible.
pub(crate) fn show_later(app: AppHandle) {
    thread::spawn(move || {
        thread::sleep(SHOW_FALLBACK);
        if let Some(window) = app.get_webview_window("main") {
            show(&window);
        }
    });
}

/// Save given on the command line (`--open <path>`), taken once by the
/// interface at start-up.
pub(crate) struct StartupSave(pub std::sync::Mutex<Option<String>>);

/// Reads `--open <path>` from the command line.
pub(crate) fn startup_save(args: impl IntoIterator<Item = String>) -> Option<String> {
    let mut args = args.into_iter();
    while let Some(arg) = args.next() {
        if arg == "--open" {
            return args.next().filter(|path| !path.is_empty());
        }
    }
    None
}

#[tauri::command]
pub(crate) fn take_startup_save(state: tauri::State<StartupSave>) -> Option<String> {
    state.0.lock().ok().and_then(|mut path| path.take())
}

/// Opens a save in another editor window. It is a second instance of the
/// application, so its save, Undo history and unsaved changes stay apart from
/// this window's.
#[tauri::command]
pub(crate) fn open_editor_window(path: String) -> Result<(), String> {
    if !std::path::Path::new(&path).is_file() {
        return Err("slots.errors.fileMissing".to_string());
    }
    // An AppImage runs from a temporary mount: start the AppImage itself.
    let program = std::env::var_os("APPIMAGE")
        .map(std::path::PathBuf::from)
        .map(Ok)
        .unwrap_or_else(std::env::current_exe)
        .map_err(|error| format!("Unable to find the editor executable: {error}"))?;
    std::process::Command::new(program)
        .arg("--open")
        .arg(&path)
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Unable to open another editor window: {error}"))
}

#[cfg(test)]
mod tests {
    use super::startup_save;

    #[test]
    fn reads_the_save_to_open() {
        let args = |list: &[&str]| list.iter().map(|arg| arg.to_string()).collect::<Vec<_>>();
        assert_eq!(
            startup_save(args(&["editor", "--open", "D:\\userdata\\userdata0001"])),
            Some("D:\\userdata\\userdata0001".to_string())
        );
        assert_eq!(startup_save(args(&["editor"])), None);
        assert_eq!(startup_save(args(&["editor", "--open"])), None);
    }
}
