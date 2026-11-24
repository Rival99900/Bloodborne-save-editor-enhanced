import { NavLink } from "react-router-dom";
import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import PageShell from "../../components/PageShell";
import ExperimentalBadge, { ExperimentalNotice } from "../../components/ExperimentalBadge";
import { SaveContext } from "../../context/context";
import { useLocalization } from "../../i18n/localization";
import "./npcs.css";

// NPC quests (v0.8.0, phase 4). Flags and notes come from Argagaes' research
// on the game's talk and event scripts. States are read from the save; writing
// needs an explicit unlock and is never a tested quest recipe.
function Npcs() {
  const { setSave } = useContext(SaveContext);
  const { t } = useLocalization();
  const [npcs, setNpcs] = useState([]);
  const [current, setCurrent] = useState(0);
  const [saved, setSaved] = useState({});
  const [draft, setDraft] = useState({});
  const [query, setQuery] = useState("");
  const [onlyOn, setOnlyOn] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const npc = npcs[current];

  const loadStates = useCallback(async (entry) => {
    if (!entry) return;
    const ids = entry.flags.map((flag) => flag.id);
    const states = await invoke("get_event_flags", { flags: ids });
    const next = Object.fromEntries(ids.map((id, index) => [id, states[index]]));
    setSaved(next);
    setDraft(next);
  }, []);

  useEffect(() => {
    invoke("return_npc_quests")
      .then(setNpcs)
      .catch(() => setNpcs([]));
  }, []);

  useEffect(() => {
    setNotice(null);
    loadStates(npc).catch((reason) => setNotice({ tone: "error", text: String(reason) }));
  }, [npc, loadStates]);

  const sections = useMemo(() => {
    if (!npc) return [];
    const needle = query.trim().toLowerCase();
    const groups = new Map();
    for (const flag of npc.flags) {
      if (onlyOn && !draft[flag.id]) continue;
      if (needle && !`${flag.id} ${flag.note} ${flag.section}`.toLowerCase().includes(needle))
        continue;
      if (!groups.has(flag.section)) groups.set(flag.section, []);
      groups.get(flag.section).push(flag);
    }
    return [...groups.entries()];
  }, [npc, query, onlyOn, draft]);

  const changes = npc
    ? npc.flags.filter((flag) => saved[flag.id] != null && draft[flag.id] !== saved[flag.id])
    : [];
  const onCount = npc ? npc.flags.filter((flag) => saved[flag.id]).length : 0;

  async function confirm() {
    if (!changes.length || busy) return;
    setBusy(true);
    try {
      const updated = await setSave(t("revision.npcFlagsChanged"), async (save) => {
        await invoke("set_event_flags", {
          changes: changes.map((flag) => ({ flag: flag.id, on: Boolean(draft[flag.id]) })),
        });
        return { ...save };
      });
      if (updated) {
        await loadStates(npc);
        setNotice({ tone: "success", text: t("npcs.applied", { count: changes.length }) });
      }
    } catch (reason) {
      setNotice({ tone: "error", text: String(reason) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell
      className="npc-page"
      eyebrow={t("sidebar.groups.world")}
      title={t("npcs.questTitle")}
      lead={t("npcs.questLead")}
    >
      <ExperimentalNotice>{t("npcs.questNotice")}</ExperimentalNotice>

      <div className="npc-quests">
        <nav className="npc-quests__list" aria-label={t("npcs.characters")}>
          {npcs.map((entry, index) => (
            <button
              key={entry.name}
              type="button"
              aria-pressed={index === current}
              className={`npc-quests__npc ${index === current ? "is-selected" : ""}`}
              onClick={() => setCurrent(index)}
            >
              <strong>{entry.name}</strong>
              <small>{entry.area || t("npcs.flagsCount", { count: entry.flags.length })}</small>
            </button>
          ))}
        </nav>

        {npc ? (
          <section className="npc-quests__detail" aria-label={npc.name}>
            <header>
              <h2>{npc.name}</h2>
              <p className="tools-note">
                {t("npcs.flagsSummary", { on: onCount, count: npc.flags.length })}
                {npc.range ? ` · ${t("npcs.range", { from: npc.range[0], to: npc.range[1] })}` : ""}
              </p>
            </header>
            {npc.route || npc.rewards || npc.flagsNote ? (
              <details className="npc-quests__notes">
                <summary>{t("npcs.researchNotes")}</summary>
                {npc.route ? <p>{npc.route}</p> : null}
                {npc.rewards ? <p>{npc.rewards}</p> : null}
                {npc.flagsNote ? <p>{npc.flagsNote}</p> : null}
              </details>
            ) : null}

            <div className="npc-quests__toolbar">
              <input
                type="search"
                value={query}
                placeholder={t("npcs.searchFlags")}
                aria-label={t("npcs.searchFlags")}
                onChange={(event) => setQuery(event.target.value)}
              />
              <label className="chalices__check">
                <input
                  type="checkbox"
                  checked={onlyOn}
                  onChange={(event) => setOnlyOn(event.target.checked)}
                />
                {t("npcs.onlyOn")}
              </label>
              <label className="chalices__check npc-quests__unlock">
                <input
                  type="checkbox"
                  checked={unlocked}
                  onChange={(event) => {
                    setUnlocked(event.target.checked);
                    if (!event.target.checked) setDraft(saved);
                  }}
                />
                {t("npcs.unlock")}
              </label>
            </div>

            {sections.map(([section, flags]) => (
              <section key={section} className="npc-quests__section">
                <h3>{section}</h3>
                <ul>
                  {flags.map((flag) => {
                    const state = draft[flag.id];
                    const known = saved[flag.id] != null;
                    const changed = known && state !== saved[flag.id];
                    return (
                      <li key={flag.id} className={changed ? "is-changed" : ""}>
                        <label className="npc-quests__flag">
                          <input
                            type="checkbox"
                            checked={Boolean(state)}
                            disabled={!unlocked || !known}
                            onChange={(event) =>
                              setDraft((current) => ({
                                ...current,
                                [flag.id]: event.target.checked,
                              }))
                            }
                          />
                          <code>{flag.id}</code>
                        </label>
                        <span className="npc-quests__note">{flag.note}</span>
                        <span
                          className={`npc-quests__state ${state ? "is-on" : ""} ${known ? "" : "is-unknown"}`}
                        >
                          {known ? (state ? t("hex.on") : t("hex.off")) : t("npcs.notLocated")}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            {!sections.length ? <p className="tools-note">{t("npcs.noFlag")}</p> : null}
          </section>
        ) : null}
      </div>

      <div className="shortcuts__actions">
        {notice ? (
          <p className={`chalices__status chalices__status--${notice.tone}`} role="status">
            {notice.text}
          </p>
        ) : (
          <p className="tools-note">
            <ExperimentalBadge level="untested" compact />{" "}
            {changes.length
              ? t("shortcuts.pending", { count: changes.length })
              : t("npcs.compareHint")}{" "}
            <NavLink to="/tools">{t("npcs.researchLink")}</NavLink>
          </p>
        )}
        <button
          type="button"
          className="control-button control-button--quiet"
          disabled={!changes.length || busy}
          onClick={() => setDraft(saved)}
        >
          {t("forge.cancel")}
        </button>
        <button
          type="button"
          className="control-button control-button--primary"
          disabled={!changes.length || busy || !unlocked}
          onClick={confirm}
        >
          {t("shortcuts.confirm")}
        </button>
      </div>
      <p className="tools-note">{t("npcs.credit")}</p>
    </PageShell>
  );
}

export default Npcs;
