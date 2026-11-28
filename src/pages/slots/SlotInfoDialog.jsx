import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useLocalization } from "../../i18n/localization";
import { loadVignetteTranslations, localizeVignetteText } from "../../i18n/vignetteTranslations";
import useDialogFocus from "../../utils/useDialogFocus";
import { interpret } from "../../utils/playtime";
import {
  getGemFallbackPath,
  getGemPath,
  getRuneFallbackPath,
  getRunePath,
  getUnique,
} from "../../utils/upgrades";
import { BOSS_NAME_KEYS, isBossDefeated } from "../bosses/bossProgression";
import { areaKey, shortcutLabel } from "../shortcuts/shortcutNames";

// Order and icons of the inventory filters (FilterButtons.jsx).
const CATEGORIES = [
  { type: "Consumable", key: "consumables", image: "consumables" },
  { type: "Material", key: "materials", image: "materials" },
  { type: "Key", key: "key", image: "key" },
  { type: "RightHand", key: "rightHand", image: "right_hand" },
  { type: "LeftHand", key: "leftHand", image: "left_hand" },
  { type: "Armor", key: "armor", image: "armor" },
  { type: "Gem", key: "gems", image: "gems", upgrade: true },
  { type: "Rune", key: "runes", image: "runes", upgrade: true },
  { type: "Chalice", key: "chalices", image: "chalices" },
];
const ATTRIBUTES = [
  "Vitality",
  "Endurance",
  "Strength",
  "Skill",
  "Bloodtinge",
  "Arcane",
  "Health",
  "Stamina",
];

const statValue = (save, name) => save.stats.find((stat) => stat.name === name)?.value;

// Picture of an entry and the one to try if it fails to load; none for items
// without a picture in the game files (cut content).
function pictures(entry) {
  if (entry.upgrade_type === "Gem") {
    const [primary] = entry.effects?.[0] ?? [];
    return [
      getGemPath(
        entry.effects,
        entry.shape,
        entry.info?.level,
        getUnique(primary, entry.shape, entry.source),
      ),
      getGemFallbackPath(),
    ];
  }
  if (entry.upgrade_type === "Rune")
    return [
      getRunePath(entry.info?.name, entry.shape, entry.info?.rating),
      getRuneFallbackPath(entry.shape),
    ];
  const image = entry.info?.item_img;
  return image ? [`/assets/itemImages/${image}`] : [];
}

/** Item picture, or "?" when the game has none. */
function ItemPicture({ sources, label }) {
  const [attempt, setAttempt] = useState(0);
  const source = sources[attempt];
  if (!source)
    return (
      <span className="slot-info__thumb slot-info__thumb--missing" role="img" aria-label={label}>
        ?
      </span>
    );
  return (
    <img
      className="slot-info__thumb"
      src={source}
      alt=""
      loading="lazy"
      onError={() => setAttempt((value) => value + 1)}
    />
  );
}

function Container({ title, inventory, names }) {
  const { t } = useLocalization();
  const groups = CATEGORIES.map((category) => ({
    ...category,
    entries: (category.upgrade ? inventory.upgrades : inventory.articles)?.[category.type] ?? [],
  })).filter((group) => group.entries.length > 0);
  return (
    <section className="slot-info__section">
      <h3>{title}</h3>
      {groups.length === 0 ? <p className="slot-info__muted">{t("slots.infoEmpty")}</p> : null}
      {groups.map((group) => (
        <details key={group.type} className="slot-info__group">
          <summary>
            <span
              className="slot-info__icon"
              aria-hidden="true"
              style={{ backgroundImage: `url(/assets/filters/${group.image}.webp)` }}
            />
            <span>{t(`inventory.filters.${group.key}`)}</span>
            <span className="slot-info__count">{group.entries.length}</span>
          </summary>
          <ul className="slot-info__items">
            {group.entries.map((entry) => (
              <li key={`${entry.index}-${entry.id}`}>
                <ItemPicture sources={pictures(entry)} label={t("slots.infoNoImage")} />
                <span>{names(entry.info?.item_name ?? entry.info?.name ?? `#${entry.id}`)}</span>
                {!group.upgrade && entry.amount > 1 ? <small>×{entry.amount}</small> : null}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}

// Detail lists of the progression counters.
function ProgressDetail({ part, save, world }) {
  const { t } = useLocalization();
  if (part === "bosses")
    return (
      <ul className="slot-info__list">
        {save.bosses.map((boss) => {
          const dead = isBossDefeated(boss);
          return (
            <li key={boss.name} className={dead ? "is-done" : ""}>
              <span>
                {BOSS_NAME_KEYS[boss.name]
                  ? t(`bossNames.${BOSS_NAME_KEYS[boss.name]}`)
                  : boss.name}
              </span>
              <small>{dead ? t("bosses.dead") : t("bosses.alive")}</small>
            </li>
          );
        })}
      </ul>
    );
  if (part === "altars")
    return (
      <ul className="slot-info__list">
        {world.altars.map((altar) => (
          <li key={altar.slot} className={altar.empty ? "" : "is-done"}>
            <span>
              {t("chalices.altar", { slot: altar.slot })} ·{" "}
              {altar.empty ? t("chalices.empty") : (altar.glyph ?? t("chalices.unlisted"))}
            </span>
            <small>
              {altar.empty
                ? ""
                : altar.category
                  ? t(`chalices.categories.${altar.category}`)
                  : altar.prefix}
            </small>
          </li>
        ))}
      </ul>
    );
  if (part === "shortcuts") {
    const areas = [];
    for (const shortcut of world.shortcuts) {
      let area = areas.find((entry) => entry.name === shortcut.area);
      if (!area) areas.push((area = { name: shortcut.area, items: [] }));
      area.items.push(shortcut);
    }
    return (
      <div className="slot-info__areas">
        {areas.map((area) => (
          <section key={area.name}>
            <h4>
              {t(areaKey(area.name))}
              <small>
                {t("shortcuts.areaCount", {
                  open: area.items.filter((item) => item.open).length,
                  count: area.items.length,
                })}
              </small>
            </h4>
            <ul className="slot-info__list">
              {area.items.map((item, index) => (
                <li key={`${item.name}-${index}`} className={item.open ? "is-done" : ""}>
                  <span>{shortcutLabel(item, t)}</span>
                  <small>{item.open ? t("shortcuts.open") : t("shortcuts.locked")}</small>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    );
  }
  return (
    <ul className="slot-info__list">
      {world.quests.map((quest) => (
        <li key={quest.name} className={quest.set > 0 ? "is-done" : ""}>
          <span>{quest.name}</span>
          <span
            className="slot-info__bar"
            role="progressbar"
            aria-label={quest.name}
            aria-valuemin={0}
            aria-valuemax={quest.total}
            aria-valuenow={quest.set}
          >
            <span style={{ width: `${(quest.set / Math.max(quest.total, 1)) * 100}%` }} />
          </span>
          <small>{`${quest.set} / ${quest.total}`}</small>
        </li>
      ))}
    </ul>
  );
}

/** Read-only summary of the character file of a slot. */
function SlotInfoDialog({ systemPath, slot, onClose }) {
  const { language, t } = useLocalization();
  const panelRef = useDialogFocus(onClose);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  // Progression counter whose detail is shown.
  const [part, setPart] = useState(null);
  // Item names in the selected language, loaded before the content is shown.
  const [catalog, setCatalog] = useState({ ready: false, value: undefined });

  useEffect(() => {
    let active = true;
    invoke("inspect_character_slot", { systemPath, slot })
      .then((result) => active && setData(result))
      .catch((reason) => {
        if (!active) return;
        const key = /slots\.errors\.\w+/.exec(String(reason))?.[0];
        setError(key ? t(key) : String(reason));
      });
    return () => {
      active = false;
    };
  }, [systemPath, slot, t]);

  useEffect(() => {
    let active = true;
    loadVignetteTranslations(language).then(
      (value) => active && setCatalog({ ready: true, value }),
    );
    return () => {
      active = false;
    };
  }, [language]);

  const names = (text) => localizeVignetteText(catalog.value, "name", text);
  const save = catalog.ready ? data?.save : null;
  const world = data?.world;
  const number = new Intl.NumberFormat(language);
  const time = save ? interpret(save.playtime) : null;
  const ng = save ? statValue(save, "Ng") : 0;
  const questFlags = (world?.quests ?? []).reduce(
    (sum, quest) => ({ set: sum.set + quest.set, total: sum.total + quest.total }),
    { set: 0, total: 0 },
  );
  const defeated = save?.bosses.filter(isBossDefeated) ?? [];
  const progress = save
    ? [
        {
          part: "bosses",
          label: t("slots.infoBosses"),
          value: `${defeated.length} / ${save.bosses.length}`,
        },
        {
          part: "altars",
          label: t("slots.infoAltars"),
          value: world.altars
            ? `${world.altars.filter((altar) => !altar.empty).length} / ${world.altars.length}`
            : null,
        },
        {
          part: "shortcuts",
          label: t("slots.infoShortcuts"),
          value: world.shortcuts
            ? `${world.shortcuts.filter((shortcut) => shortcut.open).length} / ${world.shortcuts.length}`
            : null,
        },
        {
          part: "quests",
          label: t("slots.infoQuests"),
          value: `${questFlags.set} / ${questFlags.total}`,
        },
      ]
    : [];

  return (
    <div className="bulk-backdrop" onMouseDown={onClose}>
      <div
        ref={panelRef}
        className="bulk-dialog slot-info"
        role="dialog"
        aria-modal="true"
        aria-labelledby="slot-info-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="bulk-dialog__header">
          <div>
            <p className="bulk-dialog__eyebrow">{t("slots.infoEyebrow", { slot })}</p>
            <h2 id="slot-info-title">{save?.username.string || t("slots.infoTitle")}</h2>
          </div>
          <button type="button" className="control-button control-button--quiet" onClick={onClose}>
            {t("saveFlow.close")}
          </button>
        </header>

        <div className="slot-info__body">
          {!save && !error ? <p className="slot-info__muted">{t("slots.infoLoading")}</p> : null}
          {error ? (
            <p className="chalices__status chalices__status--error" role="status">
              {error}
            </p>
          ) : null}
          {save ? (
            <>
              <p className="slot-info__muted">{t("slots.infoReadOnly")}</p>
              <dl className="slot-info__tiles">
                <div>
                  <dt>{t("statNames.Level")}</dt>
                  <dd>{statValue(save, "Level")}</dd>
                </div>
                <div>
                  <dt>{t("statNames.Ng")}</dt>
                  <dd>{ng > 0 ? `NG+${ng}` : "NG"}</dd>
                </div>
                <div>
                  <dt>{t("statNames.Echoes")}</dt>
                  <dd>{number.format(statValue(save, "Echoes") ?? 0)}</dd>
                </div>
                <div>
                  <dt>{t("statNames.Insight")}</dt>
                  <dd>{statValue(save, "Insight")}</dd>
                </div>
                <div>
                  <dt>{t("slots.infoPlaytime")}</dt>
                  <dd>{`${time.hours} h ${String(time.minutes).padStart(2, "0")}`}</dd>
                </div>
              </dl>

              <section className="slot-info__section">
                <h3>{t("slots.infoAttributes")}</h3>
                <dl className="slot-info__stats">
                  {ATTRIBUTES.map((name) => (
                    <div key={name}>
                      <dt>{t(`statNames.${name}`)}</dt>
                      <dd>{statValue(save, name) ?? "—"}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <div className="slot-info__columns">
                <Container
                  title={t("slots.infoInventory")}
                  inventory={save.inventory}
                  names={names}
                />
                <Container title={t("slots.infoStorage")} inventory={save.storage} names={names} />
              </div>

              <section className="slot-info__section">
                <h3>{t("slots.infoProgression")}</h3>
                <p className="slot-info__muted">{t("slots.infoDetailHint")}</p>
                <div className="slot-info__counters">
                  {progress.map((counter) => (
                    <button
                      key={counter.part}
                      type="button"
                      className="slot-info__counter"
                      aria-expanded={part === counter.part}
                      disabled={counter.value == null}
                      onClick={() =>
                        setPart((current) => (current === counter.part ? null : counter.part))
                      }
                    >
                      <span>{counter.label}</span>
                      <strong>{counter.value ?? "—"}</strong>
                    </button>
                  ))}
                </div>
                {part ? <ProgressDetail part={part} save={save} world={world} /> : null}
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default SlotInfoDialog;
