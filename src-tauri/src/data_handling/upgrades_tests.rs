//! Tests of upgrades.rs.

use super::*;

#[cfg(test)]
mod tests {
    use super::*;
    use std::{path::PathBuf, thread, time::Instant};

    #[test]
    fn test_parse_upgrades() {
        //TESTSAVE 0
        let file_data = FileData::build("saves/testsave0", PathBuf::from("resources")).unwrap();
        let upgrades = parse_upgrades(&file_data);

        //Item N0
        let gem = upgrades
            .get(&u32::from_le_bytes([0x41, 0x00, 0x80, 0xC0]))
            .unwrap()
            .0
            .clone();
        assert_eq!(gem.id, u32::from_le_bytes([0x41, 0x00, 0x80, 0xC0]));
        assert_eq!(gem.source, u32::from_le_bytes([0x26, 0x60, 0x01, 0x80]));
        assert_eq!(gem.upgrade_type, UpgradeType::Gem);
        assert_eq!(
            gem.effects,
            vec![
                (0x440c, String::from("Add physical ATK +45")),
                (0x440c, String::from("Add physical ATK +45")),
                (0x440c, String::from("Add physical ATK +45")),
                (0x440c, String::from("Add physical ATK +45")),
                (0x440c, String::from("Add physical ATK +45")),
                (0x440c, String::from("Add physical ATK +45"))
            ]
        );
        assert_eq!(gem.shape, String::from("Droplet"));
        let info = gem.info.clone();
        assert_eq!(info.name, String::from("Tempering Abyssal Blood Gem"));
        assert_eq!(info.effect, String::from("Add physical ATK +45"));
        assert_eq!(info.rating, 20);
        assert_eq!(info.level, 7);
        assert_eq!(info.note, String::from(""));

        //Item N0
        let rune = upgrades
            .get(&u32::from_le_bytes([0x42, 0x00, 0x80, 0xC0]))
            .unwrap()
            .0
            .clone();
        assert_eq!(rune.id, u32::from_le_bytes([0x42, 0x00, 0x80, 0xC0]));
        assert_eq!(rune.source, u32::from_le_bytes([0xBF, 0x92, 0x01, 0x80]));
        assert_eq!(rune.upgrade_type, UpgradeType::Rune);
        assert_eq!(
            rune.effects,
            vec![
                (0x115582, String::from("Max QS bullets held UP +3")),
                (0xffffffff, String::from("No Effect")),
                (0xffffffff, String::from("No Effect")),
                (0xffffffff, String::from("No Effect")),
                (0xffffffff, String::from("No Effect")),
                (0xffffffff, String::from("No Effect"))
            ]
        );
        assert_eq!(rune.shape, String::from("-"));
        let info = rune.info.clone();
        assert_eq!(info.name, String::from("Formless Oedon"));
        assert_eq!(info.effect, String::from("Max QS bullets held UP +3"));
        assert_eq!(info.rating, 2);
        assert_eq!(info.level, 0);
        assert_eq!(info.note, String::from("Higher Quicksilver Bullet max"));

        //TESTSAVE 7
        let file_data = FileData::build("saves/testsave7", PathBuf::from("resources")).unwrap();
        let upgrades = parse_upgrades(&file_data);

        //Item N0
        let gem = upgrades
            .get(&u32::from_le_bytes([0x67, 0x00, 0x80, 0xC0]))
            .unwrap()
            .0
            .clone();
        assert_eq!(gem.id, u32::from_le_bytes([0x67, 0x00, 0x80, 0xC0]));
        assert_eq!(gem.source, u32::from_le_bytes([0xF0, 0x49, 0x02, 0x80]));
        assert_eq!(gem.upgrade_type, UpgradeType::Gem);
        assert_eq!(
            gem.effects,
            vec![
                (0x2FB3BC, String::from("Physical ATK UP +2.7%")),
                (0x2E7754, String::from("Boosts rally potential +1.8%")),
                (0xffffffff, String::from("No Effect")),
                (0xffffffff, String::from("No Effect")),
                (0xffffffff, String::from("No Effect")),
                (0xffffffff, String::from("No Effect"))
            ]
        );
        assert_eq!(gem.shape, String::from("Droplet"));
        let info = gem.info.clone();
        assert_eq!(info.name, String::from("Tempering Blood Gemstone (1)"));
        assert_eq!(info.effect, String::from("Physical ATK UP +2.7%"));
        assert_eq!(info.rating, 4);
        assert_eq!(info.level, 1);
        assert_eq!(info.note, String::from(""));
    }

    #[test]
    fn unknown_effect_keeps_its_original_slot() {
        let mut file_data = FileData::build("saves/testsave0", PathBuf::from("resources")).unwrap();
        let upgrade_offset = file_data.offsets.upgrades.0;
        let unknown_effect = 0xDEAD_BEEF_u32;
        file_data.bytes[upgrade_offset + 20..upgrade_offset + 24]
            .copy_from_slice(&unknown_effect.to_le_bytes());

        let upgrades = parse_upgrades(&file_data);
        let gem = &upgrades.get(&3229614145).unwrap().0;

        assert_eq!(gem.effects.len(), 6);
        assert_eq!(gem.effects[1].0, unknown_effect);
        assert!(gem.effects[1].1.contains("Unknown effect"));
        assert_eq!(gem.effects[2].0, 0x440c);
    }

    #[test]
    fn test_parse_upgrades_runtime() {
        //TESTSAVE 0
        let handle0 = thread::spawn(|| {
            let file_data = FileData::build("saves/testsave0", PathBuf::from("resources")).unwrap();
            let now = Instant::now();
            parse_upgrades(&file_data);
            let elapsed = now.elapsed().as_millis();
            assert!(elapsed < 1000);
        });

        //TESTSAVE 1
        let handle1 = thread::spawn(|| {
            let file_data = FileData::build("saves/testsave1", PathBuf::from("resources")).unwrap();
            let now = Instant::now();
            parse_upgrades(&file_data);
            let elapsed = now.elapsed().as_millis();
            assert!(elapsed < 10000);
        });

        //TESTSAVE 2
        let handle2 = thread::spawn(|| {
            let file_data = FileData::build("saves/testsave2", PathBuf::from("resources")).unwrap();
            let now = Instant::now();
            parse_upgrades(&file_data);
            let elapsed = now.elapsed().as_millis();
            assert!(elapsed < 9000);
        });

        //TESTSAVE 3
        let handle3 = thread::spawn(|| {
            let file_data = FileData::build("saves/testsave3", PathBuf::from("resources")).unwrap();
            let now = Instant::now();
            parse_upgrades(&file_data);
            let elapsed = now.elapsed().as_millis();
            assert!(elapsed < 20000);
        });

        handle0.join().unwrap();
        handle1.join().unwrap();
        handle2.join().unwrap();
        handle3.join().unwrap();
    }

    #[test]
    fn upgrade_change_shape() {
        let mut file_data = FileData::build("saves/testsave3", PathBuf::from("resources")).unwrap();
        let upgrades1 = parse_upgrades(&file_data);

        //Droplet
        let gem1_1 = upgrades1.get(&3229615809).unwrap().0.clone();
        //Radial
        let gem1_2 = upgrades1.get(&3229615814).unwrap().0.clone();
        //Oath
        let rune1_1 = upgrades1.get(&3229615805).unwrap().0.clone();
        //-
        let rune1_2 = upgrades1.get(&3229615823).unwrap().0.clone();

        //Droplet
        let mut gem2_1 = upgrades1.get(&3229615809).unwrap().0.clone();
        //Radial
        let mut gem2_2 = upgrades1.get(&3229615814).unwrap().0.clone();
        //Oath
        let mut rune2_1 = upgrades1.get(&3229615805).unwrap().0.clone();
        //-
        let mut rune2_2 = upgrades1.get(&3229615823).unwrap().0.clone();

        //Run the function
        let result = gem2_1.change_shape(&mut file_data, String::from("Test error"));
        assert!(result.is_err());
        if let Err(e) = result {
            assert_eq!(e.to_string(), "Save error: Invalid shape.");
        }
        gem2_1
            .change_shape(&mut file_data, String::from("Waning"))
            .unwrap();
        gem2_2
            .change_shape(&mut file_data, String::from("Triangle"))
            .unwrap();

        let result = rune2_1.change_shape(&mut file_data, String::from("Test error"));
        assert!(result.is_err());
        if let Err(e) = result {
            assert_eq!(e.to_string(), "Save error: Invalid shape.");
        }
        rune2_1
            .change_shape(&mut file_data, String::from("-"))
            .unwrap();
        rune2_2
            .change_shape(&mut file_data, String::from("Oath"))
            .unwrap();

        //Compare
        let check = |upgrade_a: Upgrade, upgrade_b: Upgrade| -> bool {
            (upgrade_a.id == upgrade_b.id)
                && (upgrade_a.source == upgrade_b.source)
                && (upgrade_a.upgrade_type == upgrade_b.upgrade_type)
                && (upgrade_a.effects == upgrade_b.effects)
                && (upgrade_a.info == upgrade_b.info)
        };
        assert_eq!(gem2_1.shape, "Waning");
        assert!(check(gem1_1, gem2_1.clone()));

        assert_eq!(gem2_2.shape, "Triangle");
        assert!(check(gem1_2, gem2_2.clone()));

        assert_eq!(rune2_1.shape, "-");
        assert!(check(rune1_1, rune2_1.clone()));

        assert_eq!(rune2_2.shape, "Oath");
        assert!(check(rune1_2, rune2_2.clone()));

        let upgrades2 = parse_upgrades(&file_data);

        //Waning
        let gem3_1 = upgrades2.get(&3229615809).unwrap().0.clone();
        //Triangle
        let gem3_2 = upgrades2.get(&3229615814).unwrap().0.clone();
        //-
        let rune3_1 = upgrades2.get(&3229615805).unwrap().0.clone();
        //Oath
        let rune3_2 = upgrades2.get(&3229615823).unwrap().0.clone();

        assert_eq!(gem2_1, gem3_1);
        assert_eq!(gem2_2, gem3_2);
        assert_eq!(rune2_1, rune3_1);
        assert_eq!(rune2_2, rune3_2);

        gem2_1.id = 0;
        let result = gem2_1.change_shape(&mut file_data, String::from("Radial"));
        assert!(result.is_err());
        if let Err(e) = result {
            assert_eq!(
                e.to_string(),
                "Save error: Failed to find the upgrade in the file data."
            );
        }
    }

    #[test]
    fn upgrade_change_effect() {
        //TESTSAVE 0
        let mut file_data = FileData::build("saves/testsave0", PathBuf::from("resources")).unwrap();
        let upgrades = parse_upgrades(&file_data);
        let gem = upgrades.get(&3229614145).unwrap().0.clone();
        let mut gem2 = gem.clone();
        let rune = upgrades.get(&3229614146).unwrap().0.clone();
        let mut rune2 = rune.clone();

        let result = gem2.change_effect(&mut file_data, 0x00, 0);
        assert!(result.is_err());
        if let Err(e) = result {
            assert_eq!(
                e.to_string(),
                "Save error: Failed to find information of the new effect."
            );
        }

        let result = rune2.change_effect(&mut file_data, 0xFFFFFFFF, 9);
        assert!(result.is_err());
        if let Err(e) = result {
            assert_eq!(e.to_string(), "Save error: Invalid index.");
        }

        let backup = rune2.id;
        rune2.id = 0;
        let result = rune2.change_effect(&mut file_data, 13101, 0);
        rune2.id = backup;
        assert!(result.is_err());
        if let Err(e) = result {
            assert_eq!(
                e.to_string(),
                "Save error: Failed to find the upgrade in the file data."
            );
        }

        //Change effects
        gem2.change_effect(&mut file_data, 13101, 1).unwrap();
        gem2.change_effect(&mut file_data, 14609, 2).unwrap();
        gem2.change_effect(&mut file_data, 14610, 3).unwrap();

        rune2.change_effect(&mut file_data, 1100000, 1).unwrap();
        rune2.change_effect(&mut file_data, 2107001, 2).unwrap();
        rune2.change_effect(&mut file_data, 2108001, 3).unwrap();

        //Compare all but effects
        let check = |upgrade_a: Upgrade, upgrade_b: Upgrade| -> bool {
            (upgrade_a.id == upgrade_b.id)
                && (upgrade_a.source == upgrade_b.source)
                && (upgrade_a.upgrade_type == upgrade_b.upgrade_type)
                && (upgrade_a.shape == upgrade_b.shape)
                && (upgrade_a.info == upgrade_b.info)
        };

        //Gem
        assert_eq!(
            gem2.effects,
            vec![
                (0x440c, String::from("Add physical ATK +45")),
                (13101, String::from("Add blood ATK +0.5")),
                (14609, String::from("Add arcane ATK +56.3")),
                (14610, String::from("Add arcane ATK +62.5")),
                (0x440c, String::from("Add physical ATK +45")),
                (0x440c, String::from("Add physical ATK +45"))
            ]
        );
        assert!(check(gem.clone(), gem2.clone()));

        //Item N0
        assert_eq!(
            rune2.effects,
            vec![
                (0x115582, String::from("Max QS bullets held UP +3")),
                (1100000, String::from("More echoes from slain enemies 1")),
                (2107001, String::from("Vial HP recovery UP")),
                (2108001, String::from("Cont. heal near death +1")),
                (0xffffffff, String::from("No Effect")),
                (0xffffffff, String::from("No Effect"))
            ]
        );
        assert!(check(rune.clone(), rune2.clone()));

        //Check the write to the file data
        let upgrades = parse_upgrades(&file_data);
        let gem3 = upgrades.get(&3229614145).unwrap().0.clone();
        let rune3 = upgrades.get(&3229614146).unwrap().0.clone();
        assert_eq!(gem2, gem3);
        assert_eq!(rune2, rune3);

        // Gems may carry rune effects and runes Gem effects: both work in game.
        let mut file_data = FileData::build("saves/testsave0", PathBuf::from("resources")).unwrap();
        let upgrades = parse_upgrades(&file_data);
        let mut gem = upgrades.get(&3229614145).unwrap().0.clone();
        let mut rune = upgrades.get(&3229614146).unwrap().0.clone();

        assert!(rune.change_effect(&mut file_data, 13101, 1).is_ok());
        assert!(rune.change_effect(&mut file_data, 14609, 2).is_ok());
        assert!(rune.change_effect(&mut file_data, 14610, 3).is_ok());
        assert!(gem.change_effect(&mut file_data, 1100000, 1).is_ok());
        assert!(gem.change_effect(&mut file_data, 2107001, 2).is_ok());
        assert!(gem.change_effect(&mut file_data, 2108001, 3).is_ok());

        let upgrades = parse_upgrades(&file_data);
        assert_eq!(gem, upgrades.get(&3229614145).unwrap().0);
        assert_eq!(rune, upgrades.get(&3229614146).unwrap().0);
    }

    #[test]
    fn upgrade_transform() {
        //TESTSAVE 0
        let mut file_data = FileData::build("saves/testsave0", PathBuf::from("resources")).unwrap();
        let upgrades = parse_upgrades(&file_data);
        let mut gem = upgrades.get(&3229614145).unwrap().0.clone();
        let mut rune = upgrades.get(&3229614146).unwrap().0.clone();

        gem.transform(&mut file_data).unwrap(); //Transform the gem into a rune
        rune.transform(&mut file_data).unwrap(); //Transform the rune into a gem
                                                 //Rune -> Gem
        assert_eq!(rune.id, u32::from_le_bytes([0x42, 0x00, 0x80, 0xC0]));
        // A converted rune gets a Gem item id.
        assert_eq!(rune.source, default_gem_source(0x01));
        assert_eq!(rune.upgrade_type, UpgradeType::Gem);
        assert_eq!(
            rune.effects,
            vec![
                (13101, String::from("Add blood ATK +0.5")),
                (0xFFFFFFFF, String::from("No Effect")),
                (0xFFFFFFFF, String::from("No Effect")),
                (0xFFFFFFFF, String::from("No Effect")),
                (0xFFFFFFFF, String::from("No Effect")),
                (0xFFFFFFFF, String::from("No Effect"))
            ]
        );
        assert_eq!(rune.shape, String::from("Radial"));
        let info = rune.info.clone();
        assert_eq!(info.name, String::from("Bloodtinge Blood Gemstone (1)"));
        assert_eq!(info.effect, String::from("Add blood ATK +0.5"));
        assert_eq!(info.rating, 1);
        assert_eq!(info.level, 1);
        assert_eq!(info.note, String::from(""));

        //Gem -> Rune
        assert_eq!(gem.id, u32::from_le_bytes([0x41, 0x00, 0x80, 0xC0]));
        // A converted gem gets the item id of the Moon rune (its first effect).
        assert_eq!(gem.source, 0x8000_0000 | 100_001);
        assert_eq!(gem.upgrade_type, UpgradeType::Rune);
        assert_eq!(
            gem.effects,
            vec![
                (1100000, String::from("More echoes from slain enemies 1")),
                (0xFFFFFFFF, String::from("No Effect")),
                (0xFFFFFFFF, String::from("No Effect")),
                (0xFFFFFFFF, String::from("No Effect")),
                (0xFFFFFFFF, String::from("No Effect")),
                (0xFFFFFFFF, String::from("No Effect"))
            ]
        );
        assert_eq!(gem.shape, String::from("-"));
        let info = gem.info.clone();
        assert_eq!(info.name, String::from("Moon"));
        assert_eq!(
            info.effect,
            String::from("More echoes from slain enemies 1")
        );
        assert_eq!(info.rating, 0);
        assert_eq!(info.level, 0);
        assert_eq!(
            info.note,
            String::from("\"Moon\" rune. Acquire more Blood Echoes")
        );

        //Check if the file_data was modified correctly
        let upgrades = parse_upgrades(&file_data);
        let gem2 = upgrades
            .get(&u32::from_le_bytes([0x42, 0x00, 0x80, 0xC0]))
            .unwrap()
            .0
            .clone();
        let rune2 = upgrades
            .get(&u32::from_le_bytes([0x41, 0x00, 0x80, 0xC0]))
            .unwrap()
            .0
            .clone();
        assert_eq!(rune, gem2);
        assert_eq!(gem, rune2);

        gem.id = 0;
        let result = gem.transform(&mut file_data); //Transform the gem into a rune
        assert!(result.is_err());
        if let Err(e) = result {
            assert_eq!(
                e.to_string(),
                "Save error: Failed to find the upgrade in the file data."
            );
        }
    }

    #[test]
    fn test_get_shape() {
        let result = get_shape(255, UpgradeType::Gem);
        assert!(result.is_err());
        if let Err(e) = result {
            assert_eq!(e.to_string(), "Save error: Invalid shape number.");
        }

        let result = get_shape(255, UpgradeType::Rune);
        assert!(result.is_err());
        if let Err(e) = result {
            assert_eq!(e.to_string(), "Save error: Invalid shape number.");
        }
    }
}
