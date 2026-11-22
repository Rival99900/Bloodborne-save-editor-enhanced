import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import PageShell from "../../components/PageShell";
import ExperimentalBadge, { ExperimentalNotice } from "../../components/ExperimentalBadge";
import { SaveContext } from "../../context/context";
import { useLocalization } from "../../i18n/localization";
import { readFavorites, rewardMatches, REWARDS, writeFavorites } from "./chaliceFilters";
import "./chalices.css";

const CATEGORIES = ["farming", "equipment", "bloodgems", "testing", "research"];
const CRASH = "research_crash";

// Glyphs shared by the community are real dungeons; research and test maps are
// built from a template and never validated as a whole.
const levelOf = (category) =>
  ["farming", "equipment", "bloodgems"].includes(category) ? "tested" : "untested";

function Chalices() {
  const { setSave } = useContext(SaveContext);
  const { t } = useLocalization();
  const [dungeons, setDungeons] = useState([]);
  const [altars, setAltars] = useState(null);
  const [error, setError] = useState("");
  const [slot, setSlot] = useState(1);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [reward, setReward] = useState("");
  const [showCrashes, setShowCrashes] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState(readFavorites);
  const [selected, setSelected] = useState(null);
  const [glyph, setGlyph] = useState("");
  const [crashAccepted, setCrashAccepted] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadAltars = useCallback(
    () =>
      invoke("get_altars")
        .then((next) => {
          setAltars(next);
          setError("");
        })
        .catch((reason) => {
          setAltars([]);
          setError(String(reason));
        }),
    [],
  );

  useEffect(() => {
    invoke("return_chalice_dungeons")
      .then(setDungeons)
      .catch(() => setDungeons([]));
    loadAltars();
  }, [loadAltars]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return dungeons.filter((dungeon) => {
      if (dungeon.category === CRASH && !showCrashes) return false;
      if (category !== "all" && dungeon.category !== category) return false;
      if (onlyFavorites && !favorites.includes(dungeon.glyph)) return false;
      if (reward && !rewardMatches(reward, dungeon)) return false;
      return !needle || `${dungeon.glyph} ${dungeon.description}`.toLowerCase().includes(needle);
    });
  }, [dungeons, query, category, showCrashes, onlyFavorites, favorites, reward]);

  const visible = filtered.slice(0, 250);
  const current = altars?.[slot - 1];
  const dungeonOf = (altar) => (altar?.dungeon != null ? dungeons[altar.dungeon] : null);

  function toggleFavorite(dungeon) {
    setFavorites((list) => {
      const next = list.includes(dungeon.glyph)
        ? list.filter((entry) => entry !== dungeon.glyph)
        : [...list, dungeon.glyph];
      writeFavorites(next);
      return next;
    });
  }

  function select(dungeon) {
    setSelected(dungeon);
    setCrashAccepted(false);
    setNotice(null);
  }

  // A typed glyph is only accepted when it is in the catalogue: the editor
  // never builds a dungeon record from a glyph alone.
  function findGlyph(event) {
    event.preventDefault();
    const typed = glyph.trim().toLowerCase();
    if (!typed) return;
    const match = dungeons.find((dungeon) => dungeon.glyph.toLowerCase() === typed);
    if (!match) {
      setNotice({ tone: "error", text: t("chalices.glyphUnknown", { glyph: glyph.trim() }) });
      return;
    }
    if (match.category === CRASH) setShowCrashes(true);
    setCategory("all");
    setQuery("");
    select(match);
    setNotice({ tone: "success", text: t("chalices.glyphFound", { glyph: match.glyph }) });
  }

  async function assign() {
    if (!selected || busy) return;
    const crash = selected.category === CRASH;
    if (crash && !crashAccepted) return;
    setBusy(true);
    try {
      const updated = await setSave(t("revision.altarChanged"), async (save) => {
        await invoke("set_altar", { slot, index: selected.index, allowCrash: crash });
        return { ...save };
      });
      if (updated) {
        await loadAltars();
        setNotice({
          tone: "success",
          text: t("chalices.assigned", { glyph: selected.glyph, slot }),
        });
      }
    } catch (reason) {
      setNotice({ tone: "error", text: String(reason) });
    } finally {
      setBusy(false);
    }
  }

  const categoryLabel = (key) => t(`chalices.categories.${key}`);

  return (
    <PageShell
      className="chalices-page"
      eyebrow={t("sidebar.groups.world")}
      title={t("chalices.title")}
      lead={t("chalices.lead")}
    >
      {error ? (
        <p className="chalices__status chalices__status--error" role="alert">
          {t("chalices.unsupported")}
        </p>
      ) : null}

      <section className="altar-grid" aria-label={t("chalices.altars")}>
        {(altars ?? []).map((altar) => {
          const dungeon = dungeonOf(altar);
          return (
            <button
              key={altar.slot}
              type="button"
              className={`altar-card ${slot === altar.slot ? "is-selected" : ""}`}
              aria-pressed={slot === altar.slot}
              onClick={() => setSlot(altar.slot)}
            >
              <span className="altar-card__number" aria-hidden="true">
                {altar.slot}
              </span>
              <span className="altar-card__text">
                <small>{t("chalices.altar", { slot: altar.slot })}</small>
                <strong>
                  {altar.empty ? t("chalices.empty") : (dungeon?.glyph ?? t("chalices.unlisted"))}
                </strong>
                <small>
                  {altar.empty
                    ? t("chalices.emptyHint")
                    : dungeon
                      ? categoryLabel(dungeon.category)
                      : altar.prefix}
                </small>
              </span>
            </button>
          );
        })}
      </section>

      <div className="chalices__layout">
        <section className="chalices__catalogue" aria-label={t("chalices.catalogue")}>
          <div className="chalices__toolbar">
            <input
              type="search"
              value={query}
              placeholder={t("chalices.search")}
              aria-label={t("chalices.search")}
              onChange={(event) => setQuery(event.target.value)}
            />
            <form className="chalices__glyph" onSubmit={findGlyph}>
              <input
                value={glyph}
                placeholder={t("chalices.glyphPlaceholder")}
                aria-label={t("chalices.glyph")}
                spellCheck="false"
                onChange={(event) => setGlyph(event.target.value)}
              />
              <button type="submit" className="control-button control-button--quiet">
                {t("chalices.findGlyph")}
              </button>
            </form>
          </div>

          <div className="chalices__chips" role="group" aria-label={t("chalices.categoryFilter")}>
            {["all", ...CATEGORIES, ...(showCrashes ? [CRASH] : [])].map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={category === key}
                className={`chalices__chip ${category === key ? "is-active" : ""}`}
                onClick={() => setCategory(key)}
              >
                {key === "all" ? t("chalices.all") : categoryLabel(key)}
              </button>
            ))}
          </div>
          <div className="chalices__chips" role="group" aria-label={t("chalices.rewardFilter")}>
            <span className="chalices__chips-label">{t("chalices.rewardFilter")}</span>
            {REWARDS.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={reward === key}
                className={`chalices__chip ${reward === key ? "is-active" : ""}`}
                onClick={() => setReward(reward === key ? "" : key)}
              >
                {t(`chalices.rewards.${key}`)}
              </button>
            ))}
            <label className="chalices__check">
              <input
                type="checkbox"
                checked={onlyFavorites}
                onChange={(event) => setOnlyFavorites(event.target.checked)}
              />
              {t("chalices.onlyFavorites", { count: favorites.length })}
            </label>
            <label className="chalices__check">
              <input
                type="checkbox"
                checked={showCrashes}
                onChange={(event) => {
                  setShowCrashes(event.target.checked);
                  if (!event.target.checked && category === CRASH) setCategory("all");
                }}
              />
              {t("chalices.showCrashes")}
            </label>
          </div>

          <p className="tools-note">
            {filtered.length > visible.length
              ? t("chalices.countLimited", { shown: visible.length, count: filtered.length })
              : t("chalices.count", { count: filtered.length })}
          </p>
          <ul className="chalices__list">
            {visible.map((dungeon) => (
              <li key={dungeon.index}>
                <button
                  type="button"
                  className={`chalices__fav ${favorites.includes(dungeon.glyph) ? "is-on" : ""}`}
                  aria-pressed={favorites.includes(dungeon.glyph)}
                  aria-label={t("chalices.favorite", { glyph: dungeon.glyph })}
                  title={t("chalices.favorite", { glyph: dungeon.glyph })}
                  onClick={() => toggleFavorite(dungeon)}
                >
                  ★
                </button>
                <button
                  type="button"
                  className={`chalices__row ${selected?.index === dungeon.index ? "is-selected" : ""}`}
                  aria-pressed={selected?.index === dungeon.index}
                  onClick={() => select(dungeon)}
                >
                  <span className="chalices__glyph-text">{dungeon.glyph}</span>
                  <span className="chalices__tag">{categoryLabel(dungeon.category)}</span>
                  <span className="chalices__desc">{dungeon.description}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <aside className="chalices__detail" aria-label={t("chalices.selection")}>
          <p className="chalices__detail-target">
            {t("chalices.target", { slot })} ·{" "}
            {current?.empty
              ? t("chalices.empty")
              : (dungeonOf(current)?.glyph ?? t("chalices.unlisted"))}
          </p>
          {selected ? (
            <>
              <h2 className="chalices__detail-glyph">{selected.glyph}</h2>
              <div className="chalices__detail-tags">
                <span className="chalices__tag">{categoryLabel(selected.category)}</span>
                <ExperimentalBadge level={levelOf(selected.category)} />
              </div>
              <p className="chalices__detail-desc">{selected.description}</p>
              {selected.category === CRASH ? (
                <label className="chalices__crash">
                  <input
                    type="checkbox"
                    checked={crashAccepted}
                    onChange={(event) => setCrashAccepted(event.target.checked)}
                  />
                  {t("chalices.crashAccept")}
                </label>
              ) : levelOf(selected.category) === "untested" ? (
                <ExperimentalNotice>{t("chalices.researchNotice")}</ExperimentalNotice>
              ) : null}
              <button
                type="button"
                className="control-button control-button--primary"
                disabled={
                  busy || !altars?.length || (selected.category === CRASH && !crashAccepted)
                }
                onClick={assign}
              >
                {t("chalices.assign", { slot })}
              </button>
            </>
          ) : (
            <p className="tools-note">{t("chalices.pick")}</p>
          )}
          {notice ? (
            <p className={`chalices__status chalices__status--${notice.tone}`} role="status">
              {notice.text}
            </p>
          ) : null}
          <p className="tools-note">{t("chalices.credit")}</p>
        </aside>
      </div>
    </PageShell>
  );
}

export default Chalices;
