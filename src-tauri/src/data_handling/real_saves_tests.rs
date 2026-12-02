//! Checks every v0.8.0 reader and writer on whole saves. By default it runs on
//! test saves of src-tauri/saves laid out as a save folder; to check a real
//! folder (copied first, never changed):
//! `BBSE_REAL_SAVES=/path/to/folder cargo test real_saves -- --nocapture`.

use super::{bytes, chalices, event_flags, research, save::SaveData, save_slots, shortcuts};
use crate::commands::slots::read_name;
use std::path::{Path, PathBuf};

/// Test saves copied as userdata0000 to userdata0003, with a system file
/// listing them (levels read from the saves).
fn bundled_folder(dir: &Path) {
    let mut entries = Vec::new();
    for (slot, name) in ["testsave5", "testsave9", "testsave0", "testsave3"]
        .iter()
        .enumerate()
    {
        let target = save_slots::character_file(dir, slot);
        std::fs::copy(format!("saves/{name}"), &target).unwrap();
        let save = SaveData::inspect(target.to_str().unwrap(), PathBuf::from("resources")).unwrap();
        let level = save
            .stats
            .iter()
            .find(|stat| stat.name == "Level")
            .unwrap()
            .value;
        entries.push((slot, save.username.string.clone(), level));
    }
    let entries: Vec<(usize, &str, u32)> = entries
        .iter()
        .map(|(slot, name, level)| (*slot, name.as_str(), *level))
        .collect();
    std::fs::write(dir.join("userdata0010"), save_slots::test_system(&entries)).unwrap();
}

/// Working copy of the folder: character files and the system file only.
fn working_copy(folder: &Path) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("bbse-real-saves-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    match std::env::var("BBSE_REAL_SAVES") {
        Ok(_) => {
            for slot in 0..=10 {
                let name = format!("userdata00{slot:02}");
                if folder.join(&name).exists() {
                    std::fs::copy(folder.join(&name), dir.join(&name)).unwrap();
                }
            }
        }
        Err(_) => bundled_folder(&dir),
    }
    dir
}

#[test]
fn real_saves() {
    let source = std::env::var("BBSE_REAL_SAVES")
        .map(PathBuf::from)
        .unwrap_or_default();
    let folder = working_copy(&source);
    let quest_ids: Vec<u32> = event_flags::npc_quests()
        .iter()
        .flat_map(|npc| npc.flags.iter().map(|flag| flag.id))
        .collect();
    let mut levels = std::collections::HashMap::new();
    for slot in 0..10 {
        let path = save_slots::character_file(&folder, slot);
        if !path.exists() {
            continue;
        }
        let mut save = SaveData::inspect(path.to_str().unwrap(), PathBuf::from("resources"))
            .unwrap_or_else(|error| panic!("{}: {error}", path.display()));
        let level = save
            .stats
            .iter()
            .find(|stat| stat.name == "Level")
            .unwrap()
            .value;
        levels.insert(slot, (save.username.string.clone(), level));
        let altars = chalices::altars(&save.file).unwrap();
        let states = shortcuts::states(&save.file).unwrap();
        let quests = event_flags::read(&save.file, &quest_ids);
        let map = bytes::map(&save.file);
        println!(
            "userdata000{slot}: {} level {level} | altars used {} | shortcuts open {}/{} | quest flags on {}/{} located {} | regions {}",
            save.username.string,
            altars.iter().filter(|altar| !altar.empty).count(),
            states.iter().filter(|state| **state).count(),
            states.len(),
            quests.iter().filter(|state| **state == Some(true)).count(),
            quests.len(),
            quests.iter().filter(|state| state.is_some()).count(),
            map.regions.len(),
        );
        let world = crate::commands::slots::world_summary(&save.file);
        assert_eq!(
            world["shortcuts"].as_array().map(Vec::len),
            Some(shortcuts::catalogue().len())
        );
        assert_eq!(world["altars"].as_array().map(Vec::len), Some(altars.len()));
        // Hex write on a playtime byte, read back through the parser.
        let next = bytes::write(&save, 8, &[save.file.bytes[8] ^ 1]).unwrap();
        assert_eq!(next.file.bytes.len(), save.file.bytes.len());
        // Altar, shortcut and quest writes stay in place.
        let farming = chalices::catalogue()
            .iter()
            .find(|dungeon| dungeon.category == "farming")
            .unwrap();
        let length = save.file.bytes.len();
        chalices::assign(&mut save.file, 6, farming.index, false).unwrap();
        shortcuts::apply(
            &mut save.file,
            &[shortcuts::ShortcutChange {
                event_flag: shortcuts::catalogue()[0].event_flag,
                open: true,
            }],
        )
        .unwrap();
        event_flags::write(
            &mut save.file,
            &[event_flags::FlagChange {
                flag: 1360,
                on: true,
            }],
        )
        .unwrap();
        assert_eq!(save.file.bytes.len(), length);
        // Research item added and read back (when the inventory has room
        // for a new equipment block).
        let item = &research::catalogue().items[0];
        if save
            .inventory
            .add_item(&mut save.file, item.id, 1, false)
            .is_ok()
        {
            let temp = folder.join(format!("research-{slot}"));
            std::fs::write(&temp, &save.file.bytes).unwrap();
            let reread =
                SaveData::inspect(temp.to_str().unwrap(), PathBuf::from("resources")).unwrap();
            std::fs::remove_file(&temp).unwrap();
            assert!(reread
                .inventory
                .articles
                .values()
                .flatten()
                .any(|article| article.info.item_name == item.name));
            assert_eq!(
                chalices::altars(&reread.file).unwrap()[5].dungeon,
                Some(farming.index)
            );
        }
    }

    let system_path = folder.join("userdata0010");
    let slots =
        save_slots::read_slots(&std::fs::read(&system_path).unwrap(), Some(&folder)).unwrap();
    for slot in &slots {
        println!(
            "slot {}: occupied {} name {:?} level {:?} file {}",
            slot.slot, slot.occupied, slot.name, slot.level, slot.file_exists
        );
        // The load-menu level of the table is the level of the character.
        if let Some((name, level)) = levels.get(&slot.slot) {
            if slot.occupied && &slot.name == name {
                assert_eq!(slot.level, Some(*level), "slot {}", slot.slot);
            }
        }
    }

    // Move, then delete, a character other than slot 0 (taken as the open one).
    let reader = |path: &Path| read_name(path, Path::new("resources"));
    let from = slots
        .iter()
        .find(|slot| {
            slot.slot > 0
                && slot.occupied
                && slot.file_exists
                && levels
                    .get(&slot.slot)
                    .is_some_and(|(name, _)| name == &slot.name)
        })
        .map(|slot| slot.slot)
        .expect("a character to move");
    let to = slots
        .iter()
        .find(|slot| !slot.occupied && !slot.file_exists)
        .map(|slot| slot.slot)
        .expect("a free slot");
    let moved = save_slots::move_character(&system_path, from, to, Some(0), reader).unwrap();
    assert_eq!(reader(&moved).unwrap(), levels[&from].0);
    let after =
        save_slots::read_slots(&std::fs::read(&system_path).unwrap(), Some(&folder)).unwrap();
    assert!(after[to].occupied && !after[from].occupied && !after[from].file_exists);
    assert_eq!(after[to].level, Some(levels[&from].1));
    let kept = save_slots::delete_character(&system_path, to, Some(0), reader)
        .unwrap()
        .unwrap();
    assert!(kept.exists());
    let after =
        save_slots::read_slots(&std::fs::read(&system_path).unwrap(), Some(&folder)).unwrap();
    assert!(!after[to].occupied && !after[to].file_exists);
    assert!(save_slots::delete_character(&system_path, 0, Some(0), reader).is_err());
    std::fs::remove_dir_all(&folder).unwrap();
}

/// Every entry of the Research catalogue added to a copy of each test save
/// (one entry per copy), written, read back and found under its research
/// name. With `BBSE_REAL_SAVES`, the character files of that folder are used.
#[test]
fn research_entries_on_saves() {
    use super::enums::Location;
    let saves: Vec<PathBuf> = match std::env::var("BBSE_REAL_SAVES") {
        Ok(folder) => (0..10)
            .map(|slot| save_slots::character_file(Path::new(&folder), slot))
            .filter(|path| path.exists())
            .collect(),
        Err(_) => ["testsave5", "testsave9", "testsave0", "testsave3"]
            .iter()
            .map(|name| PathBuf::from(format!("saves/{name}")))
            .collect(),
    };
    let dir = std::env::temp_dir().join(format!("bbse-research-all-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let catalogue = research::catalogue();
    let mut added = 0;
    let mut covered = std::collections::HashSet::new();
    for path in &saves {
        let base = SaveData::inspect(path.to_str().unwrap(), PathBuf::from("resources")).unwrap();
        let families = [
            ("items", &catalogue.items),
            ("weapons", &catalogue.weapons),
            ("armors", &catalogue.armors),
        ];
        for (family, entries) in families {
            for entry in entries.iter() {
                let mut save =
                    SaveData::inspect(path.to_str().unwrap(), PathBuf::from("resources")).unwrap();
                let result = if family == "items" {
                    save.inventory
                        .add_item(&mut save.file, entry.id, 1, false)
                        .map(|_| ())
                } else {
                    save.add_direct_equipment_at(entry.id, family == "armors", Location::Inventory)
                        .map(|_| ())
                };
                if let Err(error) = result {
                    // A save may hold no room for one more equipment block.
                    println!(
                        "{}: {} {} not added: {error}",
                        path.display(),
                        family,
                        entry.id
                    );
                    continue;
                }
                let temp = dir.join(format!("{family}-{}", entry.id));
                std::fs::write(&temp, &save.file.bytes).unwrap();
                let reread = SaveData::inspect(temp.to_str().unwrap(), PathBuf::from("resources"))
                    .unwrap_or_else(|error| panic!("{family} {} unreadable: {error}", entry.id));
                std::fs::remove_file(&temp).unwrap();
                let count = |save: &SaveData| {
                    save.inventory
                        .articles
                        .values()
                        .flatten()
                        .filter(|article| article.id == entry.id)
                        .count()
                };
                assert!(
                    count(&reread) > count(&base),
                    "{} {} {} missing after reading back",
                    path.display(),
                    family,
                    entry.id
                );
                added += 1;
                covered.insert((family, entry.id));
            }
        }
    }
    std::fs::remove_dir_all(&dir).unwrap();
    println!("research entries added and read back: {added}");
    // Each entry was added to at least one save. Real saves may have no
    // room left for one more equipment block: there, the items must pass.
    let expected = if std::env::var("BBSE_REAL_SAVES").is_ok() {
        catalogue.items.len()
    } else {
        catalogue.items.len() + catalogue.weapons.len() + catalogue.armors.len()
    };
    assert!(covered.len() >= expected, "{} of {expected}", covered.len());
}
