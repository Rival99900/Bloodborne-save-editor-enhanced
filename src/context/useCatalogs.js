// Game catalogues (items, weapons, armor, Gem and Rune effects) loaded from
// the backend and localised for the interface language.
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useLocalization } from "../i18n/localization";
import { loadEffectTranslations, localizeEffectText } from "../i18n/effectTranslations";
import { loadVignetteTranslations, localizeVignetteText } from "../i18n/vignetteTranslations";

const EMPTY_CATALOGS = {
  weapons: [],
  items: [],
  armors: [],
  all: [],
  gemEffects: [],
  runeEffects: [],
  cutEffects: [],
  gemEffectCatalog: [],
  nativeGemEffectIds: new Set(),
};

export function useCatalogs() {
  const [items, setItems] = useState(EMPTY_CATALOGS);
  const [effectSources, setEffectSources] = useState({
    gemEffects: [],
    runeEffects: [],
    cutEffects: [],
  });
  const { language } = useLocalization();

  useEffect(() => {
    if (!effectSources.gemEffects.length && !effectSources.runeEffects.length) return undefined;
    let active = true;

    void loadEffectTranslations(language).then((translations) => {
      if (!active) return;
      const localize = (effect) => ({
        ...effect,
        // Keep immutable English source fields for non-text decisions such as
        // gem/rune artwork. Localized labels must never influence an icon.
        sourceName: effect.sourceName ?? effect.name,
        sourceNote: effect.sourceNote ?? effect.note,
        label: localizeEffectText(translations, effect.sourceLabel),
        name: localizeEffectText(translations, effect.name),
        note: localizeEffectText(translations, effect.note),
        searchTerms: [
          ...new Set(
            [
              effect.sourceLabel,
              localizeEffectText(translations, effect.sourceLabel),
              effect.name,
              localizeEffectText(translations, effect.name),
              effect.note,
              localizeEffectText(translations, effect.note),
            ].filter((term) => typeof term === "string" && term.trim()),
          ),
        ],
      });
      const gemEffects = effectSources.gemEffects.map(localize);
      const runeEffects = effectSources.runeEffects.map(localize);
      const cutEffects = effectSources.cutEffects.map(localize);
      const nativeGemEffectIds = new Set(gemEffects.map((effect) => Number(effect.value)));
      const gemEffectCatalog = gemEffects.concat(
        runeEffects.filter((effect) => !nativeGemEffectIds.has(Number(effect.value))),
      );
      setItems((previous) => ({
        ...previous,
        gemEffects,
        runeEffects,
        cutEffects,
        gemEffectCatalog,
        nativeGemEffectIds,
      }));
    });

    return () => {
      active = false;
    };
  }, [effectSources, language]);

  useEffect(() => {
    const fetchData = async () => {
      const weapons = await invoke("return_weapons");
      const items = await invoke("return_items");
      const armors = await invoke("return_armors");
      const gemEffects = await invoke("return_gem_effects");
      const runeEffects = await invoke("return_rune_effects");
      // Cut effects (Argagaes' 1.09 research): optional, the lists work without them.
      const cutEffects = await invoke("return_cut_effects").catch(() => ({}));
      const vignetteTranslations = await loadVignetteTranslations(language);
      const localizeCatalogInfo = (sourceName, sourceDescription) => {
        const itemName = localizeVignetteText(vignetteTranslations, "name", sourceName);
        const itemDescription = localizeVignetteText(
          vignetteTranslations,
          "description",
          sourceDescription,
        );
        return {
          itemName,
          itemDescription,
          searchTerms: [
            ...new Set(
              [sourceName, itemName, sourceDescription, itemDescription].filter(
                (term) => typeof term === "string" && term.trim(),
              ),
            ),
          ],
        };
      };

      const transformedWeapons = Object.keys(weapons)
        .map((x) => {
          return Object.keys(weapons[x]).map((y) => {
            const sourceName = weapons[x][y]["item_name"];
            const sourceDescription = weapons[x][y]["item_desc"];
            const localized = localizeCatalogInfo(sourceName, sourceDescription);
            return {
              id: parseInt(y),
              article_type: `${x.at(0).toUpperCase() + x.slice(1)}`,
              sourceLabel: sourceName,
              searchTerms: localized.searchTerms,
              info: {
                item_name: localized.itemName,
                item_img: weapons[x][y]["item_img"],
                item_desc: localized.itemDescription,
                extra_info: {
                  damage: weapons[x][y]["damage"],
                },
              },
            };
          });
        })
        .flat();

      const transformedItems = Object.keys(items)
        .map((x) => {
          return Object.keys(items[x]).map((y) => {
            const sourceName = items[x][y]["item_name"];
            const sourceDescription = items[x][y]["item_desc"];
            const localized = localizeCatalogInfo(sourceName, sourceDescription);
            let item = {
              id: parseInt(y),
              article_type: `${x.at(0).toUpperCase() + x.slice(1)}`,
              sourceLabel: sourceName,
              searchTerms: localized.searchTerms,
              info: {
                item_name: localized.itemName,
                item_img: items[x][y]["item_img"],
                item_desc: localized.itemDescription,
              },
            };

            if (item.article_type === "Chalice") {
              item.info.depth = items[x][y]["depth"];
              item.info.area = items[x][y]["area"];
            }

            return item;
          });
        })
        .flat();

      const transformedArmors = Object.keys(armors)
        .map((x) => {
          const sourceName = armors[x]["item_name"];
          const sourceDescription = armors[x]["item_desc"];
          const localized = localizeCatalogInfo(sourceName, sourceDescription);
          return {
            id: parseInt(x),
            article_type: "Armor",
            sourceLabel: sourceName,
            searchTerms: localized.searchTerms,
            info: {
              item_name: localized.itemName,
              item_img: armors[x]["item_img"],
              item_desc: localized.itemDescription,
              extra_info: {
                physicalDefense: armors[x]["physicalDefense"],
                elementalDefense: armors[x]["elementalDefense"],
                resistance: armors[x]["resistance"],
                beasthood: armors[x]["beasthood"],
                type: armors[x]["type"],
              },
            },
          };
        })
        .flat();

      const transformedGemEffects = Object.keys(gemEffects)
        .filter((x) => x !== "4294967295")
        .map((x) => ({
          sourceLabel: gemEffects[x]?.effect,
          label: gemEffects[x]?.effect,
          searchTerms: [gemEffects[x]?.effect],
          rating: gemEffects[x]?.rating,
          level: gemEffects[x]?.level,
          name: gemEffects[x]?.name,
          note: gemEffects[x]?.note,
          sourceName: gemEffects[x]?.name,
          sourceNote: gemEffects[x]?.note,
          value: x,
        }));

      const transformedRuneEffects = Object.keys(runeEffects)
        .filter((x) => x !== "4294967295")
        .map((x) => ({
          sourceLabel: runeEffects[x]?.effect,
          label: runeEffects[x]?.effect,
          searchTerms: [runeEffects[x]?.effect],
          rating: runeEffects[x]?.rating,
          level: runeEffects[x]?.level,
          name: runeEffects[x]?.name,
          note: runeEffects[x]?.note,
          sourceName: runeEffects[x]?.name,
          sourceNote: runeEffects[x]?.note,
          value: x,
        }));

      const transformedCutEffects = Object.keys(cutEffects ?? {})
        .filter((x) => x !== "4294967295")
        .map((x) => ({
          sourceLabel: cutEffects[x]?.effect,
          label: cutEffects[x]?.effect,
          searchTerms: [cutEffects[x]?.effect],
          rating: cutEffects[x]?.rating,
          level: cutEffects[x]?.level,
          name: cutEffects[x]?.name,
          note: cutEffects[x]?.note,
          sourceName: cutEffects[x]?.name,
          sourceNote: cutEffects[x]?.note,
          value: x,
        }));

      // Some third-party tools (and legitimate in-game combinations) can leave a Blood
      // Gem slot holding an effect id that only exists in the Caryll Rune catalogue
      // (e.g. "Add all types of RES +150"). The Gem editor must still recognise those
      // ids — otherwise the slot's search box can never match anything and any preset
      // built from it silently loses its effect summary.
      const nativeGemEffectIds = new Set(
        transformedGemEffects.map((effect) => Number(effect.value)),
      );
      const gemEffectCatalog = transformedGemEffects.concat(
        transformedRuneEffects.filter((effect) => !nativeGemEffectIds.has(Number(effect.value))),
      );

      setEffectSources({
        gemEffects: transformedGemEffects,
        runeEffects: transformedRuneEffects,
        cutEffects: transformedCutEffects,
      });
      setItems((prev) => ({
        ...prev,
        weapons: transformedWeapons,
        items: transformedItems,
        armors: transformedArmors,
        all: transformedItems.concat(transformedWeapons, transformedArmors),
        gemEffects: transformedGemEffects,
        runeEffects: transformedRuneEffects,
        gemEffectCatalog,
        nativeGemEffectIds,
      }));
    };

    void fetchData();
  }, [language]);

  return items;
}
