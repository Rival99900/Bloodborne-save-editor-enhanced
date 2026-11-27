//! Character slots: copy, move and delete. The slot table lives in the
//! decrypted system file userdata0010 (262,144 bytes): one "occupied" byte per
//! slot and a 0x192-byte entry per slot starting with the UTF-16 character
//! name, then the level shown in the load menu. Layout from Argagaes'
//! bloodborne-save-editor-tool (save-slots.js, GPL-3.0); the empty entry
//! header comes from slots the game itself left empty in a real system file.
//! Copy is tested in game; move and delete are not. Every change keeps a dated
//! copy of userdata0010, and no character file is ever overwritten or removed
//! (a deleted character is renamed to a .bak file).

use super::enums::Error;
use serde::Serialize;
use std::path::{Path, PathBuf};

pub const SYSTEM_SIZE: usize = 262_144;
const OCCUPIED: usize = 0x108c;
const TABLE: usize = 0x1096;
const STRIDE: usize = 0x192;
pub const SLOTS: usize = 10;
/// Level of the character, as shown in the load menu.
const LEVEL: usize = 34;
/// Name and load-menu summary at the start of an entry. An emptied entry has
/// these bytes cleared except 46..50 (0xff), the rest is left as it was.
const HEADER: usize = 52;

#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
pub struct Slot {
    pub slot: usize,
    pub occupied: bool,
    pub name: String,
    /// A character file of this slot already exists next to the system file.
    #[serde(rename = "fileExists")]
    pub file_exists: bool,
    /// Level shown in the load menu, for an occupied slot.
    pub level: Option<u32>,
}

fn entry(slot: usize) -> std::ops::Range<usize> {
    TABLE + slot * STRIDE..TABLE + (slot + 1) * STRIDE
}

fn empty_header() -> [u8; HEADER] {
    let mut header = [0u8; HEADER];
    header[46..50].fill(0xff);
    header
}

fn decode_name(bytes: &[u8]) -> String {
    bytes
        .as_chunks::<2>()
        .0
        .iter()
        .map(|pair| u16::from_le_bytes(*pair))
        .take_while(|&code| code != 0)
        .map(|code| char::from_u32(u32::from(code)).unwrap_or('?'))
        .collect()
}

fn check_system(bytes: &[u8]) -> Result<(), Error> {
    if bytes.len() != SYSTEM_SIZE {
        return Err(Error::CustomError("slots.errors.systemSize"));
    }
    if bytes[OCCUPIED..OCCUPIED + SLOTS]
        .iter()
        .any(|&value| value > 1)
    {
        return Err(Error::CustomError("slots.errors.systemTable"));
    }
    Ok(())
}

pub fn character_file(folder: &Path, slot: usize) -> PathBuf {
    folder.join(format!("userdata000{slot}"))
}

/// Slot of a character file named userdata0000 to userdata0009.
pub fn source_slot(path: &Path) -> Result<usize, Error> {
    let name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    name.strip_prefix("userdata000")
        .filter(|rest| rest.len() == 1)
        .and_then(|rest| rest.parse::<usize>().ok())
        .ok_or(Error::CustomError("slots.errors.sourceName"))
}

pub fn read_slots(system: &[u8], folder: Option<&Path>) -> Result<Vec<Slot>, Error> {
    check_system(system)?;
    Ok((0..SLOTS)
        .map(|slot| {
            let start = TABLE + slot * STRIDE;
            let occupied = system[OCCUPIED + slot] == 1;
            let mut level = [0u8; 4];
            level.copy_from_slice(&system[start + LEVEL..start + LEVEL + 4]);
            Slot {
                slot,
                occupied,
                name: decode_name(&system[start..start + 32]),
                file_exists: folder
                    .map(|folder| character_file(folder, slot).exists())
                    .unwrap_or(false),
                level: occupied.then_some(u32::from_le_bytes(level)),
            }
        })
        .collect())
}

/// System file with `source` copied into the empty `target` slot. The name
/// stored for `source` must match the character file being copied.
pub fn copy_slot(
    system: &[u8],
    source: usize,
    target: usize,
    character_name: &str,
) -> Result<Vec<u8>, Error> {
    let slots = read_slots(system, None)?;
    if source >= SLOTS || target >= SLOTS || source == target {
        return Err(Error::CustomError("slots.errors.slotRange"));
    }
    if !slots[source].occupied {
        return Err(Error::CustomError("slots.errors.sourceEmpty"));
    }
    if slots[target].occupied {
        return Err(Error::CustomError("slots.errors.targetOccupied"));
    }
    if slots[source].name != character_name {
        return Err(Error::CustomError("slots.errors.nameMismatch"));
    }
    let mut result = system.to_vec();
    result[entry(target)].copy_from_slice(&system[entry(source)]);
    result[OCCUPIED + target] = 1;
    Ok(result)
}

/// System file with the occupied slot `from` moved to the empty slot `to`.
pub fn move_slot(
    system: &[u8],
    from: usize,
    to: usize,
    character_name: &str,
) -> Result<Vec<u8>, Error> {
    let mut result = copy_slot(system, from, to, character_name)?;
    clear_entry(&mut result, from);
    Ok(result)
}

/// System file with `slot` marked empty, as the game leaves a deleted slot.
/// `character_name` is the name read from the slot's file, if it exists.
pub fn delete_slot(
    system: &[u8],
    slot: usize,
    character_name: Option<&str>,
) -> Result<Vec<u8>, Error> {
    let slots = read_slots(system, None)?;
    if slot >= SLOTS {
        return Err(Error::CustomError("slots.errors.slotRange"));
    }
    if !slots[slot].occupied {
        return Err(Error::CustomError("slots.errors.slotEmpty"));
    }
    if character_name.is_some_and(|name| name != slots[slot].name) {
        return Err(Error::CustomError("slots.errors.fileMismatch"));
    }
    let mut result = system.to_vec();
    clear_entry(&mut result, slot);
    Ok(result)
}

fn clear_entry(system: &mut [u8], slot: usize) {
    let start = TABLE + slot * STRIDE;
    system[start..start + HEADER].copy_from_slice(&empty_header());
    system[OCCUPIED + slot] = 0;
}

fn timestamp() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or_default()
}

/// Keeps a dated copy of the system file before a change.
fn backup_system(system_path: &Path, system: &[u8], action: &str) -> Result<(), Error> {
    let backup =
        system_path.with_file_name(format!("userdata0010.before-{action}-{}.bak", timestamp()));
    std::fs::write(backup, system).map_err(Error::IoError)
}

fn folder_of(system_path: &Path) -> Result<&Path, Error> {
    system_path
        .parent()
        .ok_or(Error::CustomError("slots.errors.sameFolder"))
}

/// Moves the character of slot `from` to the empty slot `to`: renames
/// `userdata000{from}` to `userdata000{to}` and updates the system file.
/// `read_name` reads the character name stored in a character file.
pub fn move_character(
    system_path: &Path,
    from: usize,
    to: usize,
    open_slot: Option<usize>,
    read_name: impl Fn(&Path) -> Result<String, Error>,
) -> Result<PathBuf, Error> {
    if open_slot == Some(from) {
        return Err(Error::CustomError("slots.errors.openCharacter"));
    }
    let folder = folder_of(system_path)?;
    let system = std::fs::read(system_path).map_err(Error::IoError)?;
    if from >= SLOTS || to >= SLOTS {
        return Err(Error::CustomError("slots.errors.slotRange"));
    }
    let source = character_file(folder, from);
    if !source.exists() {
        return Err(Error::CustomError("slots.errors.fileMissing"));
    }
    let destination = character_file(folder, to);
    if destination.exists() {
        return Err(Error::CustomError("slots.errors.targetFileExists"));
    }
    let name = read_name(&source)?;
    let updated = move_slot(&system, from, to, &name).map_err(|error| match error {
        Error::CustomError("slots.errors.nameMismatch") => {
            Error::CustomError("slots.errors.fileMismatch")
        }
        other => other,
    })?;
    backup_system(system_path, &system, "move")?;
    std::fs::rename(&source, &destination).map_err(Error::IoError)?;
    if let Err(error) = std::fs::write(system_path, updated) {
        let _ = std::fs::rename(&destination, &source);
        return Err(Error::IoError(error));
    }
    Ok(destination)
}

/// Empties slot `slot`. Its character file, if any, is not removed but
/// renamed to `userdata000{slot}.deleted-<time>.bak`, which is returned.
pub fn delete_character(
    system_path: &Path,
    slot: usize,
    open_slot: Option<usize>,
    read_name: impl Fn(&Path) -> Result<String, Error>,
) -> Result<Option<PathBuf>, Error> {
    if open_slot == Some(slot) {
        return Err(Error::CustomError("slots.errors.openCharacter"));
    }
    let folder = folder_of(system_path)?;
    let system = std::fs::read(system_path).map_err(Error::IoError)?;
    if slot >= SLOTS {
        return Err(Error::CustomError("slots.errors.slotRange"));
    }
    let file = character_file(folder, slot);
    let name = if file.exists() {
        Some(read_name(&file)?)
    } else {
        None
    };
    let updated = delete_slot(&system, slot, name.as_deref())?;
    backup_system(system_path, &system, "delete")?;
    let kept = if name.is_some() {
        let kept = folder.join(format!("userdata000{slot}.deleted-{}.bak", timestamp()));
        std::fs::rename(&file, &kept).map_err(Error::IoError)?;
        Some(kept)
    } else {
        None
    };
    if let Err(error) = std::fs::write(system_path, updated) {
        if let Some(kept) = &kept {
            let _ = std::fs::rename(kept, &file);
        }
        return Err(Error::IoError(error));
    }
    Ok(kept)
}

/// Copies the character file `source_path` into the empty slot `target`:
/// writes `userdata000{target}` next to it (never over an existing file),
/// then the updated system file, after keeping a copy of the old one.
pub fn copy_character(
    source_path: &Path,
    system_path: &Path,
    target: usize,
    character_name: &str,
) -> Result<PathBuf, Error> {
    let folder = source_path
        .parent()
        .ok_or(Error::CustomError("slots.errors.sourceName"))?;
    if system_path.parent() != Some(folder) {
        return Err(Error::CustomError("slots.errors.sameFolder"));
    }
    let source = source_slot(source_path)?;
    let system = std::fs::read(system_path).map_err(Error::IoError)?;
    let updated = copy_slot(&system, source, target, character_name)?;
    let destination = character_file(folder, target);
    if destination.exists() {
        return Err(Error::CustomError("slots.errors.targetFileExists"));
    }
    let character = std::fs::read(source_path).map_err(Error::IoError)?;

    backup_system(system_path, &system, "copy")?;
    std::fs::write(&destination, character).map_err(Error::IoError)?;
    if let Err(error) = std::fs::write(system_path, updated) {
        // Leave the folder as it was: no character file without its slot.
        let _ = std::fs::remove_file(&destination);
        return Err(Error::IoError(error));
    }
    Ok(destination)
}

/// System file listing `entries` (slot, name, level), for tests.
#[cfg(test)]
pub(crate) fn test_system(entries: &[(usize, &str, u32)]) -> Vec<u8> {
    let mut system = vec![0u8; SYSTEM_SIZE];
    for slot in 0..SLOTS {
        clear_entry(&mut system, slot);
    }
    for &(slot, name, level) in entries {
        let start = TABLE + slot * STRIDE;
        system[OCCUPIED + slot] = 1;
        system[start..start + HEADER].fill(0);
        for (i, code) in name.encode_utf16().enumerate() {
            system[start + i * 2..start + i * 2 + 2].copy_from_slice(&code.to_le_bytes());
        }
        system[start + LEVEL..start + LEVEL + 4].copy_from_slice(&level.to_le_bytes());
    }
    system
}

#[cfg(test)]
mod tests {
    use super::*;

    fn system_with(slots: &[(usize, &str)]) -> Vec<u8> {
        let mut system = vec![0u8; SYSTEM_SIZE];
        for &(slot, name) in slots {
            system[OCCUPIED + slot] = 1;
            for (i, code) in name.encode_utf16().enumerate() {
                let at = TABLE + slot * STRIDE + i * 2;
                system[at..at + 2].copy_from_slice(&code.to_le_bytes());
            }
            system[TABLE + slot * STRIDE + 40] = 0xab;
        }
        system
    }

    #[test]
    fn copies_an_entry_into_an_empty_slot() {
        let system = system_with(&[(0, "Hunter")]);
        let copied = copy_slot(&system, 0, 3, "Hunter").unwrap();
        let slots = read_slots(&copied, None).unwrap();
        assert!(slots[3].occupied);
        assert_eq!(slots[3].name, "Hunter");
        assert_eq!(copied[TABLE + 3 * STRIDE + 40], 0xab);
        // Nothing else changed.
        let changed: Vec<usize> = system
            .iter()
            .zip(&copied)
            .enumerate()
            .filter(|(_, (a, b))| a != b)
            .map(|(i, _)| i)
            .collect();
        assert!(changed
            .iter()
            .all(|&i| i == OCCUPIED + 3 || (TABLE + 3 * STRIDE..TABLE + 4 * STRIDE).contains(&i)));
    }

    #[test]
    fn refuses_unsafe_copies() {
        let system = system_with(&[(0, "Hunter"), (1, "Other")]);
        assert!(copy_slot(&system, 0, 1, "Hunter").is_err()); // occupied
        assert!(copy_slot(&system, 2, 3, "Hunter").is_err()); // empty source
        assert!(copy_slot(&system, 0, 3, "Someone").is_err()); // other character
        assert!(copy_slot(&system, 0, 10, "Hunter").is_err());
        assert!(copy_slot(&system[..100], 0, 3, "Hunter").is_err());
        let mut broken = system.clone();
        broken[OCCUPIED + 5] = 7;
        assert!(read_slots(&broken, None).is_err());
    }

    #[test]
    fn copies_files_and_keeps_a_backup() {
        let dir = std::env::temp_dir().join(format!("bbse-slots-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let source = dir.join("userdata0000");
        let system_path = dir.join("userdata0010");
        std::fs::write(&source, b"character bytes").unwrap();
        std::fs::write(&system_path, system_with(&[(0, "Hunter")])).unwrap();

        let written = copy_character(&source, &system_path, 2, "Hunter").unwrap();
        assert_eq!(written, dir.join("userdata0002"));
        assert_eq!(std::fs::read(&written).unwrap(), b"character bytes");
        let slots = read_slots(&std::fs::read(&system_path).unwrap(), Some(&dir)).unwrap();
        assert!(slots[2].occupied && slots[2].file_exists);
        assert!(std::fs::read_dir(&dir).unwrap().any(|e| e
            .unwrap()
            .file_name()
            .to_string_lossy()
            .contains("before-copy")));
        // A second copy to the same slot is refused.
        assert!(copy_character(&source, &system_path, 2, "Hunter").is_err());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    fn temp_dir(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("bbse-{label}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn name_from_file(path: &Path) -> Result<String, Error> {
        Ok(String::from_utf8(std::fs::read(path).unwrap()).unwrap())
    }

    #[test]
    fn reads_the_level_of_occupied_slots() {
        let mut system = system_with(&[(1, "Hunter")]);
        system[TABLE + STRIDE + LEVEL] = 120;
        let slots = read_slots(&system, None).unwrap();
        assert_eq!(slots[1].level, Some(120));
        assert_eq!(slots[2].level, None);
    }

    #[test]
    fn moves_and_deletes_entries_like_the_game() {
        let system = system_with(&[(1, "Hunter"), (2, "Other")]);
        let moved = move_slot(&system, 1, 6, "Hunter").unwrap();
        let slots = read_slots(&moved, None).unwrap();
        assert!(!slots[1].occupied && slots[1].name.is_empty());
        assert!(slots[6].occupied && slots[6].name == "Hunter");
        assert_eq!(moved[TABLE + STRIDE + 46..TABLE + STRIDE + 50], [0xff; 4]);
        assert!(move_slot(&system, 1, 2, "Hunter").is_err());

        let deleted = delete_slot(&system, 2, Some("Other")).unwrap();
        assert!(!read_slots(&deleted, None).unwrap()[2].occupied);
        // Bytes after the header are left as the game leaves them.
        assert_eq!(
            deleted[TABLE + 2 * STRIDE + HEADER..],
            system[TABLE + 2 * STRIDE + HEADER..]
        );
        assert!(delete_slot(&system, 2, Some("Hunter")).is_err());
        assert!(delete_slot(&system, 3, None).is_err());
        assert!(delete_slot(&system, 2, None).is_ok());
    }

    #[test]
    fn moves_and_deletes_files_safely() {
        let dir = temp_dir("slots-move");
        let system_path = dir.join("userdata0010");
        std::fs::write(
            &system_path,
            system_with(&[(0, "Open"), (1, "Hunter"), (2, "Other")]),
        )
        .unwrap();
        std::fs::write(dir.join("userdata0001"), "Hunter").unwrap();
        std::fs::write(dir.join("userdata0002"), "Other").unwrap();
        std::fs::write(dir.join("userdata0004"), "Stray").unwrap();

        // The open character, an existing destination and a wrong file are refused.
        assert!(move_character(&system_path, 0, 5, Some(0), name_from_file).is_err());
        assert!(move_character(&system_path, 1, 4, Some(0), name_from_file).is_err());
        std::fs::write(dir.join("userdata0002"), "Someone").unwrap();
        assert!(delete_character(&system_path, 2, Some(0), name_from_file).is_err());
        std::fs::write(dir.join("userdata0002"), "Other").unwrap();

        let moved = move_character(&system_path, 1, 5, Some(0), name_from_file).unwrap();
        assert_eq!(moved, dir.join("userdata0005"));
        assert!(!dir.join("userdata0001").exists());
        let kept = delete_character(&system_path, 2, Some(0), name_from_file)
            .unwrap()
            .unwrap();
        assert_eq!(std::fs::read_to_string(kept).unwrap(), "Other");
        assert!(!dir.join("userdata0002").exists());

        let slots = read_slots(&std::fs::read(&system_path).unwrap(), Some(&dir)).unwrap();
        let used: Vec<usize> = slots
            .iter()
            .filter(|s| s.occupied)
            .map(|s| s.slot)
            .collect();
        assert_eq!(used, [0, 5]);
        let backups = std::fs::read_dir(&dir)
            .unwrap()
            .filter(|e| {
                let name = e.as_ref().unwrap().file_name();
                let name = name.to_string_lossy();
                name.contains("before-move") || name.contains("before-delete")
            })
            .count();
        assert_eq!(backups, 2);
        assert!(delete_character(&system_path, 0, Some(0), name_from_file).is_err());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn source_slot_comes_from_the_file_name() {
        assert_eq!(source_slot(Path::new("/x/userdata0004")).unwrap(), 4);
        assert!(source_slot(Path::new("/x/userdata0010")).is_err());
        assert!(source_slot(Path::new("/x/save.bin")).is_err());
    }
}
