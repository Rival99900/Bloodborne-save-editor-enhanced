import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import PageShell from "../../components/PageShell";
import ExperimentalBadge, { ExperimentalNotice } from "../../components/ExperimentalBadge";
import { SaveContext } from "../../context/context";
import { useLocalization } from "../../i18n/localization";
import { areaKey, shortcutLabel } from "./shortcutNames";
import ShortcutMapDialog from "./ShortcutMapDialog";
import "./shortcuts.css";

function Shortcuts() {
  const { setSave } = useContext(SaveContext);
  const { t } = useLocalization();
  const [shortcuts, setShortcuts] = useState([]);
  const [saved, setSaved] = useState([]);
  const [draft, setDraft] = useState([]);
  const [onlyTested, setOnlyTested] = useState(false);
  const [includeInferred, setIncludeInferred] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [mapArea, setMapArea] = useState(null);

  const loadStates = useCallback(
    () =>
      invoke("get_shortcut_states").then((states) => {
        setSaved(states);
        setDraft(states);
      }),
    [],
  );

  useEffect(() => {
    invoke("return_shortcuts")
      .then(setShortcuts)
      .catch(() => setShortcuts([]));
    loadStates().catch((reason) => setNotice({ tone: "error", text: String(reason) }));
  }, [loadStates]);

  // Areas in table order, entries with their index in the catalogue.
  const areas = useMemo(() => {
    const groups = new Map();
    shortcuts.forEach((shortcut, index) => {
      if (onlyTested && !shortcut.verified) return;
      if (!groups.has(shortcut.area)) groups.set(shortcut.area, []);
      groups.get(shortcut.area).push({ ...shortcut, index });
    });
    return [...groups.entries()];
  }, [shortcuts, onlyTested]);

  const changes = shortcuts
    .map((shortcut, index) => ({ shortcut, index }))
    .filter(({ index }) => draft[index] !== saved[index]);
  const testedCount = shortcuts.filter((shortcut) => shortcut.verified).length;

  function setOpen(indexes, open) {
    setNotice(null);
    setDraft((current) => current.map((value, i) => (indexes.includes(i) ? open : value)));
  }

  // Bulk actions touch the tested entries only, unless the inferred ones are
  // included explicitly.
  const bulkTargets = (entries) =>
    entries.filter((entry) => entry.verified || includeInferred).map((entry) => entry.index);

  async function confirm() {
    if (!changes.length || busy) return;
    setBusy(true);
    try {
      const updated = await setSave(t("revision.shortcutsChanged"), async (save) => {
        await invoke("set_shortcuts", {
          changes: changes.map(({ shortcut, index }) => ({
            eventFlag: shortcut.eventFlag,
            open: Boolean(draft[index]),
          })),
        });
        return { ...save };
      });
      if (updated) {
        await loadStates();
        setNotice({ tone: "success", text: t("shortcuts.applied", { count: changes.length }) });
      }
    } catch (reason) {
      setNotice({ tone: "error", text: String(reason) });
    } finally {
      setBusy(false);
    }
  }

  const allEntries = shortcuts.map((shortcut, index) => ({ ...shortcut, index }));

  return (
    <PageShell
      className="shortcuts-page"
      eyebrow={t("sidebar.groups.world")}
      title={t("shortcuts.title")}
      lead={t("shortcuts.lead", { tested: testedCount, count: shortcuts.length })}
    >
      <ExperimentalNotice>{t("shortcuts.notice")}</ExperimentalNotice>

      <div className="shortcuts__toolbar">
        <label className="chalices__check">
          <input
            type="checkbox"
            checked={onlyTested}
            onChange={(event) => setOnlyTested(event.target.checked)}
          />
          {t("shortcuts.onlyTested")}
        </label>
        <label className="chalices__check">
          <input
            type="checkbox"
            checked={includeInferred}
            onChange={(event) => setIncludeInferred(event.target.checked)}
          />
          {t("shortcuts.includeInferred")}
        </label>
        <span className="shortcuts__spacer" />
        <button
          type="button"
          className="control-button control-button--quiet"
          onClick={() => setOpen(bulkTargets(allEntries), true)}
        >
          {includeInferred ? t("shortcuts.openAll") : t("shortcuts.openTested")}
        </button>
        <button
          type="button"
          className="control-button control-button--quiet"
          onClick={() => setOpen(bulkTargets(allEntries), false)}
        >
          {includeInferred ? t("shortcuts.lockAll") : t("shortcuts.lockTested")}
        </button>
      </div>

      <div className="shortcuts__areas">
        {areas.map(([area, entries]) => (
          <section key={area} className="shortcuts__area" aria-label={t(areaKey(area))}>
            <header>
              <h2>
                <button
                  type="button"
                  className="shortcuts__area-title"
                  title={t("shortcuts.map.open")}
                  onClick={() => setMapArea(area)}
                >
                  {t(areaKey(area))}
                  <span aria-hidden="true">⌖</span>
                </button>
              </h2>
              <span>
                {t("shortcuts.areaCount", {
                  open: entries.filter((entry) => draft[entry.index]).length,
                  count: entries.length,
                })}
              </span>
              <button
                type="button"
                className="control-button control-button--quiet"
                disabled={!bulkTargets(entries).length}
                onClick={() => setOpen(bulkTargets(entries), true)}
              >
                {t("shortcuts.openArea")}
              </button>
            </header>
            <ul>
              {entries.map((entry) => {
                const open = Boolean(draft[entry.index]);
                const changed = draft[entry.index] !== saved[entry.index];
                return (
                  <li key={entry.eventFlag} className={changed ? "is-changed" : ""}>
                    <label className="shortcuts__toggle">
                      <input
                        type="checkbox"
                        checked={open}
                        onChange={(event) => setOpen([entry.index], event.target.checked)}
                      />
                      <span className="shortcuts__name">{shortcutLabel(entry, t)}</span>
                    </label>
                    <span className="shortcuts__flag">
                      {entry.map} · {entry.eventFlag}
                    </span>
                    <ExperimentalBadge level={entry.verified ? "tested" : "inferred"} compact />
                    <span className={`shortcuts__state ${open ? "is-open" : ""}`}>
                      {open ? t("shortcuts.open") : t("shortcuts.locked")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <div className="shortcuts__actions">
        {notice ? (
          <p className={`chalices__status chalices__status--${notice.tone}`} role="status">
            {notice.text}
          </p>
        ) : (
          <p className="tools-note">
            {changes.length
              ? t("shortcuts.pending", { count: changes.length })
              : t("shortcuts.noChange")}
          </p>
        )}
        <button
          type="button"
          className="control-button control-button--quiet"
          disabled={!changes.length || busy}
          onClick={() => {
            setDraft(saved);
            setNotice(null);
          }}
        >
          {t("forge.cancel")}
        </button>
        <button
          type="button"
          className="control-button control-button--primary"
          disabled={!changes.length || busy}
          onClick={confirm}
        >
          {t("shortcuts.confirm")}
        </button>
      </div>
      <p className="tools-note">{t("shortcuts.credit")}</p>
      {mapArea ? (
        <ShortcutMapDialog
          title={t(areaKey(mapArea))}
          entries={areas.find(([area]) => area === mapArea)?.[1] ?? []}
          draft={draft}
          saved={saved}
          onToggle={(index, open) => setOpen([index], open)}
          onClose={() => setMapArea(null)}
        />
      ) : null}
    </PageShell>
  );
}

export default Shortcuts;
