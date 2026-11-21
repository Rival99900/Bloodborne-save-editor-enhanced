//! Tests of article.rs.

use super::*;

#[cfg(test)]
mod tests {
    use super::*;
    use crate::data_handling::utils::test_utils::{build_file_data, build_save_data, check_bytes};

    #[test]
    fn article_transform_item() {
        let mut save = build_save_data("testsave0");

        let article = &mut save
            .inventory
            .articles
            .get_mut(&ArticleType::Consumable)
            .unwrap()[0];
        assert!(check_bytes(
            &save.file,
            0x89cc,
            &[0x48, 0x80, 0xCF, 0xA8, 0x64, 0, 0, 0xB0, 0x64, 0, 0, 0x40, 0x01, 0, 0, 0]
        ));
        let result = article.transform(
            &mut save.file,
            u32::from_le_bytes([0xAA, 0xBB, 0xCC, 0x00]),
            false,
        );
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: Failed to find info for the item."
            );
        }
        article
            .transform(
                &mut save.file,
                u32::from_le_bytes([0x64, 0x1B, 0x00, 0x00]),
                false,
            )
            .unwrap();
        assert!(check_bytes(
            &save.file,
            0x89cc,
            &[
                0x48, 0x80, 0xCF, 0xA8, 0x64, 0x1B, 0x00, 0xB0, 0x64, 0x1B, 0x00, 0x40, 0x01, 0, 0,
                0
            ]
        ));
        assert_eq!(article.id, u32::from_le_bytes([0x64, 0x1B, 0x00, 0x00]));
        assert_eq!(
            article.first_part,
            u32::from_le_bytes([0x64, 0x1B, 0x00, 0xB0])
        );
        assert_eq!(
            article.second_part,
            u32::from_le_bytes([0x64, 0x1B, 0x00, 0x40])
        );
        assert_eq!(article.article_type, ArticleType::Material);

        //error tests
        assert!(article
            .transform_item(&mut save.file, vec![0xAA, 0xBB], false)
            .is_err());
        assert!(article
            .transform(
                &mut save.file,
                u32::from_le_bytes([0xAA, 0xBB, 0xCC, 0xDD]),
                false
            )
            .is_err());
        article.number = 255;
        let result = article.transform(
            &mut save.file,
            u32::from_le_bytes([0x64, 0x1B, 0x00, 0x00]),
            false,
        );
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: The Article was not found in the inventory."
            );
        }

        //test transforming a Consumable into a Key
        let article = &mut save
            .inventory
            .articles
            .get_mut(&ArticleType::Consumable)
            .unwrap()[1];
        assert_eq!(article.amount, 20);
        assert!(check_bytes(
            &save.file,
            0x89FC,
            &[
                0x4B, 0x00, 0xFD, 0x7F, 0x84, 0x03, 0x00, 0xB0, 0x84, 0x03, 0x00, 0x40, 0x14, 0x00,
                0x00, 0x00
            ]
        ));
        article
            .transform(
                &mut save.file,
                u32::from_le_bytes([0xA0, 0x0F, 0x00, 0x00]),
                false,
            )
            .unwrap();
        assert!(check_bytes(
            &save.file,
            0x89FC,
            &[
                0x4B, 0x00, 0xFD, 0x7F, 0xA0, 0x0F, 0x00, 0xB0, 0xA0, 0x0F, 0x00, 0x40, 0x01, 0x00,
                0x00, 0x00
            ]
        ));
        assert_eq!(article.article_type, ArticleType::Key);
        assert_eq!(article.amount, 1);

        //Transform an item in the key inventory
        let article = &mut save.inventory.articles.get_mut(&ArticleType::Key).unwrap()[2];
        assert_eq!(article.id, u32::from_le_bytes([0xd8, 0x10, 0x00, 0x00]));
        assert_eq!(article.amount, 1);
        assert!(check_bytes(
            &save.file,
            0x10550,
            &[
                0x00, 0xc0, 0x07, 0xa6, 0xd8, 0x10, 0x00, 0xb0, 0xd8, 0x10, 0x00, 0x40, 0x01, 0x00,
                0x00, 0x00
            ]
        ));
        article
            .transform(
                &mut save.file,
                u32::from_le_bytes([0xea, 0x10, 0x00, 0x00]),
                false,
            )
            .unwrap();
        assert!(check_bytes(
            &save.file,
            0x10550,
            &[
                0x00, 0xc0, 0x07, 0xa6, 0xea, 0x10, 0x00, 0xb0, 0xea, 0x10, 0x00, 0x40, 0x01, 0x00,
                0x00, 0x00
            ]
        ));
        assert_eq!(article.article_type, ArticleType::Key);
        assert_eq!(article.amount, 1);
    }

    #[test]
    fn article_transform_armor_or_weapon() {
        //Try to transform a weapon whose first occurence was deleted
        let mut save = build_save_data("testsave0");
        let article = &mut save
            .inventory
            .articles
            .get_mut(&ArticleType::LeftHand)
            .unwrap()[0];
        save.file.bytes[0x5f8] = 0;
        let result = article.transform(
            &mut save.file,
            u32::from_le_bytes([0x40, 0x4b, 0x4c, 0x00]),
            false,
        );
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: The Article was not found above the inventory."
            );
        }

        //Try to transform a weapon into another that does not exist
        let mut save = build_save_data("testsave0");

        let article = &mut save
            .inventory
            .articles
            .get_mut(&ArticleType::LeftHand)
            .unwrap()[0];
        assert!(check_bytes(
            &save.file,
            0x89ec,
            &[
                0x4a, 0x00, 0x83, 0x7c, 0x51, 0x00, 0x80, 0x80, 0x80, 0x9f, 0xd5, 0x00, 0x01, 0x00,
                0x00, 0x00
            ]
        ));
        assert!(check_bytes(&save.file, 0x5f8, &[0x80, 0x9f, 0xd5, 0x00]));
        let result = article.transform(
            &mut save.file,
            u32::from_le_bytes([0xAA, 0xBB, 0xCC, 0xDD]),
            false,
        );
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: Failed to find info for the article."
            );
        }
        article
            .transform(
                &mut save.file,
                u32::from_le_bytes([0x40, 0x4b, 0x4c, 0x00]),
                false,
            )
            .unwrap();

        assert!(check_bytes(
            &save.file,
            0x89ec,
            &[
                0x4a, 0x00, 0x83, 0x7c, 0x51, 0x00, 0x80, 0x80, 0x40, 0x4b, 0x4c, 0x00, 0x01, 0x00,
                0x00, 0x00
            ]
        ));
        assert!(check_bytes(&save.file, 0x5f8, &[0x40, 0x4b, 0x4c, 0x00]));
        assert_eq!(article.id, u32::from_le_bytes([0x40, 0x4b, 0x4c, 0x00]));
        assert_eq!(
            article.first_part,
            u32::from_le_bytes([0x51, 0x00, 0x80, 0x80])
        );
        assert_eq!(
            article.second_part,
            u32::from_le_bytes([0x40, 0x4b, 0x4c, 0x00])
        );

        //transform an armor
        let article = &mut save
            .inventory
            .articles
            .get_mut(&ArticleType::Armor)
            .unwrap()[0];
        assert!(check_bytes(
            &save.file,
            0x898c,
            &[
                0x44, 0xf0, 0xff, 0xff, 0x48, 0x00, 0x80, 0x90, 0x70, 0x82, 0x03, 0x10, 0x01, 0x00,
                0x00, 0x00
            ]
        ));
        assert!(check_bytes(&save.file, 0x3dc, &[0x70, 0x82, 0x03, 0x10]));

        article
            .transform(
                &mut save.file,
                u32::from_le_bytes([0x60, 0x5b, 0x03, 0x00]),
                false,
            )
            .unwrap();

        assert!(check_bytes(
            &save.file,
            0x898c,
            &[
                0x44, 0xf0, 0xff, 0xff, 0x48, 0x00, 0x80, 0x90, 0x60, 0x5b, 0x03, 0x10, 0x01, 0x00,
                0x00, 0x00
            ]
        ));
        assert!(check_bytes(&save.file, 0x3dc, &[0x60, 0x5b, 0x03, 0x10]));
        assert_eq!(article.id, u32::from_le_bytes([0x60, 0x5b, 0x03, 0x00]));
        assert_eq!(
            article.first_part,
            u32::from_le_bytes([0x48, 0x00, 0x80, 0x90])
        );
        assert_eq!(
            article.second_part,
            u32::from_le_bytes([0x60, 0x5b, 0x03, 0x10])
        );

        //error tests
        assert!(article
            .transform_armor_or_weapon(&mut save.file, vec![0xAA, 0xBB, 0xCC], false)
            .is_err());
        assert!(article
            .transform_armor_or_weapon(&mut save.file, vec![0xAA, 0xBB, 0xCC, 0xDD, 0xEE], false)
            .is_err());

        article.number = 255;
        let result =
            article.transform_armor_or_weapon(&mut save.file, vec![0xAA, 0xBB, 0xCC, 0xDD], false);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: The Article was not found in the inventory."
            );
        }
    }

    #[test]
    fn article_is_type_family() {
        let save = build_save_data("testsave0");

        let armor = save.inventory.articles.get(&ArticleType::Armor).unwrap()[0].clone();
        let weapon = save.inventory.articles.get(&ArticleType::LeftHand).unwrap()[0].clone();
        let item = save.inventory.articles.get(&ArticleType::Material).unwrap()[0].clone();
        assert!(armor.is_armor());
        assert!(weapon.is_weapon());
        assert!(item.is_item());
        assert!(!armor.is_weapon());
        assert!(!weapon.is_item());
        assert!(!item.is_armor());
    }

    #[test]
    fn weapon_mods_from() {
        //Uncanny Chikage +1
        let weapon_mods =
            WeaponMods::try_from(u32::from_le_bytes([0xF4, 0xAB, 0x1E, 0x00])).unwrap();
        assert_eq!(weapon_mods.upgrade_level, 1);
        assert_eq!(weapon_mods.imprint, Some(Imprint::Uncanny));

        //Chikage Saw Cleaver +5
        let weapon_mods =
            WeaponMods::try_from(u32::from_le_bytes([0xB4, 0xD1, 0x6A, 0x00])).unwrap();
        assert_eq!(weapon_mods.upgrade_level, 5);
        assert_eq!(weapon_mods.imprint, None);

        //Lost Saw Cleaver +0
        let weapon_mods =
            WeaponMods::try_from(u32::from_le_bytes([0xE0, 0x1D, 0x6B, 0x00])).unwrap();
        assert_eq!(weapon_mods.upgrade_level, 0);
        assert_eq!(weapon_mods.imprint, Some(Imprint::Lost));

        //Lost Holy Moonlight Sword +9
        let weapon_mods =
            WeaponMods::try_from(u32::from_le_bytes([0x24, 0x0C, 0x8D, 0x01])).unwrap();
        assert_eq!(weapon_mods.upgrade_level, 9);
        assert_eq!(weapon_mods.imprint, Some(Imprint::Lost));
    }

    #[test]
    fn test_scale_weapon_info() {
        let save = build_save_data("weaponmods0");
        let right_hands = save
            .inventory
            .articles
            .get(&ArticleType::RightHand)
            .unwrap();
        assert_eq!(right_hands.len(), 7);

        //Lost Holy Moonlight Sword +9
        let right_hand0 = right_hands[0].info.extra_info.clone().unwrap();
        assert_eq!(right_hand0["damage"]["physical"], Value::from("171"));
        assert_eq!(right_hand0["damage"]["arcane"], Value::from("95"));

        //Chikage Saw Cleaver +5
        let right_hand0 = right_hands[1].info.extra_info.clone().unwrap();
        assert_eq!(right_hand0["damage"]["physical"], Value::from("135"));

        //Lost Saw Cleaver
        let right_hand0 = right_hands[2].info.extra_info.clone().unwrap();
        assert_eq!(right_hand0["damage"]["physical"], Value::from("90"));

        //Chikage Ludwig's Holy Blade +2
        let right_hand0 = right_hands[3].info.extra_info.clone().unwrap();
        assert_eq!(right_hand0["damage"]["physical"], Value::from("120"));

        //Chikage Rifle Spear +6
        let right_hand0 = right_hands[4].info.extra_info.clone().unwrap();
        assert_eq!(right_hand0["damage"]["physical"], Value::from("133"));
        assert_eq!(right_hand0["damage"]["blood"], Value::from("133"));

        //Uncanny Chikage +1
        let right_hand0 = right_hands[5].info.extra_info.clone().unwrap();
        assert_eq!(right_hand0["damage"]["physical"], Value::from("101"));
        assert_eq!(right_hand0["damage"]["blood"], Value::from("101"));

        //Chikage Lugarius' Wheel +7
        let right_hand0 = right_hands[6].info.extra_info.clone().unwrap();
        assert_eq!(right_hand0["damage"]["physical"], Value::from("170"));
        assert_eq!(right_hand0["damage"]["arcane"], Value::from("39"));
    }

    #[test]
    fn article_set_imprint_and_upgrade() {
        // Firearms have no Uncanny/Lost versions: refused, bytes untouched.
        let mut save = build_save_data("testsave0");
        let before = save.file.bytes.clone();
        let article = &mut save
            .inventory
            .articles
            .get_mut(&ArticleType::LeftHand)
            .unwrap()[0];
        assert_eq!(article.second_part, 14_000_000);
        assert!(article
            .set_imprint_and_upgrade(&mut save.file, Some(Some(Imprint::Lost)), Some(8))
            .is_err());
        assert!(article
            .set_imprint_and_upgrade(&mut save.file, Some(Some(Imprint::Uncanny)), None)
            .is_err());
        assert_eq!(save.file.bytes, before);
        assert_eq!(article.second_part, 14_000_000);

        // Reinforcement only: 14000000 -> 14000800 in the inventory slot and the record above it.
        article
            .set_imprint_and_upgrade(&mut save.file, None, Some(8))
            .unwrap();
        let expected = 14_000_800u32.to_le_bytes();
        assert!(check_bytes(
            &save.file,
            0x89ec,
            &[
                0x4a,
                0x00,
                0x83,
                0x7c,
                0x51,
                0x00,
                0x80,
                0x80,
                expected[0],
                expected[1],
                expected[2],
                expected[3],
                0x01,
                0x00,
                0x00,
                0x00
            ]
        ));
        assert!(check_bytes(&save.file, 0x5f8, &expected));
        assert_eq!(article.id, 14_000_800);
        assert_eq!(
            article.info.extra_info.clone().unwrap()["upgrade_level"],
            Value::from(8)
        );

        // A trick weapon with variants: Lost, then Uncanny +10, keeping the family.
        let mut save = build_save_data("testsave0");
        let index = save.inventory.articles[&ArticleType::RightHand]
            .iter()
            .position(|weapon| {
                crate::data_handling::inventory::weapon_is_upgradable(weapon.second_part)
                    && crate::data_handling::inventory::weapon_variant_exists(
                        weapon.second_part / 100_000 * 100_000 + 20_000,
                    )
            })
            .expect("testsave0 has a trick weapon with a Lost version");
        let article = &mut save
            .inventory
            .articles
            .get_mut(&ArticleType::RightHand)
            .unwrap()[index];
        let family = article.second_part / 100_000 * 100_000;
        article
            .set_imprint_and_upgrade(&mut save.file, Some(Some(Imprint::Lost)), Some(8))
            .unwrap();
        assert_eq!(article.second_part, family + 20_000 + 800);
        assert_eq!(
            article.info.extra_info.clone().unwrap()["imprint"],
            json!(Some(Imprint::Lost))
        );
        article
            .set_imprint_and_upgrade(&mut save.file, Some(Some(Imprint::Uncanny)), Some(10))
            .unwrap();
        assert_eq!(article.second_part, family + 10_000 + 1000);
        // Removing the imprint keeps the level.
        article
            .set_imprint_and_upgrade(&mut save.file, Some(None), None)
            .unwrap();
        assert_eq!(article.second_part, family + 1000);
        save.validate_game_load_safety().unwrap();
    }

    #[test]
    fn article_change_slot_shape() {
        let mut save = build_save_data("testsave9");
        let mut consumable = save
            .inventory
            .articles
            .get(&ArticleType::Consumable)
            .unwrap()[0]
            .clone();
        let hunter_axe = save
            .inventory
            .articles
            .get_mut(&ArticleType::RightHand)
            .unwrap()
            .get_mut(0)
            .unwrap();
        let hunter_axe_reference = hunter_axe.clone();

        //Test error cases
        let result = hunter_axe.change_slot_shape(&mut save.file, 500, SlotShape::Closed);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(error.to_string(), "Save error: ERROR: Invalid slot_index.");
        }
        assert_eq!(*hunter_axe, hunter_axe_reference);

        //Test error cases
        let mut file_data = build_file_data("testsave0");
        let result = hunter_axe.change_slot_shape(&mut file_data, 0, SlotShape::Closed);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: Failed to find the article in the file data."
            );
        }
        assert_eq!(*hunter_axe, hunter_axe_reference);

        //Test error cases
        let result = consumable.change_slot_shape(&mut save.file, 0, SlotShape::Closed);
        assert!(result.is_err());
        if let Err(error) = result {
            assert_eq!(
                error.to_string(),
                "Save error: ERROR: Article does not have slots."
            );
        }

        assert_eq!(
            hunter_axe.slots.as_ref().unwrap()[0].shape,
            SlotShape::Radial
        );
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

        hunter_axe
            .change_slot_shape(&mut save.file, 0, SlotShape::Droplet)
            .unwrap();

        assert_eq!(
            hunter_axe.slots.as_ref().unwrap()[0].shape,
            SlotShape::Droplet
        );
        assert!(check_bytes(
            &save.file,
            0x1570,
            &[
                0xd0, 0x01, 0x80, 0x80, 0x6c, 0x4c, 0x4c, 0x00, 0xfa, 0x00, 0x00, 0x00, 0x00, 0x00,
                0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x3f, 0x00, 0x00, 0x00, 0x74, 0x00, 0x80, 0xc0,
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
    }
}
