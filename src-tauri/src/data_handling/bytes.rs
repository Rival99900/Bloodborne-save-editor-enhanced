//! Byte editor: reads the open save by pages, names the regions the parser
//! already knows, searches byte patterns and writes raw bytes. Writes go
//! through `SaveData::with_patched_bytes`, so a change that stops the editor
//! from reading the save (or that adds or removes items) is refused.

use super::{
    chalices, constants::USERNAME_TO_AOB, enums::Error, file::FileData, lamps, save::SaveData,
    shortcuts,
};
use serde::Serialize;

/// Largest page sent to the interface at once.
pub const MAX_READ: usize = 4096;
/// Largest single write.
pub const MAX_WRITE: usize = 256;

#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
pub struct Region {
    /// Translation key under `hex.regions`.
    pub key: String,
    /// Optional number shown after the name (altar slot).
    pub number: Option<usize>,
    pub start: usize,
    pub length: usize,
}

#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
pub struct Field {
    /// Translation key under `hex.fields`.
    pub key: String,
    /// Name from a data table (lamp or shortcut), kept as in the table.
    pub name: String,
    pub start: usize,
    pub mask: Option<u8>,
}

#[derive(Serialize, Debug, Clone)]
pub struct ByteMap {
    pub length: usize,
    pub regions: Vec<Region>,
    pub fields: Vec<Field>,
}

fn region(key: &str, number: Option<usize>, start: usize, end: usize) -> Option<Region> {
    (end > start).then(|| Region {
        key: key.to_string(),
        number,
        start,
        length: end - start,
    })
}

/// Regions found by the save parser, in file order.
pub fn map(file: &FileData) -> ByteMap {
    let offsets = &file.offsets;
    let len = file.bytes.len();
    let flags = offsets.username + USERNAME_TO_AOB;
    let character = offsets.username.saturating_sub(147);
    let mut regions: Vec<Region> = [
        region("header", None, 0, offsets.upgrades.0.min(len)),
        region(
            "upgrades",
            None,
            offsets.upgrades.0,
            offsets.upgrades.1.min(len),
        ),
        region("equipment", None, offsets.upgrades.1, character.min(len)),
        region("character", None, character, offsets.inventory.0.min(len)),
        region(
            "inventory",
            None,
            offsets.inventory.0,
            offsets.inventory.1.min(len),
        ),
        region(
            "keyItems",
            None,
            offsets.key_inventory.0,
            offsets.key_inventory.1.min(len),
        ),
        region(
            "storage",
            None,
            offsets.storage.0,
            offsets.storage.1.min(len),
        ),
        region(
            "appearance",
            None,
            offsets.appearance.0,
            (offsets.appearance.1 + 1).min(len),
        ),
        region("flags", None, flags, offsets.lced_offset.min(len)),
    ]
    .into_iter()
    .flatten()
    .collect();
    for slot in 1..=chalices::ALTAR_COUNT {
        if let Ok([(record, size), (progress, _)]) = chalices::ranges(file, slot) {
            regions.extend(region("altar", Some(slot), record, record + size));
            regions.extend(region("altarFlags", Some(slot), progress, progress + size));
        }
    }
    regions.sort_by_key(|region| region.start);

    let mut fields = vec![Field {
        key: "username".into(),
        name: String::new(),
        start: offsets.username + 1,
        mask: None,
    }];
    for lamp in lamps::catalogue() {
        fields.push(Field {
            key: "lamp".into(),
            name: lamp.name.clone(),
            start: flags + lamp.offset,
            mask: Some(lamp.mask),
        });
    }
    for shortcut in shortcuts::catalogue() {
        if let Ok(start) = shortcuts::byte_offset(file, shortcut) {
            fields.push(Field {
                key: "shortcut".into(),
                name: format!("{} · {}", shortcut.area, shortcut.name),
                start,
                mask: Some(shortcut.mask),
            });
        }
    }
    fields.retain(|field| field.start < len);
    ByteMap {
        length: len,
        regions,
        fields,
    }
}

pub fn read(file: &FileData, offset: usize, length: usize) -> Result<Vec<u8>, Error> {
    let end = offset
        .checked_add(length.min(MAX_READ))
        .ok_or(Error::CustomError("Offset is outside this save."))?
        .min(file.bytes.len());
    if offset >= file.bytes.len() {
        return Err(Error::CustomError("Offset is outside this save."));
    }
    Ok(file.bytes[offset..end].to_vec())
}

/// Next occurrence of `pattern` after `from` (wrapping to the start), or the
/// previous one before `from` when `backwards` is set.
pub fn find(file: &FileData, pattern: &[u8], from: usize, backwards: bool) -> Option<usize> {
    let bytes = &file.bytes;
    if pattern.is_empty() || pattern.len() > bytes.len() {
        return None;
    }
    let last = bytes.len() - pattern.len();
    let matches = |at: usize| bytes[at..at + pattern.len()] == *pattern;
    let from = from.min(last);
    if backwards {
        (0..from)
            .rev()
            .chain((from..=last).rev())
            .find(|&at| matches(at))
    } else {
        (from + 1..=last).chain(0..=from).find(|&at| matches(at))
    }
}

/// File offset of an inventory or storage record (16 bytes), found by the two
/// identifiers the interface already has: `first_part`/`second_part` for
/// articles, `id`/`source` for Gems and Runes.
pub fn locate(file: &FileData, first: u32, second: u32, storage: bool) -> Option<usize> {
    let (start, end) = if storage {
        file.offsets.storage
    } else {
        file.offsets.inventory
    };
    let first = first.to_le_bytes();
    let second = second.to_le_bytes();
    (start..end.min(file.bytes.len().saturating_sub(16)))
        .step_by(16)
        .find(|&record| {
            file.bytes[record + 4..record + 8] == first
                && file.bytes[record + 8..record + 12] == second
        })
}

/// Writes `bytes` at `offset` and rebuilds every editor view from the result.
/// The save is left untouched when the result cannot be read back.
pub fn write(save: &SaveData, offset: usize, bytes: &[u8]) -> Result<SaveData, String> {
    if bytes.is_empty() || bytes.len() > MAX_WRITE {
        return Err("hex.errors.length".into());
    }
    let end = offset
        .checked_add(bytes.len())
        .filter(|&end| end <= save.file.bytes.len())
        .ok_or("hex.errors.range")?;
    if save.file.bytes[offset..end] == *bytes {
        return Err("hex.errors.unchanged".into());
    }
    let mut patched = save.file.bytes.clone();
    patched[offset..end].copy_from_slice(bytes);
    save.with_patched_bytes(patched)
        .map_err(|_| "hex.errors.structure".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn open(name: &str) -> SaveData {
        SaveData::build(&format!("saves/{name}"), PathBuf::from("resources")).unwrap()
    }

    #[test]
    fn map_names_known_regions() {
        let save = open("testsave5");
        let map = map(&save.file);
        assert_eq!(map.length, save.file.bytes.len());
        for key in ["header", "inventory", "storage", "flags", "appearance"] {
            assert!(map.regions.iter().any(|r| r.key == key), "{key}");
        }
        assert_eq!(map.regions.iter().filter(|r| r.key == "altar").count(), 6);
        assert!(map
            .regions
            .iter()
            .all(|r| r.start + r.length <= save.file.bytes.len()));
        assert_eq!(
            map.fields.iter().filter(|f| f.key == "shortcut").count(),
            65
        );
    }

    #[test]
    fn find_wraps_in_both_directions() {
        let save = open("testsave0");
        let marker = save.file.bytes[save.file.offsets.inventory.0..][..4].to_vec();
        let first = find(&save.file, &marker, 0, false).unwrap();
        assert_eq!(&save.file.bytes[first..first + 4], &marker[..]);
        let back = find(&save.file, &marker, first, true).unwrap();
        assert_eq!(&save.file.bytes[back..back + 4], &marker[..]);
        assert!(find(&save.file, &[], 0, false).is_none());
    }

    #[test]
    fn write_checks_the_result() {
        let save = open("testsave5");
        // A playtime byte: harmless, read back.
        let next = write(&save, 8, &[save.file.bytes[8].wrapping_add(1)]).unwrap();
        assert_eq!(next.file.bytes[8], save.file.bytes[8].wrapping_add(1));
        assert_eq!(next.file.bytes.len(), save.file.bytes.len());
        // Unchanged or out of range.
        assert!(write(&save, 8, &[save.file.bytes[8]]).is_err());
        assert!(write(&save, save.file.bytes.len() - 1, &[0, 0]).is_err());
        // Breaking the inventory marker makes the save unreadable: refused.
        let start = save.file.offsets.inventory.0;
        let appearance = save.file.offsets.appearance.0 - 4;
        assert!(write(&save, appearance, &[0, 0, 0, 0]).is_err());
        let _ = start;
    }

    #[test]
    fn locate_finds_inventory_records() {
        let save = open("testsave5");
        let (start, end) = save.file.offsets.inventory;
        let record = (start..end)
            .step_by(16)
            .find(|&r| {
                save.file.bytes[r + 4..r + 8] != [0xff; 4]
                    && save.file.bytes[r + 4..r + 8] != [0; 4]
            })
            .unwrap();
        let first = u32::from_le_bytes(save.file.bytes[record + 4..record + 8].try_into().unwrap());
        let second =
            u32::from_le_bytes(save.file.bytes[record + 8..record + 12].try_into().unwrap());
        assert_eq!(locate(&save.file, first, second, false), Some(record));
    }
}
