//! Character slots (Tools → Character copy): copy the open character, move,
//! delete and inspect the other slots of the same save folder.

use crate::data_handling::{
    chalices,
    enums::Error,
    event_flags,
    file::FileData,
    save::SaveData,
    save_slots::{self, Slot},
    shortcuts,
    username::Username,
};
use crate::MutexSave;
use std::path::{Path, PathBuf};
use tauri::{path::BaseDirectory, Manager};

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
pub(crate) fn read_name(path: &Path, resources: &Path) -> Result<String, Error> {
    let file = FileData::build(&path.to_string_lossy(), resources.to_path_buf())
        .map_err(|_| Error::CustomError("slots.errors.unreadable"))?;
    Username::try_build(&file)
        .map(|name| name.string)
        .map_err(|_| Error::CustomError("slots.errors.unreadable"))
}

fn saved_name(source_path: &str, resources: PathBuf) -> Result<String, String> {
    read_name(Path::new(source_path), &resources).map_err(|error| error.to_string())
}

/// Slot of the open character when it lives next to this system file.
fn open_slot(system_path: &Path, source_path: &str) -> Option<usize> {
    let source = Path::new(source_path);
    (source.parent() == system_path.parent())
        .then(|| save_slots::source_slot(source).ok())
        .flatten()
}

fn app_resources(handle: &tauri::AppHandle) -> Result<PathBuf, String> {
    handle
        .path()
        .resolve("resources/", BaseDirectory::Resource)
        .map_err(|error| format!("Application resources are unavailable: {error}"))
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

/// Moves the character of slot `from` to the empty slot `to`. The open
/// character cannot be moved.
#[tauri::command]
pub(crate) fn move_character_slot(
    system_path: String,
    source_path: String,
    from: usize,
    to: usize,
    handle: tauri::AppHandle,
) -> Result<String, String> {
    let resources = app_resources(&handle)?;
    let system = Path::new(&system_path);
    save_slots::move_character(system, from, to, open_slot(system, &source_path), |path| {
        read_name(path, &resources)
    })
    .map(|path| path.to_string_lossy().into_owned())
    .map_err(|error| error.to_string())
}

/// Empties a slot; its character file is renamed to a .bak file, never removed.
#[tauri::command]
pub(crate) fn delete_character_slot(
    system_path: String,
    source_path: String,
    slot: usize,
    handle: tauri::AppHandle,
) -> Result<Option<String>, String> {
    let resources = app_resources(&handle)?;
    let system = Path::new(&system_path);
    save_slots::delete_character(system, slot, open_slot(system, &source_path), |path| {
        read_name(path, &resources)
    })
    .map(|kept| kept.map(|path| path.to_string_lossy().into_owned()))
    .map_err(|error| error.to_string())
}

/// World progress of a character file, with the detail of each part: altars
/// (dungeon glyph and category), shortcuts (area, name, open) and NPC quests
/// (flags set out of the quest's flags).
pub(crate) fn world_summary(file: &FileData) -> serde_json::Value {
    let dungeons = chalices::catalogue();
    let altars: Option<Vec<serde_json::Value>> = chalices::altars(file).ok().map(|altars| {
        altars
            .iter()
            .map(|altar| {
                let dungeon = altar.dungeon.and_then(|index| dungeons.get(index));
                serde_json::json!({
                    "slot": altar.slot,
                    "empty": altar.empty,
                    "glyph": dungeon.map(|dungeon| dungeon.glyph.clone()),
                    "category": dungeon.map(|dungeon| dungeon.category.clone()),
                    "prefix": altar.prefix,
                })
            })
            .collect()
    });
    let shortcut_list: Option<Vec<serde_json::Value>> =
        shortcuts::states(file).ok().map(|states| {
            shortcuts::catalogue()
                .iter()
                .zip(states)
                .map(|(shortcut, open)| {
                    serde_json::json!({ "name": shortcut.name, "area": shortcut.area, "open": open })
                })
                .collect()
        });
    let quests: Vec<serde_json::Value> = event_flags::npc_quests()
        .iter()
        .map(|quest| {
            let ids: Vec<u32> = quest.flags.iter().map(|flag| flag.id).collect();
            let set = event_flags::read(file, &ids)
                .into_iter()
                .filter(|state| *state == Some(true))
                .count();
            serde_json::json!({ "name": quest.name, "set": set, "total": ids.len() })
        })
        .collect();
    serde_json::json!({
        "altars": altars,
        "shortcuts": shortcut_list,
        "quests": quests,
    })
}

/// Reads the character of a slot without changing anything: the whole save
/// (stats, inventory, storage, bosses) and its world progress.
#[tauri::command]
pub(crate) async fn inspect_character_slot(
    system_path: String,
    slot: usize,
    handle: tauri::AppHandle,
) -> Result<serde_json::Value, String> {
    if slot >= save_slots::SLOTS {
        return Err("slots.errors.slotRange".to_string());
    }
    let folder = Path::new(&system_path)
        .parent()
        .ok_or_else(|| "slots.errors.sameFolder".to_string())?;
    let path = save_slots::character_file(folder, slot);
    if !path.exists() {
        return Err("slots.errors.fileMissing".to_string());
    }
    let save = SaveData::inspect(&path.to_string_lossy(), app_resources(&handle)?)
        .map_err(|_| "slots.errors.unreadable".to_string())?;
    let world = world_summary(&save.file);
    Ok(serde_json::json!({
        "save": serde_json::to_value(&save).map_err(|error| error.to_string())?,
        "world": world,
    }))
}

/// Opens the character of a slot in another editor window.
#[tauri::command]
pub(crate) fn open_character_slot(system_path: String, slot: usize) -> Result<(), String> {
    if slot >= save_slots::SLOTS {
        return Err("slots.errors.slotRange".to_string());
    }
    let folder = Path::new(&system_path)
        .parent()
        .ok_or_else(|| "slots.errors.sameFolder".to_string())?;
    let path = save_slots::character_file(folder, slot);
    super::window::open_editor_window(path.to_string_lossy().into_owned())
}
