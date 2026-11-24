import { useContext, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import * as dialog from "@tauri-apps/plugin-dialog";
import PageShell from "../../components/PageShell";
import ExperimentalBadge, { ExperimentalNotice } from "../../components/ExperimentalBadge";
import { SaveContext } from "../../context/context";
import { useLocalization } from "../../i18n/localization";
import "./slots.css";

const errorText = (reason, t) => {
  const key = /slots\.errors\.\w+/.exec(String(reason))?.[0];
  return key ? t(key) : String(reason);
};

// Character copy to an empty slot (v0.8.0, phase 4): updates the system file
// userdata0010 and writes userdata000N next to the open character file.
function CharacterCopy() {
  const { currentPath } = useContext(SaveContext);
  const { t } = useLocalization();
  const [systemPath, setSystemPath] = useState("");
  const [slots, setSlots] = useState(null);
  const [source, setSource] = useState(null);
  const [target, setTarget] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileName = currentPath.split(/[\\/]/).pop() ?? "";
  const sourceValid = /^userdata000\d$/i.test(fileName);

  async function load(path) {
    setNotice(null);
    setTarget(null);
    try {
      const result = await invoke("read_save_slots", { systemPath: path, sourcePath: currentPath });
      setSystemPath(path);
      setSlots(result.slots);
      setSource(result.source);
    } catch (reason) {
      setSlots(null);
      setNotice({ tone: "error", text: errorText(reason, t) });
    }
  }

  async function choose() {
    const folder = currentPath.replace(/[\\/][^\\/]*$/, "");
    const path = await dialog.open({
      multiple: false,
      defaultPath: folder ? `${folder}/userdata0010` : undefined,
    });
    if (path) await load(path);
  }

  async function copy() {
    if (target == null || !accepted || busy) return;
    setBusy(true);
    try {
      const written = await invoke("copy_character_slot", {
        sourcePath: currentPath,
        systemPath,
        target,
      });
      setAccepted(false);
      await load(systemPath);
      // After the reload, which clears the previous message.
      setNotice({ tone: "success", text: t("slots.copied", { slot: target, path: written }) });
    } catch (reason) {
      setNotice({ tone: "error", text: errorText(reason, t) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell
      className="slots-page"
      eyebrow={t("sidebar.groups.tools")}
      title={t("slots.title")}
      lead={t("slots.lead")}
    >
      <ExperimentalNotice>{t("slots.notice")}</ExperimentalNotice>

      <section className="slots__panel">
        <dl className="slots__facts">
          <dt>{t("slots.source")}</dt>
          <dd>
            {fileName || "—"}
            {!sourceValid ? (
              <span className="chalices__status chalices__status--error">
                {" "}
                {t("slots.errors.sourceName")}
              </span>
            ) : null}
          </dd>
          <dt>{t("slots.system")}</dt>
          <dd>{systemPath || t("slots.noSystem")}</dd>
        </dl>
        <button
          type="button"
          className="control-button control-button--quiet"
          disabled={!sourceValid}
          onClick={choose}
        >
          {t("slots.chooseSystem")}
        </button>
      </section>

      {slots ? (
        <section className="slots__grid" aria-label={t("slots.slots")}>
          {slots.map((slot) => {
            const free = !slot.occupied && !slot.fileExists;
            const isSource = slot.slot === source;
            return (
              <button
                key={slot.slot}
                type="button"
                disabled={!free}
                aria-pressed={target === slot.slot}
                className={`altar-card slots__slot ${target === slot.slot ? "is-selected" : ""} ${isSource ? "is-source" : ""}`}
                onClick={() => setTarget(slot.slot)}
              >
                <span className="altar-card__number" aria-hidden="true">
                  {slot.slot}
                </span>
                <span className="altar-card__text">
                  <small>{`userdata000${slot.slot}`}</small>
                  <strong>
                    {slot.occupied ? slot.name || t("slots.unnamed") : t("chalices.empty")}
                  </strong>
                  <small>
                    {isSource
                      ? t("slots.isSource")
                      : slot.occupied
                        ? t("slots.occupied")
                        : slot.fileExists
                          ? t("slots.fileExists")
                          : t("slots.free")}
                  </small>
                </span>
              </button>
            );
          })}
        </section>
      ) : null}

      {slots ? (
        <div className="slots__confirm">
          <label className="chalices__crash">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
            />
            {t("slots.accept")}
          </label>
          <ExperimentalBadge level="untested" />
          <button
            type="button"
            className="control-button control-button--primary"
            disabled={target == null || !accepted || busy}
            onClick={copy}
          >
            {target == null ? t("slots.pickTarget") : t("slots.copy", { slot: target })}
          </button>
        </div>
      ) : null}

      {notice ? (
        <p className={`chalices__status chalices__status--${notice.tone}`} role="status">
          {notice.text}
        </p>
      ) : null}
      <p className="tools-note">{t("slots.credit")}</p>
    </PageShell>
  );
}

export default CharacterCopy;
