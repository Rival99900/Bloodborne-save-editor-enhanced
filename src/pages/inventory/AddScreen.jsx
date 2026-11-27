import { useContext, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { SaveContext } from "../../context/context";
import { ItemsContext } from "../../context/itemsContext";
import SearchAllitems from "../../components/SearchAllitems";
import SelectSearch from "../../components/SelectSearch";
import ResearchCatalog from "./ResearchCatalog";
import { buildEffectOptions, isOutsideCatalogue } from "../../utils/effectOptions";
import DarkSelect from "../../components/DarkSelect";
import { useLocalization } from "../../i18n/localization";
import useLatest from "../../utils/useLatest";

const NO_EFFECT_ID = 4294967295;
const CATALOGS = [
  { value: "item", labelKey: "inventory.catalogItems" },
  { value: "key", labelKey: "inventory.catalogKeyItems" },
  { value: "chalice", labelKey: "inventory.catalogChaliceItems" },
  { value: "weapon", labelKey: "inventory.catalogWeapons" },
  { value: "armor", labelKey: "inventory.catalogArmors" },
  { value: "gem", labelKey: "inventory.catalogGems" },
  { value: "rune", labelKey: "inventory.catalogRunes" },
  { value: "research", labelKey: "inventory.catalogResearch" },
];

const GEM_SHAPES = ["Radial", "Triangle", "Waning", "Circle", "Droplet"];
const RUNE_TYPES = ["-", "Oath"];

function AddScreen({ type = "item", setAddScreen, isStorage }) {
  const [selected, setSelected] = useState(null);
  const [catalog, setCatalog] = useState(type);
  const [quantity, setQuantity] = useState(1);
  const [shape, setShape] = useState("Radial");
  const [effects, setEffects] = useState(Array(6).fill(null));
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasDirectUpgradeCapacity, setHasDirectUpgradeCapacity] = useState(null);
  const { setSave } = useContext(SaveContext);
  const {
    gemEffectCatalog,
    runeEffects,
    cutEffects,
    customEffects,
    effectListSource,
    setEffectListSource,
  } = useContext(ItemsContext);
  const { t } = useLocalization();
  const destinationLabel = isStorage ? t("sidebar.storage") : t("sidebar.inventory");

  const isStandardItem = ["item", "key", "chalice"].includes(catalog);
  const isEquipment = ["weapon", "armor"].includes(catalog);
  const isUpgrade = ["gem", "rune"].includes(catalog);
  const isResearch = catalog === "research";
  const [researchAccepted, setResearchAccepted] = useState(false);
  const isDirectUpgradeUnavailable = isUpgrade && hasDirectUpgradeCapacity === false;
  const upgradeShapeOptions = useMemo(
    () =>
      (catalog === "gem" ? GEM_SHAPES : RUNE_TYPES).map((entry) => ({
        value: entry,
        label: entry === "-" ? entry : t(`upgradeShape.${entry.toLowerCase()}`),
      })),
    [catalog, t],
  );
  const gameEffectIds = useMemo(
    () => new Set(gemEffectCatalog.map((entry) => Number(entry.value))),
    [gemEffectCatalog],
  );
  const effectOptions = useMemo(
    () =>
      buildEffectOptions({
        game: catalog === "gem" ? gemEffectCatalog : runeEffects,
        custom: customEffects.filter(
          (entry) => entry.kind === (catalog === "gem" ? "Gem" : "Rune"),
        ),
        cut: cutEffects,
        source: effectListSource,
        statusLabel: (status) => t(`customEffects.statuses.${status}`),
      }),
    [catalog, gemEffectCatalog, runeEffects, customEffects, cutEffects, effectListSource, t],
  );
  // Equipment can now be inserted into a verified free storage slot as well
  // as into the main inventory. The backend still rejects unsupported or full
  // destinations before any byte is changed.
  const availableCatalogs = CATALOGS;

  function dismiss() {
    setAddScreen(false);
  }

  useEffect(() => {
    let isCurrent = true;
    if (!isUpgrade) {
      setHasDirectUpgradeCapacity(null);
      return () => {
        isCurrent = false;
      };
    }

    setHasDirectUpgradeCapacity(null);
    invoke("get_direct_upgrade_capacity")
      .then((available) => {
        if (isCurrent) setHasDirectUpgradeCapacity(Boolean(available));
      })
      .catch((reason) => {
        console.warn("Unable to check direct Gem/Rune capacity", reason);
        if (isCurrent) setHasDirectUpgradeCapacity(null);
      });

    return () => {
      isCurrent = false;
    };
  }, [isUpgrade]);

  const latestDismiss = useLatest(dismiss);
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") latestDismiss.current();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [latestDismiss]);

  function resetCatalog(nextCatalog) {
    setCatalog(nextCatalog);
    setSelected(null);
    setResearchAccepted(false);
    setError("");
    setEffects(Array(6).fill(null));
    setShape(nextCatalog === "rune" ? "-" : "Radial");
  }

  function updateEffect(index, effect) {
    setEffects((previous) => {
      const next = [...previous];
      next[index] = effect;
      return next;
    });
  }

  // Weapon and armor additions are confirmed in game: no extra confirmation step.
  async function handleConfirm() {
    if (isSubmitting) return;
    setError("");
    try {
      setIsSubmitting(true);
      if (isResearch) {
        if (!selected || !researchAccepted) return;
        const editedSave =
          selected.family === "items"
            ? await setSave(t("revision.itemAdded"), () =>
                invoke("add_item", { id: selected.id, quantity: 1, isStorage }),
              )
            : await setSave(t("revision.equipmentAdded"), async () => {
                const result = await invoke("add_direct_equipment", {
                  id: selected.id,
                  isArmor: selected.family === "armors",
                  experimentalConfirmed: true,
                  isStorage,
                });
                return result.save;
              });
        if (!editedSave) return;
        dismiss();
        return;
      }
      if (isStandardItem) {
        if (!selected) return;
        const editedSave = await setSave(t("revision.itemAdded"), () =>
          invoke("add_item", {
            id: selected.id,
            quantity,
            isStorage,
          }),
        );
        if (!editedSave) return;
        dismiss();
        return;
      }

      if (isEquipment) {
        if (!selected) return;
        const editedSave = await setSave(t("revision.equipmentAdded"), async () => {
          const result = await invoke("add_direct_equipment", {
            id: selected.id,
            isArmor: catalog === "armor",
            experimentalConfirmed: true,
            isStorage,
          });
          return result.save;
        });
        if (!editedSave) return;
        dismiss();
        return;
      }

      const effectIds = effects.map((effect) => Number(effect?.value ?? NO_EFFECT_ID));
      if (effectIds[0] === NO_EFFECT_ID) {
        setError(t("inventory.directUpgradePrimaryRequired"));
        return;
      }
      const editedSave = await setSave(t("revision.upgradeAdded"), async () => {
        const result = await invoke("add_direct_upgrade", {
          upgradeType: catalog === "gem" ? "Gem" : "Rune",
          shape,
          effectIds,
          isStorage,
          experimental: effectIds.some(
            (id) => id !== NO_EFFECT_ID && isOutsideCatalogue(id, gameEffectIds),
          ),
        });
        return result.save;
      });
      if (!editedSave) return;
      dismiss();
    } catch (reason) {
      console.error(reason);
      const message = typeof reason === "string" ? reason : "";
      setError(
        /No safe unreferenced gem or rune record|Gem\/Rune section is full/i.test(message)
          ? t("inventory.directUpgradeUnavailable")
          : isEquipment
            ? t("inventory.experimentalFailed")
            : message || t("inventory.directAddFailed"),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const canConfirm = isUpgrade
    ? effects[0] != null
    : isResearch
      ? selected != null && researchAccepted
      : selected != null;

  return (
    <div
      id="replaceScreen"
      className="inventory-dialog"
      role="dialog"
      aria-modal="true"
      aria-label={t("inventory.addDialogLabel")}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <section className="inventory-dialog__card inventory-dialog__card--add">
        <button
          className="inventory-dialog__close"
          onClick={dismiss}
          aria-label={t("inventory.closeAddLabel")}
        >
          ×
        </button>

        <header className="inventory-dialog__header">
          <span className="inventory-dialog__eyebrow">{destinationLabel}</span>
          <h2>
            {isUpgrade
              ? t("inventory.addDirectUpgrade")
              : isEquipment
                ? t("inventory.addDirectEquipment")
                : t("inventory.addItem")}
          </h2>
          {!isEquipment ? (
            <p>
              {isUpgrade ? t("inventory.directUpgradeDescription") : t("inventory.addDescription")}
            </p>
          ) : null}
        </header>

        <div className="inventory-dialog__controls">
          <label>
            <span>{t("inventory.catalog")}</span>
            <DarkSelect
              className="inventory-dialog__select"
              ariaLabel={t("inventory.catalog")}
              options={availableCatalogs.map((entry) => ({
                value: entry.value,
                label: t(entry.labelKey),
              }))}
              value={catalog}
              onChange={resetCatalog}
            />
          </label>
          {isStandardItem ? (
            <label className="inventory-dialog__quantity">
              <span>{t("inventory.quantity")}</span>
              <input
                type="number"
                min="1"
                max="99"
                value={quantity}
                onChange={(event) => {
                  const nextValue = Number(event.target.value);
                  setQuantity(
                    Number.isFinite(nextValue) ? Math.min(99, Math.max(1, nextValue)) : 1,
                  );
                }}
              />
            </label>
          ) : null}
          {isUpgrade ? (
            <label>
              <span>{catalog === "gem" ? t("inventory.gemShape") : t("inventory.runeType")}</span>
              <DarkSelect
                className="inventory-dialog__select"
                ariaLabel={catalog === "gem" ? t("inventory.gemShape") : t("inventory.runeType")}
                options={upgradeShapeOptions}
                value={shape}
                onChange={setShape}
              />
            </label>
          ) : null}
        </div>

        <div className="inventory-dialog__body">
          {isUpgrade ? (
            <section
              className="direct-upgrade-builder"
              aria-label={t("inventory.directUpgradeBuilder")}
            >
              <p className="inventory-dialog__notice">{t("inventory.directUpgradeNotice")}</p>
              <label className="direct-upgrade-builder__source">
                <span>{t("customEffects.source")}</span>
                <DarkSelect
                  className="effect-source-select"
                  ariaLabel={t("customEffects.source")}
                  value={effectListSource}
                  onChange={setEffectListSource}
                  options={["game", "custom", "both"].map((value) => ({
                    value,
                    label: t(`customEffects.sources.${value}`),
                  }))}
                />
              </label>
              <div className="direct-upgrade-builder__effects">
                {effects.map((effect, index) => (
                  <label key={index}>
                    <span>{t("forge.effect", { index: index + 1 })}</span>
                    <SelectSearch
                      key={`${catalog}-${index}-${effect?.value ?? "empty"}`}
                      defaultValue={t("forge.noEffect")}
                      selected={effect?.value ?? null}
                      options={effectOptions}
                      compact
                      maxListHeight={320}
                      onChange={(nextEffect) => updateEffect(index, nextEffect)}
                    />
                  </label>
                ))}
              </div>
            </section>
          ) : isResearch ? (
            <section className="inventory-dialog__standard-content">
              <p className="inventory-dialog__notice">{t("inventory.researchNotice")}</p>
              <ResearchCatalog selected={selected} onSelect={setSelected} />
              <label className="chalices__crash">
                <input
                  type="checkbox"
                  checked={researchAccepted}
                  onChange={(event) => setResearchAccepted(event.target.checked)}
                />
                {t("inventory.researchAccept")}
              </label>
            </section>
          ) : (
            <section className="inventory-dialog__standard-content">
              <p className="inventory-dialog__notice">
                {isEquipment ? t("inventory.experimentalNotice") : t("inventory.addDescription")}
              </p>
              <SearchAllitems key={catalog} type={catalog} onChange={setSelected} />
            </section>
          )}

          {isDirectUpgradeUnavailable || error ? (
            <p className="inventory-dialog__error" role="alert">
              <span aria-hidden="true">!</span>
              {isDirectUpgradeUnavailable ? t("inventory.directUpgradeUnavailable") : error}
            </p>
          ) : null}
        </div>

        <footer className="inventory-dialog__actions">
          <button onClick={dismiss} id="cancelReplace">
            {t("inventory.cancel")}
          </button>
          <button
            id="confirmReplace"
            onClick={() => handleConfirm()}
            disabled={!canConfirm || isSubmitting || isDirectUpgradeUnavailable}
          >
            {isSubmitting
              ? t("forge.confirming")
              : isUpgrade
                ? t("inventory.addDirect")
                : isEquipment
                  ? t("inventory.addEquipment")
                  : t("inventory.addSelected")}
          </button>
        </footer>
      </section>
    </div>
  );
}

export default AddScreen;
