//! Tests of inventory.rs.

use super::*;

#[cfg(test)]
mod tests {
    use super::*;
    use crate::data_handling::{
        enums::SlotShape,
        slots::parse_equipped_gems,
        upgrades::parse_upgrades,
        utils::test_utils::{build_save_data, check_bytes},
    };

    #[test]
    fn inventory_edit_item() {
        let mut save = build_save_data("testsave0");
        assert!(check_bytes(
            &save.file,
            0x89cc,
            &[0x48, 0x80, 0xCF, 0xA8, 0x64, 0, 0, 0xB0, 0x64, 0, 0, 0x40, 0x01, 0, 0, 0]
        ));
        //Try to edit a key item
        let result = save
            .inventory
            .edit_item(&mut save.file, 107, 0x0fa9, 0xAABBCCDD, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: Key items cannot be edited."
            );
        }
        //Try wrong index
        let result = save
            .inventory
            .edit_item(&mut save.file, 0xAA, 0x64, 0xAABBCCDD, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: The Article was not found in the inventory."
            );
        }

        save.inventory
            .edit_item(&mut save.file, 0x48, 0x64, 0xAABBCCDD, false)
            .unwrap();
        assert!(check_bytes(
            &save.file,
            0x89cc,
            &[0x48, 0x80, 0xCF, 0xA8, 0x64, 0, 0, 0xB0, 0x64, 0, 0, 0x40, 0xDD, 0xCC, 0xBB, 0xAA]
        ));
        assert_eq!(
            save.inventory
                .articles
                .get(&ArticleType::Consumable)
                .unwrap()[0]
                .amount,
            0xAABBCCDD
        );
    }

    #[test]
    fn test_parse_key_inventory() {
        let save = build_save_data("testsave0");
        let keys = save.inventory.articles.get(&ArticleType::Key).unwrap();
        assert_eq!(keys.len(), 7);

        //Item N0
        assert_eq!(keys[0].number, 107);
        assert_eq!(keys[0].id, u32::from_le_bytes([0xa9, 0x0f, 0x00, 0x00]));
        assert_eq!(
            keys[0].first_part,
            u32::from_le_bytes([0xa9, 0x0f, 0x00, 0xb0])
        );
        assert_eq!(
            keys[0].second_part,
            u32::from_le_bytes([0xa9, 0x0f, 0x00, 0x40])
        );
        assert_eq!(keys[0].amount, u32::from_le_bytes([0x01, 0x00, 0x00, 0x00]));
        assert_eq!(keys[0].article_type, ArticleType::Key);

        //Item N1
        assert_eq!(keys[1].number, 6);
        assert_eq!(keys[1].id, u32::from_le_bytes([0x12, 0x10, 0x00, 0x00]));
        assert_eq!(
            keys[1].first_part,
            u32::from_le_bytes([0x12, 0x10, 0x00, 0xb0])
        );
        assert_eq!(
            keys[1].second_part,
            u32::from_le_bytes([0x12, 0x10, 0x00, 0x40])
        );
        assert_eq!(keys[1].amount, u32::from_le_bytes([0x01, 0x00, 0x00, 0x00]));
        assert_eq!(keys[1].article_type, ArticleType::Key);

        //Item N2
        assert_eq!(keys[2].number, 0);
        assert_eq!(keys[2].id, u32::from_le_bytes([0xd8, 0x10, 0x00, 0x00]));
        assert_eq!(
            keys[2].first_part,
            u32::from_le_bytes([0xd8, 0x10, 0x00, 0xb0])
        );
        assert_eq!(
            keys[2].second_part,
            u32::from_le_bytes([0xd8, 0x10, 0x00, 0x40])
        );
        assert_eq!(keys[2].amount, u32::from_le_bytes([0x01, 0x00, 0x00, 0x00]));
        assert_eq!(keys[2].article_type, ArticleType::Key);

        //Item N3
        assert_eq!(keys[3].number, 1);
        assert_eq!(keys[3].id, u32::from_le_bytes([0x0e, 0x10, 0x00, 0x00]));
        assert_eq!(
            keys[3].first_part,
            u32::from_le_bytes([0x0e, 0x10, 0x00, 0xb0])
        );
        assert_eq!(
            keys[3].second_part,
            u32::from_le_bytes([0x0e, 0x10, 0x00, 0x40])
        );
        assert_eq!(keys[3].amount, u32::from_le_bytes([0x01, 0x00, 0x00, 0x00]));
        assert_eq!(keys[3].article_type, ArticleType::Key);

        //Item N4
        assert_eq!(keys[4].number, 2);
        assert_eq!(keys[4].id, u32::from_le_bytes([0xa0, 0x0f, 0x00, 0x00]));
        assert_eq!(
            keys[4].first_part,
            u32::from_le_bytes([0xa0, 0x0f, 0x00, 0xb0])
        );
        assert_eq!(
            keys[4].second_part,
            u32::from_le_bytes([0xa0, 0x0f, 0x00, 0x40])
        );
        assert_eq!(keys[4].amount, u32::from_le_bytes([0x01, 0x00, 0x00, 0x00]));
        assert_eq!(keys[4].article_type, ArticleType::Key);

        //Item N5
        assert_eq!(keys[5].number, 3);
        assert_eq!(keys[5].id, u32::from_le_bytes([0x07, 0x10, 0x00, 0x00]));
        assert_eq!(
            keys[5].first_part,
            u32::from_le_bytes([0x07, 0x10, 0x00, 0xb0])
        );
        assert_eq!(
            keys[5].second_part,
            u32::from_le_bytes([0x07, 0x10, 0x00, 0x40])
        );
        assert_eq!(keys[5].amount, u32::from_le_bytes([0x01, 0x00, 0x00, 0x00]));
        assert_eq!(keys[5].article_type, ArticleType::Key);

        //Item N6
        assert_eq!(keys[6].number, 4);
        assert_eq!(keys[6].id, u32::from_le_bytes([0xab, 0x0f, 0x00, 0x00]));
        assert_eq!(
            keys[6].first_part,
            u32::from_le_bytes([0xab, 0x0f, 0x00, 0xb0])
        );
        assert_eq!(
            keys[6].second_part,
            u32::from_le_bytes([0xab, 0x0f, 0x00, 0x40])
        );
        assert_eq!(keys[6].amount, u32::from_le_bytes([0x01, 0x00, 0x00, 0x00]));
        assert_eq!(keys[6].article_type, ArticleType::Key);
    }

    #[test]
    fn inventory_add_item() {
        let mut save = build_save_data("testsave0");
        assert_eq!(
            save.inventory
                .articles
                .get(&ArticleType::Consumable)
                .unwrap()
                .len(),
            17
        );
        assert!(check_bytes(
            &save.file,
            0x8ccc,
            &[
                0x78, 0xff, 0xff, 0xff, 0x00, 0x00, 0x00, 0x00, 0xff, 0xff, 0xff, 0xff, 0x00, 0x00,
                0x00, 0x00
            ]
        ));
        //Try to add an invalid item
        let result = save.inventory.add_item(&mut save.file, 0x00, 0x00, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: failed to find info for the item."
            );
        }

        //Add to the storage
        assert!(save
            .inventory
            .add_item(
                &mut save.file,
                u32::from_le_bytes([0x60, 0x04, 0x00, 0x00]),
                32,
                true
            )
            .is_ok());

        //Add to the inventory
        save.inventory
            .add_item(
                &mut save.file,
                u32::from_le_bytes([0x60, 0x04, 0x00, 0x00]),
                32,
                false,
            )
            .unwrap();
        assert_eq!(
            save.inventory
                .articles
                .get(&ArticleType::Consumable)
                .unwrap()
                .len(),
            19
        );
        assert!(check_bytes(
            &save.file,
            0x8ccc,
            &[
                0x78, 0xff, 0xff, 0xff, 0x60, 0x04, 0x00, 0xb0, 0x60, 0x04, 0x00, 0x40, 0x20, 0x00,
                0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xff, 0xff, 0xff, 0xff,
                0x00, 0x00, 0x00, 0x00
            ]
        ));

        let mut upgrades = parse_upgrades(&save.file);
        let mut slots = parse_equipped_gems(&mut save.file, &mut upgrades);
        let inventory = Inventory::build(
            &save.file,
            save.file.offsets.inventory,
            save.file.offsets.key_inventory,
            &mut upgrades,
            &mut slots,
        );
        let consumables = inventory.articles.get(&ArticleType::Consumable).unwrap();
        let new_item = consumables.last().unwrap();
        assert_eq!(new_item.number, 120);
        assert_eq!(new_item.id, u32::from_le_bytes([0x60, 0x04, 0x00, 0x00]));
        assert_eq!(
            new_item.first_part,
            u32::from_le_bytes([0x60, 0x04, 0x00, 0xb0])
        );
        assert_eq!(
            new_item.second_part,
            u32::from_le_bytes([0x60, 0x04, 0x00, 0x40])
        );
        assert_eq!(
            new_item.amount,
            u32::from_le_bytes([0x20, 0x00, 0x00, 0x00])
        );
        assert_eq!(new_item.article_type, ArticleType::Consumable);

        //Add to a save without items in its storage
        let mut save = build_save_data("testsave7");
        save.storage
            .add_item(
                &mut save.file,
                u32::from_le_bytes([0x60, 0x04, 0x00, 0x00]),
                32,
                true,
            )
            .unwrap();
        let consumables = save.storage.articles.get(&ArticleType::Consumable).unwrap();
        let new_item = consumables.last().unwrap();
        assert_eq!(new_item.number, 1);
        assert_eq!(new_item.id, u32::from_le_bytes([0x60, 0x04, 0x00, 0x00]));
        assert_eq!(
            new_item.first_part,
            u32::from_le_bytes([0x60, 0x04, 0x00, 0xb0])
        );
        assert_eq!(
            new_item.second_part,
            u32::from_le_bytes([0x60, 0x04, 0x00, 0x40])
        );
        assert_eq!(
            new_item.amount,
            u32::from_le_bytes([0x20, 0x00, 0x00, 0x00])
        );
        assert_eq!(new_item.article_type, ArticleType::Consumable);
    }

    #[test]
    fn full_inventory_rejects_item_without_changing_bytes_or_offsets() {
        let mut save = build_save_data("testsave0");
        let (start, end) = save.file.offsets.inventory;
        for offset in (start..end - 4).step_by(16) {
            save.file.bytes[offset + 4..offset + 16].fill(0xAA);
        }
        let bytes_before = save.file.bytes.clone();
        let offsets_before = save.file.offsets.clone();

        let result = save.inventory.add_item(&mut save.file, 0x460, 1, false);

        assert!(result.is_err());
        assert_eq!(save.file.bytes, bytes_before);
        assert_eq!(save.file.offsets, offsets_before);
    }

    #[test]
    fn duplicate_item_quantity_edit_targets_its_record_number() {
        let mut save = build_save_data("testsave0");
        let id = 0x460;
        save.inventory
            .add_item(&mut save.file, id, 11, false)
            .unwrap();
        save.inventory
            .add_item(&mut save.file, id, 22, false)
            .unwrap();

        let consumables = save
            .inventory
            .articles
            .get(&ArticleType::Consumable)
            .unwrap();
        let matching: Vec<_> = consumables.iter().filter(|item| item.id == id).collect();
        let first_number = matching[matching.len() - 2].number;
        let second_number = matching[matching.len() - 1].number;

        save.inventory
            .edit_item(&mut save.file, second_number, id, 77, false)
            .unwrap();

        let consumables = save
            .inventory
            .articles
            .get(&ArticleType::Consumable)
            .unwrap();
        assert_eq!(
            consumables
                .iter()
                .find(|item| item.id == id && item.number == first_number)
                .unwrap()
                .amount,
            11
        );
        assert_eq!(
            consumables
                .iter()
                .find(|item| item.id == id && item.number == second_number)
                .unwrap()
                .amount,
            77
        );
    }

    #[test]
    fn test_equipped_gems() {
        //This tests if Inventory::build allocates gems correctly
        //(To the player inventory, storage, and weapon slots)
        let save = build_save_data("testsave9");

        //Inventory:
        let gems = save.inventory.upgrades.get(&UpgradeType::Gem).unwrap();
        let runes = save.inventory.upgrades.get(&UpgradeType::Rune).unwrap();
        assert_eq!(runes[0].id, u32::from_le_bytes([0x72, 0x00, 0x80, 0xC0]));
        assert_eq!(
            runes[0].source,
            u32::from_le_bytes([0x4a, 0x0d, 0x03, 0x80])
        );

        //This rune is equipped
        //assert_eq!(runes[1].id, u32::from_le_bytes([0x76, 0x00, 0x80, 0xC0]));
        //assert_eq!(runes[1].source, u32::from_le_bytes([0x40, 0x0d, 0x03, 0x80]));

        //This rune is equipped
        //assert_eq!(runes[2].id, u32::from_le_bytes([0x77, 0x00, 0x80, 0xC0]));
        //assert_eq!(runes[2].source, u32::from_le_bytes([0xbf, 0x92, 0x01, 0x80]));

        assert_eq!(gems[0].id, u32::from_le_bytes([0x73, 0x00, 0x80, 0xC0]));
        assert_eq!(gems[0].source, u32::from_le_bytes([0xf0, 0x49, 0x02, 0x80]));

        assert_eq!(gems[1].id, u32::from_le_bytes([0x70, 0x00, 0x80, 0xC0]));
        assert_eq!(gems[1].source, u32::from_le_bytes([0xf2, 0x49, 0x02, 0x80]));

        //Storage:
        let gems = save.storage.upgrades.get(&UpgradeType::Gem).unwrap();

        assert_eq!(gems[0].id, u32::from_le_bytes([0x71, 0x00, 0x80, 0xC0]));
        assert_eq!(gems[0].source, u32::from_le_bytes([0x48, 0xe8, 0x01, 0x80]));

        assert_eq!(gems[1].id, u32::from_le_bytes([0x75, 0x00, 0x80, 0xC0]));
        assert_eq!(gems[1].source, u32::from_le_bytes([0x1a, 0xf0, 0x01, 0x80]));

        //Equipped gems
        let weapons = save
            .inventory
            .articles
            .get(&ArticleType::RightHand)
            .unwrap();
        assert_eq!(weapons[0].id, 5000300);
        let slots = weapons[0].slots.clone().unwrap();

        //Slot 1
        assert_eq!(slots[0].shape, SlotShape::Radial);
        let gem = slots[0].gem.clone().unwrap();
        assert_eq!(gem.id, u32::from_le_bytes([0x74, 0x00, 0x80, 0xc0]));
        assert_eq!(gem.shape, String::from("Radial"));
        let info = gem.info.clone();
        assert_eq!(info.name, String::from("Tempering Blood Gemstone (2)"));
        assert_eq!(info.effect, String::from("Physical ATK UP +7.3%"));
        assert_eq!(info.rating, 7);
        assert_eq!(info.level, 2);
        assert_eq!(info.note, String::from(""));

        //Slot 2
        assert_eq!(slots[1].shape, SlotShape::Radial);
        let gem = slots[1].gem.clone().unwrap();
        assert_eq!(gem.id, u32::from_le_bytes([0x6f, 0x00, 0x80, 0xc0]));
        assert_eq!(gem.shape, String::from("Radial"));
        let info = gem.info.clone();
        assert_eq!(info.name, String::from("Tempering Blood Gemstone (3)"));
        assert_eq!(info.effect, String::from("Physical ATK UP +9.5%"));
        assert_eq!(info.rating, 9);
        assert_eq!(info.level, 3);
        assert_eq!(info.note, String::from(""));

        //Slot 3
        assert_eq!(slots[2].shape, SlotShape::Closed);
        assert!(slots[2].gem.is_none());

        //Slot 4
        assert_eq!(slots[3].shape, SlotShape::Closed);
        assert!(slots[3].gem.is_none());

        //Slot 5
        assert_eq!(slots[4].shape, SlotShape::Closed);
        assert!(slots[4].gem.is_none());
    }

    #[test]
    fn inventory_add_upgrade() {
        let mut save = build_save_data("testsave0");
        let runes = save.inventory.upgrades.get(&UpgradeType::Rune).unwrap();
        let rune = runes[0].clone();
        assert_eq!(runes.len(), 1);
        assert!(check_bytes(
            &save.file,
            0x8ccc,
            &[
                0x78, 0xff, 0xff, 0xff, 0x00, 0x00, 0x00, 0x00, 0xff, 0xff, 0xff, 0xff, 0x00, 0x00,
                0x00, 0x00
            ]
        ));

        //Add to the inventory
        save.inventory
            .add_upgrade(&mut save.file, rune.clone(), false)
            .unwrap();
        let runes = save.inventory.upgrades.get(&UpgradeType::Rune).unwrap();
        let mut rune2 = runes[1].clone();
        rune2.index = 0;
        assert_eq!(rune, rune2);
        assert_eq!(runes.len(), 2);
        assert!(check_bytes(
            &save.file,
            0x8ccc,
            &[
                0x78, 0xff, 0xff, 0xff, 0x42, 0x00, 0x80, 0xc0, 0xbf, 0x92, 0x01, 0x80, 0x01, 0x00,
                0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xff, 0xff, 0xff, 0xff,
                0x00, 0x00, 0x00, 0x00
            ]
        ));

        //Add to a save without items in its storage
        let mut save = build_save_data("testsave7");
        save.storage
            .add_upgrade(&mut save.file, rune, true)
            .unwrap();
        let runes = save.storage.upgrades.get(&UpgradeType::Rune).unwrap();
        let new_rune = runes.last().unwrap();
        assert_eq!(new_rune.number, 1);
        assert_eq!(new_rune.id, u32::from_le_bytes([0x42, 0x00, 0x80, 0xc0]));
    }

    #[test]
    fn inventory_unequip_gem() {
        let mut save = build_save_data("testsave9");

        //Test error cases
        let result =
            save.inventory
                .unequip_gem(&mut save.file, ArticleType::Chalice, 500, 500, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: There are no articles of the specified type."
            );
        }

        let result =
            save.inventory
                .unequip_gem(&mut save.file, ArticleType::RightHand, 500, 500, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: article_index is invalid."
            );
        }

        let result =
            save.inventory
                .unequip_gem(&mut save.file, ArticleType::Consumable, 0, 500, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: The article has no slots."
            );
        }

        let result =
            save.inventory
                .unequip_gem(&mut save.file, ArticleType::RightHand, 0, 500, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: slot_index is invalid."
            );
        }

        let result =
            save.inventory
                .unequip_gem(&mut save.file, ArticleType::RightHand, 0, 4, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: The specified slot does not have a gem."
            );
        }

        let hunter_axe = save
            .inventory
            .articles
            .get_mut(&ArticleType::RightHand)
            .unwrap()
            .get_mut(0)
            .unwrap();
        let backup = hunter_axe.first_part;
        hunter_axe.first_part = 0;
        let result =
            save.inventory
                .unequip_gem(&mut save.file, ArticleType::RightHand, 0, 0, false);
        let hunter_axe = save
            .inventory
            .articles
            .get_mut(&ArticleType::RightHand)
            .unwrap()
            .get_mut(0)
            .unwrap();
        hunter_axe.first_part = backup;
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: Failed to find the article in the file data."
            );
        }

        let hunter_axe = save
            .inventory
            .articles
            .get_mut(&ArticleType::RightHand)
            .unwrap()
            .get_mut(0)
            .unwrap();
        let gem = hunter_axe.slots.as_ref().unwrap()[0].clone().gem.unwrap();
        //Slots of the hunter axe
        assert!(check_bytes(
            &save.file,
            0x1570,
            &[
                0xd0, 0x01, 0x80, 0x80, 0x6c, 0x4c, 0x4c, 0x00, 0xfa, 0x00, 0x00, 0x00, 0x00, 0x00,
                0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x74, 0x00, 0x80, 0xc0,
                0x01, 0x00, 0x00, 0x00, 0x6f, 0x00, 0x80, 0xc0, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00,
                0x00, 0x00, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x80,
                0x00, 0x00, 0x00, 0x00, 0xd1, 0x01, 0x80, 0x80, 0x00, 0x12, 0x7a, 0x00, 0xfa, 0x00,
                0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x80,
                0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
                0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00,
                0x00, 0x00, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0xd2, 0x01, 0x80, 0x90, 0x40, 0x19,
                0x01, 0x10,
            ]
        ));
        //Empty slot of the inventory
        assert!(check_bytes(
            &save.file,
            0x9158,
            &[
                0x68, 0x80, 0x93, 0xb9, 0x00, 0x00, 0x00, 0x00, 0xff, 0xff, 0xff, 0xff, 0x00, 0x00,
                0x00, 0x00
            ]
        ));

        save.inventory
            .unequip_gem(&mut save.file, ArticleType::RightHand, 0, 0, false)
            .unwrap();
        let mut upgrades = parse_upgrades(&save.file);
        let mut slots = parse_equipped_gems(&mut save.file, &mut upgrades);
        let mut inventory = Inventory::build(
            &save.file,
            save.file.offsets.inventory,
            save.file.offsets.key_inventory,
            &mut upgrades,
            &mut slots,
        );
        let new_gem = inventory
            .upgrades
            .get_mut(&UpgradeType::Gem)
            .unwrap()
            .get_mut(1)
            .unwrap();
        new_gem.number = gem.number;
        new_gem.index = gem.index;
        assert_eq!(*new_gem, gem);

        let hunter_axe = save
            .inventory
            .articles
            .get_mut(&ArticleType::RightHand)
            .unwrap()
            .get_mut(0)
            .unwrap();
        assert!(hunter_axe.slots.as_ref().unwrap()[0].clone().gem.is_none());
        assert!(check_bytes(
            &save.file,
            0x1570,
            &[
                0xd0, 0x01, 0x80, 0x80, 0x6c, 0x4c, 0x4c, 0x00, 0xfa, 0x00, 0x00, 0x00, 0x00, 0x00,
                0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
                0x01, 0x00, 0x00, 0x00, 0x6f, 0x00, 0x80, 0xc0, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00,
                0x00, 0x00, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x80,
                0x00, 0x00, 0x00, 0x00, 0xd1, 0x01, 0x80, 0x80, 0x00, 0x12, 0x7a, 0x00, 0xfa, 0x00,
                0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x80,
                0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
                0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00,
                0x00, 0x00, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0xd2, 0x01, 0x80, 0x90, 0x40, 0x19,
                0x01, 0x10,
            ]
        ));
        //The slot now has the gem
        assert!(check_bytes(
            &save.file,
            0x9158,
            &[
                0x68, 0x80, 0x93, 0xb9, 0x74, 0x00, 0x80, 0xc0, 0x62, 0xe4, 0x01, 0x80, 0x01, 0x00,
                0x00, 0x00
            ]
        ));
    }

    #[test]
    fn inventory_remove_upgrade() {
        let mut save = build_save_data("testsave9");
        //Test error cases
        let result = save
            .storage
            .remove_upgrade(&mut save.file, UpgradeType::Rune, 0, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: There are no upgrades of the specified type."
            );
        }

        let result = save
            .inventory
            .remove_upgrade(&mut save.file, UpgradeType::Rune, 999, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: upgrade_index is invalid."
            );
        }

        let gem = save
            .inventory
            .upgrades
            .get_mut(&UpgradeType::Gem)
            .unwrap()
            .get_mut(0)
            .unwrap();
        let backup = gem.id;
        gem.id = 0;
        let result = save
            .inventory
            .remove_upgrade(&mut save.file, UpgradeType::Gem, 0, false);
        let gem = save
            .inventory
            .upgrades
            .get_mut(&UpgradeType::Gem)
            .unwrap()
            .get_mut(0)
            .unwrap();
        gem.id = backup;
        let gem = gem.clone();
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: Failed to find the upgrade in the inventory."
            );
        }

        //The inventory has two gems
        let gems = save.inventory.upgrades.get(&UpgradeType::Gem).unwrap();
        assert_eq!(gems.len(), 2);
        assert!(check_bytes(
            &save.file,
            0x8fe8,
            &[
                0x51, 0x40, 0x89, 0x13, 0x73, 0x00, 0x80, 0xc0, 0xf0, 0x49, 0x02, 0x80, 0x01, 0x00,
                0x00, 0x00
            ]
        ));

        //Run the method
        let removed_gem = save
            .inventory
            .remove_upgrade(&mut save.file, UpgradeType::Gem, 0, false)
            .unwrap();

        //Now the slot is empty and there is only one gem
        assert!(check_bytes(
            &save.file,
            0x8fe8,
            &[0x51, 0x40, 0x89, 0x13, 0, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 0]
        ));
        let gems = save.inventory.upgrades.get(&UpgradeType::Gem).unwrap();
        assert_eq!(gems.len(), 1);
        assert_eq!(removed_gem, gem);

        //Rebuild the inventory to check the changes to file_data are valid
        let mut upgrades = parse_upgrades(&save.file);
        let mut slots = parse_equipped_gems(&mut save.file, &mut upgrades);
        let inventory = Inventory::build(
            &save.file,
            save.file.offsets.inventory,
            save.file.offsets.key_inventory,
            &mut upgrades,
            &mut slots,
        );
        let gems = inventory.upgrades.get(&UpgradeType::Gem).unwrap();
        assert_eq!(gems.len(), 1);
    }

    #[test]
    fn inventory_equip_gem() {
        let mut save = build_save_data("testsave9");

        //Test error cases
        let result =
            save.inventory
                .equip_gem(&mut save.file, 500, ArticleType::Chalice, 500, 500, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: There are no articles of the specified type."
            );
        }

        let result =
            save.inventory
                .equip_gem(&mut save.file, 500, ArticleType::RightHand, 500, 500, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: article_index is invalid."
            );
        }

        let result =
            save.inventory
                .equip_gem(&mut save.file, 500, ArticleType::Consumable, 0, 500, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: The article has no slots."
            );
        }

        let result =
            save.inventory
                .equip_gem(&mut save.file, 500, ArticleType::RightHand, 0, 500, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: slot_index is invalid."
            );
        }

        let result =
            save.inventory
                .equip_gem(&mut save.file, 500, ArticleType::RightHand, 0, 0, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: The specified slot already has a gem."
            );
        }

        let result =
            save.inventory
                .equip_gem(&mut save.file, 500, ArticleType::RightHand, 0, 4, false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: upgrade_index is invalid."
            );
        }

        let hunter_axe = save
            .inventory
            .articles
            .get_mut(&ArticleType::RightHand)
            .unwrap()
            .get_mut(0)
            .unwrap();
        let backup = hunter_axe.first_part;
        hunter_axe.first_part = 0;
        let result =
            save.inventory
                .equip_gem(&mut save.file, 500, ArticleType::RightHand, 0, 4, false);
        let hunter_axe = save
            .inventory
            .articles
            .get_mut(&ArticleType::RightHand)
            .unwrap()
            .get_mut(0)
            .unwrap();
        hunter_axe.first_part = backup;
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: Failed to find the article in the file data."
            );
        }

        //Get the gem to be equipped
        let gem = save.inventory.upgrades.get(&UpgradeType::Gem).unwrap()[0].clone();
        let hunter_axe = save
            .inventory
            .articles
            .get(&ArticleType::RightHand)
            .unwrap()
            .first()
            .unwrap();
        let slots = hunter_axe.slots.as_ref().unwrap();
        //The slot n4 is empty
        assert!(slots[4].gem.is_none());
        //The inventory has two gems
        assert_eq!(
            save.inventory
                .upgrades
                .get_mut(&UpgradeType::Gem)
                .unwrap()
                .len(),
            2
        );
        //Slots of the hunter axe
        assert!(check_bytes(
            &save.file,
            0x1570,
            &[
                0xd0, 0x01, 0x80, 0x80, 0x6c, 0x4c, 0x4c, 0x00, 0xfa, 0x00, 0x00, 0x00, 0x00, 0x00,
                0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x74, 0x00, 0x80, 0xc0,
                0x01, 0x00, 0x00, 0x00, 0x6f, 0x00, 0x80, 0xc0, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00,
                0x00, 0x00, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x80,
                0x00, 0x00, 0x00, 0x00,
            ]
        ));
        //Slot of the inventory with the gem
        assert!(check_bytes(
            &save.file,
            0x8fe8,
            &[
                0x51, 0x40, 0x89, 0x13, 0x73, 0x00, 0x80, 0xc0, 0xf0, 0x49, 0x02, 0x80, 0x01, 0x00,
                0x00, 0x00
            ]
        ));

        //Run the function
        save.inventory
            .equip_gem(&mut save.file, 0, ArticleType::RightHand, 0, 4, false)
            .unwrap();

        let hunter_axe = save
            .inventory
            .articles
            .get(&ArticleType::RightHand)
            .unwrap()
            .first()
            .unwrap();
        let slots = hunter_axe.slots.as_ref().unwrap();
        //Now the slot n4 contains the gem
        assert_eq!(*slots[4].gem.as_ref().unwrap(), gem);
        //And the inventory doesn't have that gem anymore
        assert_eq!(
            save.inventory
                .upgrades
                .get_mut(&UpgradeType::Gem)
                .unwrap()
                .len(),
            1
        );

        //Test again rebuilding the inventory
        let mut upgrades = parse_upgrades(&save.file);
        let mut slots = parse_equipped_gems(&mut save.file, &mut upgrades);
        let mut inventory = Inventory::build(
            &save.file,
            save.file.offsets.inventory,
            save.file.offsets.key_inventory,
            &mut upgrades,
            &mut slots,
        );
        assert_eq!(
            inventory.upgrades.get_mut(&UpgradeType::Gem).unwrap().len(),
            1
        );
        let hunter_axe = save
            .inventory
            .articles
            .get(&ArticleType::RightHand)
            .unwrap()
            .first()
            .unwrap();
        let slots = hunter_axe.slots.as_ref().unwrap();
        assert_eq!(*slots[4].gem.as_ref().unwrap(), gem);

        //Check the game is in the slots of the weapon
        assert!(check_bytes(
            &save.file,
            0x1570,
            &[
                0xd0, 0x01, 0x80, 0x80, 0x6c, 0x4c, 0x4c, 0x00, 0xfa, 0x00, 0x00, 0x00, 0x00, 0x00,
                0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x74, 0x00, 0x80, 0xc0,
                0x01, 0x00, 0x00, 0x00, 0x6f, 0x00, 0x80, 0xc0, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00,
                0x00, 0x00, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x80,
                0x73, 0x00, 0x80, 0xc0,
            ]
        ));

        //Now the slot in which the gem was is empty
        assert!(check_bytes(
            &save.file,
            0x8fe8,
            &[0x51, 0x40, 0x89, 0x13, 0, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 0]
        ));
    }
}

#[cfg(test)]
mod weapon_variant_catalogue_regression_tests {
    use super::*;
    use crate::data_handling::enums::Imprint;

    #[test]
    fn exact_weapon_variants_keep_their_catalogue_identity_after_upgrade_normalization() {
        let resources = PathBuf::new();
        let (base, base_type) = get_info_weapon(2_000_000, &resources).unwrap();
        let (uncanny, uncanny_type) = get_info_weapon(2_010_000, &resources).unwrap();
        let (lost, lost_type) = get_info_weapon(2_020_100, &resources).unwrap();

        assert_eq!(base_type, ArticleType::RightHand);
        assert_eq!(uncanny_type, ArticleType::RightHand);
        assert_eq!(lost_type, ArticleType::RightHand);
        assert_eq!(base.item_name, "Chikage");
        assert_eq!(uncanny.item_name, "Uncanny Chikage");
        assert_eq!(lost.item_name, "Lost Chikage");
        assert_eq!(
            lost.extra_info.as_ref().unwrap()["upgrade_level"],
            Value::from(1)
        );
        assert_eq!(
            lost.extra_info.as_ref().unwrap()["imprint"],
            json!(Some(Imprint::Lost))
        );
    }
}
