//! Character copy to an empty slot (Tools → Character copy, experimental).

use crate::data_handling::{
    file::FileData,
    save_slots::{self, Slot},
    username::Username,
};
use crate::MutexSave;
use std::path::{Path, PathBuf};

fn resources(state: &MutexSave) -> Result<PathBuf, String> {
    let data = state
        .data
        .lock()
        .map_err(|_| "Save state is unavailable.".to_string())?;
    data.as_ref()
        .map(|save| save.file.resources_path.clone())
        .ok_or_else(|| "Open a decrypted save first.".to_string())
}

/// Name of the character as saved on disk (edits not yet saved are ignored).
fn saved_name(source_path: &str, resources: PathBuf) -> Result<String, String> {
    let file = FileData::build(source_path, resources).map_err(|error| error.to_string())?;
    Username::try_build(&file)
        .map(|name| name.string)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub(crate) fn read_save_slots(
    system_path: String,
    source_path: String,
) -> Result<serde_json::Value, String> {
    let system = std::fs::read(&system_path).map_err(|error| error.to_string())?;
    let folder = Path::new(&system_path).parent();
    let slots: Vec<Slot> =
        save_slots::read_slots(&system, folder).map_err(|error| error.to_string())?;
    let source = save_slots::source_slot(Path::new(&source_path)).ok();
    Ok(serde_json::json!({ "slots": slots, "source": source }))
}

#[tauri::command]
pub(crate) fn copy_character_slot(
    source_path: String,
    system_path: String,
    target: usize,
    state_save: tauri::State<MutexSave>,
) -> Result<String, String> {
    let name = saved_name(&source_path, resources(state_save.inner())?)?;
    save_slots::copy_character(
        Path::new(&source_path),
        Path::new(&system_path),
        target,
        &name,
    )
    .map(|path| path.to_string_lossy().into_owned())
    .map_err(|error| error.to_string())
}
