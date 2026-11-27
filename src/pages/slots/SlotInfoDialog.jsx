import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useLocalization } from "../../i18n/localization";
import { loadVignetteTranslations, localizeVignetteText } from "../../i18n/vignetteTranslations";
import useDialogFocus from "../../utils/useDialogFocus";
import { interpret } from "../../utils/playtime";
import { BOSS_NAME_KEYS, isBossDefeated } from "../bosses/bossProgression";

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
          <ul>
            {group.entries.map((entry) => (
              <li key={`${entry.index}-${entry.id}`}>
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

/** Read-only summary of the character file of a slot. */
function SlotInfoDialog({ systemPath, slot, onClose }) {
  const { language, t } = useLocalization();
  const panelRef = useDialogFocus(onClose);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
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
  const defeated = save?.bosses.filter(isBossDefeated) ?? [];
  const quests = world?.quests.filter((quest) => quest.set > 0) ?? [];
  const questFlags = (world?.quests ?? []).reduce(
    (sum, quest) => ({ set: sum.set + quest.set, total: sum.total + quest.total }),
    { set: 0, total: 0 },
  );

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
                <dl className="slot-info__stats">
                  <div>
                    <dt>{t("slots.infoBosses")}</dt>
                    <dd>{`${defeated.length} / ${save.bosses.length}`}</dd>
                  </div>
                  <div>
                    <dt>{t("slots.infoAltars")}</dt>
                    <dd>{world.altars == null ? "—" : `${world.altars} / ${world.altarsTotal}`}</dd>
                  </div>
                  <div>
                    <dt>{t("slots.infoShortcuts")}</dt>
                    <dd>
                      {world.shortcutsOpen == null
                        ? "—"
                        : `${world.shortcutsOpen} / ${world.shortcutsTotal}`}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("slots.infoQuests")}</dt>
                    <dd>{`${questFlags.set} / ${questFlags.total}`}</dd>
                  </div>
                </dl>
                {defeated.length ? (
                  <ul className="slot-info__chips" aria-label={t("slots.infoBosses")}>
                    {defeated.map((boss) => (
                      <li key={boss.name}>
                        {BOSS_NAME_KEYS[boss.name]
                          ? t(`bossNames.${BOSS_NAME_KEYS[boss.name]}`)
                          : boss.name}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {quests.length ? (
                  <ul className="slot-info__chips" aria-label={t("slots.infoQuests")}>
                    {quests.map((quest) => (
                      <li key={quest.name}>
                        {quest.name} <small>{`${quest.set}/${quest.total}`}</small>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default SlotInfoDialog;
