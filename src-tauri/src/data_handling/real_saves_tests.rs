//! Checks every v0.8.0 reader and writer on real saves (ignored by default):
//! `BBSE_REAL_SAVES=/path/to/folder cargo test real_saves -- --ignored --nocapture`.

use super::{bytes, chalices, event_flags, research, save::SaveData, save_slots, shortcuts};
use std::path::{Path, PathBuf};

#[test]
#[ignore]
fn real_saves() {
    let Ok(folder) = std::env::var("BBSE_REAL_SAVES") else {
        return;
    };
    let folder = PathBuf::from(folder);
    let quest_ids: Vec<u32> = event_flags::npc_quests()
        .iter()
        .flat_map(|npc| npc.flags.iter().map(|flag| flag.id))
        .collect();
    for slot in 0..10 {
        let path = save_slots::character_file(&folder, slot);
        if !path.exists() {
            continue;
        }
        let mut save = SaveData::build(path.to_str().unwrap(), PathBuf::from("resources"))
            .unwrap_or_else(|error| panic!("{}: {error}", path.display()));
        let altars = chalices::altars(&save.file).unwrap();
        let states = shortcuts::states(&save.file).unwrap();
        let quests = event_flags::read(&save.file, &quest_ids);
        let map = bytes::map(&save.file);
        println!(
            "{}: altars {:?} | shortcuts open {}/{} | quest flags on {}/{} located {} | regions {}",
            path.file_name().unwrap().to_string_lossy(),
            altars
                .iter()
                .map(|altar| if altar.empty {
                    "empty".to_string()
                } else {
                    altar
                        .dungeon
                        .map(|index| chalices::catalogue()[index].glyph.clone())
                        .unwrap_or_else(|| format!("unlisted {}", altar.prefix))
                })
                .collect::<Vec<_>>(),
            states.iter().filter(|state| **state).count(),
            states.len(),
            quests.iter().filter(|state| **state == Some(true)).count(),
            quests.len(),
            quests.iter().filter(|state| state.is_some()).count(),
            map.regions.len(),
        );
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
        // Research item added and read back.
        let item = &research::catalogue().items[0];
        save.inventory
            .add_item(&mut save.file, item.id, 1, false)
            .unwrap();
        let temp = std::env::temp_dir().join(format!("bbse-real-{slot}"));
        std::fs::write(&temp, &save.file.bytes).unwrap();
        let reread = SaveData::build(temp.to_str().unwrap(), PathBuf::from("resources")).unwrap();
        let _ = std::fs::remove_file(&temp);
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
    let system = folder.join("userdata0010");
    if system.exists() {
        let slots =
            save_slots::read_slots(&std::fs::read(&system).unwrap(), Some(Path::new(&folder)))
                .unwrap();
        for slot in &slots {
            println!(
                "slot {}: occupied {} name {:?} file {}",
                slot.slot, slot.occupied, slot.name, slot.file_exists
            );
        }
    }
}
