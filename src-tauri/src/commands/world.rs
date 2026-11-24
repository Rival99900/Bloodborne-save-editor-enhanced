//! World pages: chalice altars and shortcuts.

use crate::data_handling::{
    chalices::{self, Altar, Dungeon},
    shortcuts::{self, Shortcut, ShortcutChange},
};
use crate::MutexSave;

fn with_save<T>(
    state: &MutexSave,
    action: impl FnOnce(&mut crate::data_handling::save::SaveData) -> Result<T, String>,
) -> Result<T, String> {
    let mut data = state
        .data
        .lock()
        .map_err(|_| "Save state is unavailable.".to_string())?;
    let save = data
        .as_mut()
        .ok_or_else(|| "Open a decrypted save first.".to_string())?;
    action(save)
}

/// The 603 dungeons of the catalogue, in category order.
#[tauri::command]
pub(crate) fn return_chalice_dungeons() -> Vec<Dungeon> {
    chalices::catalogue().to_vec()
}

#[tauri::command]
pub(crate) fn get_altars(state_save: tauri::State<MutexSave>) -> Result<Vec<Altar>, String> {
    with_save(state_save.inner(), |save| {
        chalices::altars(&save.file).map_err(|error| error.to_string())
    })
}

/// Puts a dungeon of the catalogue on an altar. Reported crashes need
/// `allow_crash`.
#[tauri::command]
pub(crate) fn set_altar(
    slot: usize,
    index: usize,
    allow_crash: Option<bool>,
    state_save: tauri::State<MutexSave>,
) -> Result<Vec<Altar>, String> {
    with_save(state_save.inner(), |save| {
        chalices::assign(&mut save.file, slot, index, allow_crash.unwrap_or(false))
            .map_err(|error| error.to_string())
    })
}

#[tauri::command]
pub(crate) fn return_shortcuts() -> Vec<Shortcut> {
    shortcuts::catalogue().to_vec()
}

#[tauri::command]
pub(crate) fn get_shortcut_states(
    state_save: tauri::State<MutexSave>,
) -> Result<Vec<bool>, String> {
    with_save(state_save.inner(), |save| {
        shortcuts::states(&save.file).map_err(|error| error.to_string())
    })
}

#[tauri::command]
pub(crate) fn set_shortcuts(
    changes: Vec<ShortcutChange>,
    state_save: tauri::State<MutexSave>,
) -> Result<Vec<bool>, String> {
    with_save(state_save.inner(), |save| {
        shortcuts::apply(&mut save.file, &changes).map_err(|error| error.to_string())
    })
}

/// NPC quest research: 24 characters and their candidate flags.
#[tauri::command]
pub(crate) fn return_npc_quests() -> Vec<crate::data_handling::event_flags::NpcQuest> {
    crate::data_handling::event_flags::npc_quests().to_vec()
}

/// State of event flags by number (`null` when a flag cannot be located).
#[tauri::command]
pub(crate) fn get_event_flags(
    flags: Vec<u32>,
    state_save: tauri::State<MutexSave>,
) -> Result<Vec<Option<bool>>, String> {
    with_save(state_save.inner(), |save| {
        Ok(crate::data_handling::event_flags::read(&save.file, &flags))
    })
}

#[tauri::command]
pub(crate) fn set_event_flags(
    changes: Vec<crate::data_handling::event_flags::FlagChange>,
    state_save: tauri::State<MutexSave>,
) -> Result<(), String> {
    with_save(state_save.inner(), |save| {
        crate::data_handling::event_flags::write(&mut save.file, &changes)
            .map_err(|error| error.to_string())
    })
}

/// Research items, Roaming weapons and armor pieces (never tested in game).
#[tauri::command]
pub(crate) fn return_research_catalog() -> crate::data_handling::research::ResearchCatalogue {
    crate::data_handling::research::catalogue().clone()
}
