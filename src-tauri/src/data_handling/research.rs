//! Research records: items, Roaming weapons and armor pieces present in the
//! 1.09 parameters but not obtainable in normal play (Argagaes'
//! bloodborne-save-editor-tool, GPL-3.0, resources/research.json). None was
//! tested in game. Saves that already hold one display its research name.

use super::{article::ItemInfo, enums::ArticleType};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::sync::OnceLock;

#[derive(Deserialize, Serialize, Debug, Clone)]
pub struct ResearchEntry {
    pub id: u32,
    pub name: String,
    pub kind: String,
    #[serde(default)]
    pub image: String,
    #[serde(rename = "maxNum", default)]
    pub max_num: Option<u32>,
}

#[derive(Deserialize, Serialize, Debug, Clone)]
pub struct ResearchCatalogue {
    pub items: Vec<ResearchEntry>,
    pub weapons: Vec<ResearchEntry>,
    pub armors: Vec<ResearchEntry>,
}

pub fn catalogue() -> &'static ResearchCatalogue {
    static CATALOGUE: OnceLock<ResearchCatalogue> = OnceLock::new();
    CATALOGUE.get_or_init(|| {
        serde_json::from_str(include_str!("../../resources/research.json"))
            .expect("research.json is valid")
    })
}

fn info(entry: &ResearchEntry, extra: Option<serde_json::Value>) -> ItemInfo {
    ItemInfo {
        item_name: entry.name.clone(),
        item_desc: format!(
            "Research record ({}): present in the game parameters, never tested in game.",
            entry.kind
        ),
        item_img: entry.image.clone(),
        extra_info: extra,
    }
}

pub fn item_info(id: u32) -> Option<(ItemInfo, ArticleType)> {
    catalogue()
        .items
        .iter()
        .find(|entry| entry.id == id)
        .map(|entry| (info(entry, None), ArticleType::Key))
}

pub fn weapon_info(id: u32) -> Option<(ItemInfo, ArticleType)> {
    catalogue()
        .weapons
        .iter()
        .find(|entry| entry.id == id)
        .map(|entry| {
            let damage =
                json!({"physical": "-", "blood": "-", "arcane": "-", "fire": "-", "bolt": "-"});
            (
                info(
                    entry,
                    Some(json!({
                        "_base_damage": damage,
                        "damage": damage,
                        "upgrade_level": 0,
                        "imprint": null,
                        "research": true,
                    })),
                ),
                ArticleType::RightHand,
            )
        })
}

pub fn armor_info(id: u32) -> Option<(ItemInfo, ArticleType)> {
    catalogue()
        .armors
        .iter()
        .find(|entry| entry.id == id)
        .map(|entry| (info(entry, Some(blank_armor_stats())), ArticleType::Armor))
}

/// Same fields as a catalogue armor piece, every value unknown ("-").
fn blank_armor_stats() -> serde_json::Value {
    fn blank(value: &serde_json::Value) -> serde_json::Value {
        match value {
            serde_json::Value::Object(map) => {
                serde_json::Value::Object(map.iter().map(|(k, v)| (k.clone(), blank(v))).collect())
            }
            _ => json!("-"),
        }
    }
    let sample = super::catalogs::armors()
        .as_object()
        .and_then(|armors| armors.values().next())
        .cloned()
        .unwrap_or_default();
    json!({
        "physicalDefense": blank(&sample["physicalDefense"]),
        "elementalDefense": blank(&sample["elementalDefense"]),
        "resistance": blank(&sample["resistance"]),
        "beasthood": blank(&sample["beasthood"]),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn research_records_do_not_shadow_the_game_catalogue() {
        let research = catalogue();
        assert_eq!(research.items.len(), 52);
        assert_eq!(research.weapons.len(), 26);
        assert_eq!(research.armors.len(), 24);
        let path = std::path::PathBuf::from("resources");
        for entry in &research.items {
            assert!(
                super::super::inventory::get_info_item(entry.id, &path)
                    .map(|(info, _)| info.item_name == entry.name)
                    .unwrap_or(false),
                "{}",
                entry.name
            );
        }
        for entry in &research.weapons {
            let (info, _) = super::super::inventory::get_info_weapon(entry.id, &path).unwrap();
            assert_eq!(info.item_name, entry.name);
        }
    }

    #[test]
    fn research_records_can_be_added_and_read_back() {
        // Equipment needs a reusable block: take the first test save that has one.
        let roaming = catalogue().weapons[1].clone();
        let mut tried = 0;
        for name in [
            "testsave0",
            "testsave1",
            "testsave2",
            "testsave3",
            "testsave9",
        ] {
            let Ok(mut save) = crate::data_handling::save::SaveData::build(
                &format!("saves/{name}"),
                std::path::PathBuf::from("resources"),
            ) else {
                continue;
            };
            save.inventory
                .add_item(&mut save.file, 800, 1, false)
                .unwrap();
            if save.add_direct_equipment(roaming.id, false).is_err() {
                continue;
            }
            tried += 1;
            let path = std::env::temp_dir().join(format!("bbse-research-{}", std::process::id()));
            std::fs::write(&path, &save.file.bytes).unwrap();
            let reread = crate::data_handling::save::SaveData::build(
                path.to_str().unwrap(),
                std::path::PathBuf::from("resources"),
            );
            let _ = std::fs::remove_file(&path);
            let reread = match reread {
                Ok(save) => save,
                Err(error) => panic!("{name}: {error}"),
            };
            let names: Vec<String> = reread
                .inventory
                .articles
                .values()
                .flatten()
                .map(|article| article.info.item_name.clone())
                .collect();
            assert!(names.iter().any(|n| n == "Point Forward"), "{name}");
            assert!(names.iter().any(|n| n == &roaming.name), "{name}");
            break;
        }
        assert_eq!(tried, 1, "no test save accepted an equipment addition");
    }
}
