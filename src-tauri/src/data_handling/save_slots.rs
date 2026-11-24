//! Character copy to an empty slot. The slot table lives in the decrypted
//! system file userdata0010 (262,144 bytes): one "occupied" byte per slot and
//! a 0x192-byte entry per slot starting with the UTF-16 character name.
//! Layout from Argagaes' bloodborne-save-editor-tool (save-slots.js,
//! GPL-3.0). Not tested in game: the editor keeps a backup of the system file
//! and never overwrites an existing character file.

use super::enums::Error;
use serde::Serialize;
use std::path::{Path, PathBuf};

pub const SYSTEM_SIZE: usize = 262_144;
const OCCUPIED: usize = 0x108c;
const TABLE: usize = 0x1096;
const STRIDE: usize = 0x192;
pub const SLOTS: usize = 10;

#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
pub struct Slot {
    pub slot: usize,
    pub occupied: bool,
    pub name: String,
    /// A character file of this slot already exists next to the system file.
    #[serde(rename = "fileExists")]
    pub file_exists: bool,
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
            Slot {
                slot,
                occupied: system[OCCUPIED + slot] == 1,
                name: decode_name(&system[start..start + 32]),
                file_exists: folder
                    .map(|folder| character_file(folder, slot).exists())
                    .unwrap_or(false),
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
    let from = TABLE + source * STRIDE;
    let entry = system[from..from + STRIDE].to_vec();
    result[TABLE + target * STRIDE..TABLE + (target + 1) * STRIDE].copy_from_slice(&entry);
    result[OCCUPIED + target] = 1;
    Ok(result)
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

    let backup = system_path.with_file_name(format!(
        "userdata0010.before-copy-{}.bak",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|duration| duration.as_secs())
            .unwrap_or_default()
    ));
    std::fs::write(&backup, &system).map_err(Error::IoError)?;
    std::fs::write(&destination, character).map_err(Error::IoError)?;
    if let Err(error) = std::fs::write(system_path, updated) {
        // Leave the folder as it was: no character file without its slot.
        let _ = std::fs::remove_file(&destination);
        return Err(Error::IoError(error));
    }
    Ok(destination)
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

    #[test]
    fn source_slot_comes_from_the_file_name() {
        assert_eq!(source_slot(Path::new("/x/userdata0004")).unwrap(), 4);
        assert!(source_slot(Path::new("/x/userdata0010")).is_err());
        assert!(source_slot(Path::new("/x/save.bin")).is_err());
    }
}
