//! Byte editor (Tools → Hex editor).

use crate::data_handling::{
    bytes::{self, ByteMap},
    save::SaveData,
};
use crate::MutexSave;

fn read_save<T>(
    state: &MutexSave,
    action: impl FnOnce(&SaveData) -> Result<T, String>,
) -> Result<T, String> {
    let data = state
        .data
        .lock()
        .map_err(|_| "Save state is unavailable.".to_string())?;
    let save = data
        .as_ref()
        .ok_or_else(|| "Open a decrypted save first.".to_string())?;
    action(save)
}

#[tauri::command]
pub(crate) fn get_byte_map(state_save: tauri::State<MutexSave>) -> Result<ByteMap, String> {
    read_save(state_save.inner(), |save| Ok(bytes::map(&save.file)))
}

#[tauri::command]
pub(crate) fn read_save_bytes(
    offset: usize,
    length: usize,
    state_save: tauri::State<MutexSave>,
) -> Result<Vec<u8>, String> {
    read_save(state_save.inner(), |save| {
        bytes::read(&save.file, offset, length).map_err(|error| error.to_string())
    })
}

#[tauri::command]
pub(crate) fn find_save_bytes(
    pattern: Vec<u8>,
    from: usize,
    backwards: Option<bool>,
    state_save: tauri::State<MutexSave>,
) -> Result<Option<usize>, String> {
    read_save(state_save.inner(), |save| {
        Ok(bytes::find(
            &save.file,
            &pattern,
            from,
            backwards.unwrap_or(false),
        ))
    })
}

#[tauri::command]
pub(crate) fn locate_save_record(
    first: u32,
    second: u32,
    storage: bool,
    state_save: tauri::State<MutexSave>,
) -> Result<Option<usize>, String> {
    read_save(state_save.inner(), |save| {
        Ok(bytes::locate(&save.file, first, second, storage))
    })
}

/// Writes raw bytes and returns the rebuilt save. Nothing changes when the
/// result cannot be read back.
#[tauri::command]
pub(crate) fn write_save_bytes(
    offset: usize,
    data: Vec<u8>,
    state_save: tauri::State<MutexSave>,
) -> Result<SaveData, String> {
    let mut guard = state_save
        .inner()
        .data
        .lock()
        .map_err(|_| "Save state is unavailable.".to_string())?;
    let save = guard
        .as_mut()
        .ok_or_else(|| "Open a decrypted save first.".to_string())?;
    let next = bytes::write(save, offset, &data)?;
    *save = next;
    Ok(save.clone())
}
