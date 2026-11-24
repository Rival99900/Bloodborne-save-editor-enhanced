import useDialogFocus from "../utils/useDialogFocus";
import { getShapeIconPath } from "../utils/useDraw";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  getGemFallbackPath,
  getGemPath,
  getRuneFallbackPath,
  getRunePath,
  getUnique,
} from "../utils/upgrades";
import { SaveContext } from "../context/context";
import { ItemsContext } from "../context/itemsContext";
import SelectSearch from "./SelectSearch";
import DarkSelect from "./DarkSelect";
import CustomEffectsDialog from "./CustomEffectsDialog";
import { buildEffectOptions, isOutsideCatalogue, unlistedEffects } from "../utils/effectOptions";
import useDraw from "../utils/useDraw";
import GemPresetPanel from "./GemPresetPanel";
import ConfirmDialog from "./ConfirmDialog";
import { useLocalization } from "../i18n/localization";

const NO_EFFECT_ID = 4294967295;
const EFFECT_SLOT_COUNT = 6;
const GEM_SHAPE_OPTIONS = [
  { sourceLabel: "Radial", translationKey: "upgradeShape.radial", value: 1 },
  { sourceLabel: "Triangle", translationKey: "upgradeShape.triangle", value: 2 },
  { sourceLabel: "Waning", translationKey: "upgradeShape.waning", value: 4 },
  { sourceLabel: "Circle", translationKey: "upgradeShape.circle", value: 8 },
  { sourceLabel: "Droplet", translationKey: "upgradeShape.droplet", value: 64 },
];
const RUNE_TYPE_OPTIONS = [
  { sourceLabel: "-", value: 1 },
  { sourceLabel: "Oath", translationKey: "upgradeShape.oath", value: 2 },
];

function normalizeUpgradeShape(shape, upgradeType) {
  const options = upgradeType === "Rune" ? RUNE_TYPE_OPTIONS : GEM_SHAPE_OPTIONS;
  const value = String(shape ?? "").trim();
  const matchingOption = options.find(
    (option) =>
      option.sourceLabel.toLowerCase() === value.toLowerCase() || String(option.value) === value,
  );

  return matchingOption?.sourceLabel ?? options[0].sourceLabel;
}

function EditUpgrade({
  setSelected,
  selected,
  setEditScreen,
  selectedRef,
  confirmCb,
  isStorage,
  equipped,
  slot,
}) {
  const { t } = useLocalization();
  const gemShapeOptions = useMemo(
    () => GEM_SHAPE_OPTIONS.map((option) => ({ ...option, label: t(option.translationKey) })),
    [t],
  );
  const runeTypeOptions = useMemo(
    () =>
      RUNE_TYPE_OPTIONS.map((option) => ({
        ...option,
        label: option.translationKey ? t(option.translationKey) : option.sourceLabel,
      })),
    [t],
  );
  const {
    gemEffectCatalog,
    nativeGemEffectIds,
    runeEffects,
    runePresets,
    userForgePresets,
    saveUserForgePreset,
    deleteUserForgePreset,
    duplicateUserForgePreset,
    exportUserForgePresets,
    importUserForgePresets,
    cutEffects,
    customEffects,
    effectListSource,
    setEffectListSource,
  } = useContext(ItemsContext);
  const [customEffectsOpen, setCustomEffectsOpen] = useState(false);
  const { drawCanvas } = useDraw();
  const { setSave } = useContext(SaveContext);
  const confirmInFlightRef = useRef(false);

  // A merged lookup (native gem effects + Caryll Rune effects) so a slot carrying a
  // rune-origin effect id — produced by other save-edit tools, or valid in-game data —
  // can still be found, re-selected, and described instead of silently going blank.
  const gemEffectCatalogById = useMemo(
    () => new Map(gemEffectCatalog.map((entry) => [Number(entry.value), entry])),
    [gemEffectCatalog],
  );

  const gameEffectIds = useMemo(
    () => new Set(gemEffectCatalog.map((entry) => Number(entry.value))),
    [gemEffectCatalog],
  );

  const [edited, setEdited] = useState(() => {
    const draft = JSON.parse(JSON.stringify(selected));
    return {
      ...draft,
      shape: normalizeUpgradeShape(draft.shape, draft.upgrade_type),
    };
  });
  const {
    shape,
    effects,
    upgrade_type,
    info: { rating, level, name },
    source,
  } = edited;
  const effectOptions = useMemo(
    () =>
      buildEffectOptions({
        game: gemEffectCatalog,
        custom: customEffects.filter((entry) => entry.kind === upgrade_type),
        cut: cutEffects,
        source: effectListSource,
        statusLabel: (status) => t(`customEffects.statuses.${status}`),
      }),
    [gemEffectCatalog, customEffects, cutEffects, effectListSource, upgrade_type, t],
  );
  const [isConfirming, setIsConfirming] = useState(false);
  const [forgeOpen, setForgeOpen] = useState(false);
  // Escape closes the editor like Cancel; the Forge and confirmations stack above it.
  const editorRef = useDialogFocus(() => {
    if (!confirmInFlightRef.current) setEditScreen(false);
  });
  const [conversionConfirmOpen, setConversionConfirmOpen] = useState(false);
  // Rune presets are one-time actions; this control never stores a selected value.
  // It always opens blank, including when the same Rune is edited repeatedly.
  const [runePresetResetKey, setRunePresetResetKey] = useState(0);
  // A personal preset is opt-in. Never present the current rune or gem name as a preset
  // that appears to have been selected automatically when the editor opens.
  const [presetName, setPresetName] = useState("");
  const [presetStatus, setPresetStatus] = useState("");
  const [confirmError, setConfirmError] = useState("");
  useEffect(() => {
    // The editor must never inherit a previously selected Rune preset or preset name
    // when another rune is opened. Current rune effects remain the editable draft.
    setRunePresetResetKey((current) => current + 1);
    setPresetName("");
    setPresetStatus("");
  }, [selected.id, selected.index, upgrade_type]);

  const runeEffectsById = useMemo(
    () => new Map(runeEffects.map((effect) => [Number(effect.value), effect])),
    [runeEffects],
  );
  const runeForgePresets = useMemo(
    () =>
      runePresets.map((preset, index) => {
        const primaryEffectId = Number(
          preset.effects?.find(([effectId]) => Number(effectId) !== NO_EFFECT_ID)?.[0],
        );
        const localizedRune = runeEffectsById.get(primaryEffectId);
        return {
          id: `rune-forge-${index}`,
          category: "Rune",
          name: localizedRune?.name || preset.label,
          description: localizedRune?.note || preset.info?.note || t("forge.runePresetDescription"),
          effectIds: preset.effects,
          info: preset.info,
          shape: preset.shape,
        };
      }),
    [runeEffectsById, runePresets, t],
  );

  // Reuse the translated Rune Forge names in the editor selector. The option
  // keeps the original preset data (including its canonical `info`) so applying
  // it never writes a localized label into the save model.
  const runeEditorPresetOptions = useMemo(
    () =>
      runePresets.map((preset, index) => {
        const forgePreset = runeForgePresets[index];
        const localizedName = forgePreset?.name || preset.info?.name || preset.label;
        const tier = Number(preset.info?.rating ?? 0) + 1;
        return {
          ...preset,
          label: `${localizedName} (${tier})`,
          sourceLabel: preset.label,
          searchTerms: [preset.label, preset.info?.name, localizedName].filter(Boolean),
        };
      }),
    [runeForgePresets, runePresets],
  );

  // Artwork is resolved from the canonical effect id, never its translated label.
  // This keeps previews stable when switching language and supports both legitimate
  // cross-origin cases: Rune effects in Gem slots and Gem effects in Rune slots.
  const primaryEffectEntry = gemEffectCatalogById.get(Number(effects[0]?.[0]));
  const primaryIsRuneOrigin =
    upgrade_type === "Gem" &&
    Boolean(primaryEffectEntry) &&
    !nativeGemEffectIds.has(Number(effects[0]?.[0]));
  const primaryIsGemOrigin =
    upgrade_type === "Rune" &&
    Boolean(primaryEffectEntry) &&
    nativeGemEffectIds.has(Number(effects[0]?.[0]));

  async function handleConfirm() {
    if (confirmInFlightRef.current) return;

    confirmInFlightRef.current = true;
    setIsConfirming(true);
    setConfirmError("");

    try {
      const info = equipped
        ? {
            equipped: {
              articleType: equipped.article_type,
              articleIndex: equipped.index,
              slotIndex: slot,
            },
          }
        : {
            upgradeType: selected.upgrade_type,
            upgradeIndex: selected.index,
          };

      info.isStorage = isStorage;
      info.isGem = upgrade_type === "Gem";
      // Numbers outside the game catalogue (personal library, cut effects,
      // effects read from other saves) are written as experimental.
      info.experimental = effects.some(([id]) => isOutsideCatalogue(id, gameEffectIds));
      const hasChanges =
        shape !== selected.shape ||
        effects.some(
          (currentEffect, index) =>
            Number(currentEffect[0]) !== Number(selected.effects[index]?.[0]),
        );
      let updatedSave = null;

      if (hasChanges) {
        updatedSave = await setSave(t("revision.upgradeEdited"), async () => {
          let nextSave = null;
          if (shape !== selected.shape) {
            nextSave = await invoke("edit_shape", {
              newShape: shape,
              info,
            });
          }

          for (const [index, currentEffect] of effects.entries()) {
            const [id] = currentEffect;
            if (Number(id) === Number(selected.effects[index]?.[0])) continue;

            nextSave = await invoke("edit_effect", {
              newEffectId: Number(id),
              index,
              info,
            });
          }
          return nextSave;
        });
      }

      const committedUpgrade = JSON.parse(JSON.stringify(edited));

      if (typeof confirmCb === "function") {
        // Equipped weapon slots own their visual state in the parent. Updating it only here
        // prevents the editor from briefly rendering a second/stale gem during confirmation.
        confirmCb(committedUpgrade);
      } else {
        setSelected(committedUpgrade);
        if (selectedRef?.current) {
          const ctx = selectedRef.current.getContext("2d");
          selectedRef.current.dataset.item = JSON.stringify(committedUpgrade);
          ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
          await drawCanvas(ctx, committedUpgrade);
        }
      }

      setEditScreen(false);
    } catch (error) {
      // Surface it instead of failing silently — a rejected `invoke` previously left
      // Confirm looking like it did nothing at all, with no clue in the UI why.
      console.error("Unable to confirm the gem or rune edit.", error);
      const message = typeof error === "string" ? error : error?.message;
      setConfirmError(message || t("forge.unableToApply"));
    } finally {
      confirmInFlightRef.current = false;
      setIsConfirming(false);
    }
  }

  function applyForgePreset({ preset, effects: presetEffects }) {
    if (!Array.isArray(presetEffects)) return;

    const normalizedEffects = Array.from({ length: EFFECT_SLOT_COUNT }, (_, index) => {
      const requestedId = Number(presetEffects[index]?.[0]);
      const entry = gemEffectCatalogById.get(requestedId);
      if (entry) return [Number(entry.value), entry.sourceLabel ?? entry.label];
      // Custom and cut effects keep their number and label.
      return Number.isInteger(requestedId) && requestedId > 0 && requestedId !== NO_EFFECT_ID
        ? [requestedId, String(presetEffects[index]?.[1] ?? "").trim() || `Effect ${requestedId}`]
        : [NO_EFFECT_ID, "No Effect"];
    });
    const primary = normalizedEffects[0];
    const primaryEffect = gemEffectCatalogById.get(Number(primary[0]));

    setEdited((previous) => ({
      ...previous,
      shape: normalizeUpgradeShape(preset.shape, upgrade_type),
      effects: normalizedEffects,
      info: {
        ...previous.info,
        ...preset.info,
        name: preset.info?.name ?? preset.name,
        effect: primary[1],
        rating: primaryEffect?.rating ?? preset.info?.rating ?? previous.info.rating,
        level: primaryEffect?.level ?? preset.info?.level ?? previous.info.level,
        note: preset.info?.note ?? t("forge.runePresetDescription"),
      },
    }));
    setPresetName(preset.name || t("forge.customSet"));
    setPresetStatus("");
    setForgeOpen(false);
  }

  function saveCurrentForgePreset() {
    const saved = saveUserForgePreset({
      name: presetName,
      sourceType: upgrade_type,
      shape,
      effects,
      info: {
        ...edited.info,
        name: presetName.trim() || edited.info.name || `Custom Forge ${upgrade_type}`,
        note: "__personal_forge_preset__",
      },
    });

    setPresetName(saved.name);
    setPresetStatus(t("forge.savedStatus", { name: saved.name }));
  }

  async function transformUpgrade() {
    try {
      let convertedUpgrade = null;
      const updatedSave = await setSave(t("revision.upgradeConverted"), async () => {
        const result = await invoke("transform_upgrade", {
          upgradeType: upgrade_type,
          upgradeIndex: selected.index,
          isStorage,
        });
        convertedUpgrade = result.upgrade;
        return result.save;
      });
      if (!updatedSave || !convertedUpgrade) return;
      setSelected(convertedUpgrade);
      // Conversion already writes a complete, valid six-slot upgrade in Rust. Closing
      // here prevents a second Confirm from reapplying the stale pre-conversion draft.
      setEditScreen(false);
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <>
      {conversionConfirmOpen ? (
        <ConfirmDialog
          title={t("forge.convertTo", { subject: upgrade_type === "Gem" ? "Rune" : "Gem" })}
          description={t("forge.convertConfirm", {
            source: upgrade_type === "Gem" ? "gem" : "rune",
            destination: upgrade_type === "Gem" ? "rune" : "gem",
          })}
          onConfirm={() => {
            setConversionConfirmOpen(false);
            transformUpgrade();
          }}
          onCancel={() => setConversionConfirmOpen(false)}
        />
      ) : null}
      <div
        id="replaceScreen"
        ref={editorRef}
        className="upgrade-editor"
        role="dialog"
        aria-modal="true"
        aria-label={t("forge.dialogLabel", { subject: upgrade_type })}
      >
        {forgeOpen ? (
          <GemPresetPanel
            gemEffects={effectOptions}
            userGemPresets={userForgePresets}
            onApply={applyForgePreset}
            onDeletePreset={deleteUserForgePreset}
            onDuplicatePreset={duplicateUserForgePreset}
            onExportPresets={exportUserForgePresets}
            onImportPresets={importUserForgePresets}
            onClose={() => setForgeOpen(false)}
            forgeType={upgrade_type.toLowerCase()}
            builtInPresets={upgrade_type === "Gem" ? undefined : runeForgePresets}
          />
        ) : null}
        <div className="upgrade-editor__layout">
          <div className="upgrade-editor__preview">
            <div>
              <span>{t("forge.editing")}</span>
              <div className="upgrade-editor__art-frame">
                <img
                  key={`upgrade-preview-${upgrade_type}-${shape}-${name ?? ""}-${rating ?? ""}-${effects
                    .map(([effectId]) => Number(effectId))
                    .join("-")}`}
                  className="upgrade-editor__art"
                  src={
                    upgrade_type === "Gem"
                      ? getGemPath(
                          effects,
                          shape,
                          level,
                          getUnique(effects[0][0], shape, source),
                          primaryIsRuneOrigin ? primaryEffectEntry : undefined,
                          primaryEffectEntry?.sourceLabel,
                        )
                      : primaryIsGemOrigin
                        ? getGemPath(
                            effects,
                            "Radial",
                            rating,
                            undefined,
                            undefined,
                            primaryEffectEntry?.sourceLabel,
                          )
                        : getRunePath(name, shape, rating)
                  }
                  alt=""
                  onError={(event) => {
                    const fallback =
                      upgrade_type === "Gem"
                        ? primaryIsRuneOrigin
                          ? getRuneFallbackPath()
                          : getGemFallbackPath()
                        : primaryIsGemOrigin
                          ? getGemFallbackPath()
                          : getRuneFallbackPath(shape);
                    if (!event.currentTarget.src.endsWith(fallback)) {
                      event.currentTarget.src = fallback;
                    }
                  }}
                />
              </div>
            </div>
            <div className="upgrade-editor__actions">
              <>
                <button onClick={() => setForgeOpen(true)}>
                  {upgrade_type === "Gem" ? t("forge.gemForge") : t("forge.runeForge")}
                </button>
                <div className="upgrade-editor__preset-save">
                  <label>
                    <span>{t("forge.presetName")}</span>
                    <input
                      value={presetName}
                      maxLength={60}
                      onChange={(event) => {
                        setPresetName(event.target.value);
                        setPresetStatus("");
                      }}
                      aria-label={t("forge.personalPresetName", {
                        subject: upgrade_type.toLowerCase(),
                      })}
                    />
                  </label>
                  <button onClick={saveCurrentForgePreset}>{t("forge.saveAsPreset")}</button>
                  {presetStatus ? (
                    <span className="upgrade-editor__preset-status">{presetStatus}</span>
                  ) : null}
                </div>
              </>
              {!equipped ? (
                <button onClick={() => setConversionConfirmOpen(true)} disabled={isConfirming}>
                  {t("forge.convertTo", { subject: upgrade_type === "Gem" ? "Rune" : "Gem" })}
                </button>
              ) : null}
              <label className="upgrade-editor__effect-source">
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
              <button onClick={() => setCustomEffectsOpen(true)} disabled={isConfirming}>
                {t("customEffects.open")}
              </button>
              <button onClick={() => setEditScreen(false)} disabled={isConfirming}>
                {t("forge.cancel")}
              </button>
              <button onClick={handleConfirm} disabled={isConfirming}>
                {isConfirming ? t("forge.confirming") : t("forge.confirm")}
              </button>
              {confirmError ? (
                <span className="upgrade-editor__confirm-error" role="alert">
                  {confirmError}
                </span>
              ) : null}
            </div>
          </div>
          <div
            className={`upgrade-editor__effects-panel upgrade-editor__effects-panel--${upgrade_type.toLowerCase()}`}
          >
            <div
              className={`upgrade-editor__localized-labels upgrade-editor__localized-labels--${upgrade_type.toLowerCase()}`}
              aria-hidden="true"
            >
              {upgrade_type === "Gem" ? (
                <>
                  <span className="upgrade-editor__localized-label upgrade-editor__localized-label--primary">
                    {t("vignette.rating")}
                  </span>
                  <span className="upgrade-editor__localized-label upgrade-editor__localized-label--secondary">
                    {t("vignette.shape")}
                  </span>
                  <span className="upgrade-editor__localized-label upgrade-editor__localized-label--effects">
                    {t("vignette.gemEffects")}
                  </span>
                </>
              ) : (
                <>
                  <span className="upgrade-editor__localized-label upgrade-editor__localized-label--primary">
                    {t("vignette.type")}
                  </span>
                  <span className="upgrade-editor__localized-label upgrade-editor__localized-label--effects">
                    {t("vignette.runeEffects")}
                  </span>
                </>
              )}
            </div>
            <div className="upgrade-editor__info">
              {upgrade_type === "Gem" ? (
                <>
                  <span className="upgrade-editor__rating-value">{rating}</span>
                  {getShapeIconPath(shape) ? (
                    <img
                      className="upgrade-editor__shape-icon"
                      src={getShapeIconPath(shape)}
                      alt=""
                      aria-hidden="true"
                    />
                  ) : null}
                  <SelectSearch
                    style={{
                      position: "absolute",
                      right: "0.9375rem",
                      // Centred on the Shape label row (top 3.95rem, height 1.6rem).
                      top: "3.575rem",
                      width: "8.25rem",
                      textAlign: "right",
                    }}
                    selected={shape}
                    readOnly={true}
                    options={gemShapeOptions}
                    onChange={(event) => {
                      setEdited((previous) => ({ ...previous, shape: event.sourceLabel }));
                    }}
                  />
                </>
              ) : (
                <SelectSearch
                  style={{
                    position: "absolute",
                    right: "0.9375rem",
                    top: "1.25rem",
                    width: "8.25rem",
                    textAlign: "right",
                  }}
                  selected={shape}
                  readOnly={true}
                  options={runeTypeOptions}
                  onChange={(event) => {
                    setEdited((previous) => ({ ...previous, shape: event.sourceLabel }));
                  }}
                />
              )}
            </div>
            <div className="effects upgrade-editor__effects">
              {effects.map(([, effectName], index) => (
                <div className="effect" key={index}>
                  <SelectSearch
                    defaultValue={t("forge.noEffect")}
                    onChange={(event) => {
                      const {
                        name: effectOwnerName,
                        level: effectLevel,
                        rating: effectRating,
                        value,
                        label,
                        sourceLabel,
                        note,
                      } = event;
                      const canonicalLabel = sourceLabel ?? label;
                      setEdited((previous) => ({
                        ...previous,
                        effects: previous.effects.map((currentEffect, effectIndex) =>
                          effectIndex === index ? [Number(value), canonicalLabel] : currentEffect,
                        ),
                        info:
                          index === 0
                            ? {
                                ...previous.info,
                                effect: canonicalLabel,
                                note,
                                name: effectOwnerName,
                                level: effectLevel,
                                rating: effectRating,
                              }
                            : previous.info,
                      }));
                    }}
                    selected={effectName}
                    options={effectOptions}
                  />
                  <div className="line" aria-hidden="true" />
                </div>
              ))}
              {upgrade_type === "Rune" ? (
                <SelectSearch
                  key={`rune-preset-${selected.id}-${selected.index}-${selected.number}-${selected.source}-${runePresetResetKey}`}
                  defaultValue={t("forge.runePresetPlaceholder")}
                  onChange={(event) => {
                    const { info, effects: presetEffects, shape: presetShape } = event;
                    if (upgrade_type !== "Rune" || !info?.name || !Array.isArray(presetEffects))
                      return;
                    setEdited((previous) => ({
                      ...previous,
                      info: {
                        ...previous.info,
                        ...info,
                      },
                      shape: normalizeUpgradeShape(presetShape, "Rune"),
                      effects: [...presetEffects],
                    }));
                    // Presets are immediate one-time actions, not a persistent field value.
                    // Remount the searchable control so its internal search text cannot make
                    // the last chosen preset look preselected on the next opened Rune.
                    setRunePresetResetKey((current) => current + 1);
                  }}
                  selected=""
                  resetToPlaceholder
                  options={runeEditorPresetOptions}
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>
      {customEffectsOpen ? (
        <CustomEffectsDialog
          defaultKind={upgrade_type}
          suggestions={unlistedEffects(effects, gameEffectIds)}
          onClose={() => setCustomEffectsOpen(false)}
        />
      ) : null}
    </>
  );
}

export default EditUpgrade;

/**
 * Tear Stone gem:
 * Source: F1 49 02 80
 * Primary Effect: F0 F6 2F 00
 * Shape: Droplet
 *
 * Gold Pendand gem:
 * Source: F2 49 02 80
 * Primary Effect: DF CF 2F 00
 * Shape: Radial
 *
 * Brooch gem:
 * Source: F0 49 02 80
 * Effects: BC B3 2F 00 | 54 77 2E 00
 * Shape: Droplet
 */
