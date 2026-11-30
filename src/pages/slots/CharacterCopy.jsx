import { useContext, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import * as dialog from "@tauri-apps/plugin-dialog";
import ConfirmDialog from "../../components/ConfirmDialog";
import PageShell from "../../components/PageShell";
import { SaveContext } from "../../context/context";
import { useLocalization } from "../../i18n/localization";
import SlotInfoDialog from "./SlotInfoDialog";
import "./slots.css";

const errorText = (reason, t) => {
  const key = /slots\.errors\.\w+/.exec(String(reason))?.[0];
  return key ? t(key) : String(reason);
};

// Character slots (v0.8.0, phase 4). An empty slot offers the copy of the open
// character (tested in game); an occupied slot offers its information, a move
// to an empty slot and its deletion (not tested in game). Everything goes
// through userdata0010 next to the open character file.
function CharacterCopy() {
  const { currentPath } = useContext(SaveContext);
  const { t } = useLocalization();
  const [systemPath, setSystemPath] = useState("");
  const [slots, setSlots] = useState(null);
  const [source, setSource] = useState(null);
  const [selected, setSelected] = useState(null);
  // null, "move" (picking the destination), {move: to} or "delete" (confirming).
  const [action, setAction] = useState(null);
  const [infoSlot, setInfoSlot] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const current = selected == null ? null : slots?.[selected];
  const free = (slot) => !slot.occupied && !slot.fileExists;
  const fileName = currentPath.split(/[\\/]/).pop() ?? "";
  const sourceValid = /^userdata000\d$/i.test(fileName);

  async function load(path) {
    setNotice(null);
    setSelected(null);
    setAction(null);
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

  // Runs a slot command, reloads the table, then shows the result (the reload
  // clears the previous message).
  async function runSlotCommand(command, args, success) {
    if (busy) return;
    setBusy(true);
    setAction(null);
    try {
      const result = await invoke(command, { systemPath, sourcePath: currentPath, ...args });
      await load(systemPath);
      setNotice({ tone: "success", text: success(result) });
    } catch (reason) {
      setNotice({ tone: "error", text: errorText(reason, t) });
    } finally {
      setBusy(false);
    }
  }

  const copy = () =>
    runSlotCommand("copy_character_slot", { target: selected }, (path) =>
      t("slots.copied", { slot: selected, path }),
    );
  const move = (to) =>
    runSlotCommand("move_character_slot", { from: selected, to }, (path) =>
      t("slots.moved", { slot: to, path }),
    );
  const remove = () =>
    runSlotCommand("delete_character_slot", { slot: selected }, (kept) =>
      kept
        ? t("slots.deleted", { slot: selected, path: kept })
        : t("slots.deletedNoFile", { slot: selected }),
    );

  // Opens the character of the slot in another editor window, on its
  // Inventory; that window is closed by the user.
  async function editSlot() {
    if (current == null || busy) return;
    const file = `userdata000${current.slot}`;
    try {
      await invoke("open_character_slot", { systemPath, slot: current.slot });
      setNotice({ tone: "success", text: t("slots.editOpened", { file }) });
    } catch (reason) {
      setNotice({ tone: "error", text: errorText(reason, t) });
    }
  }

  function pick(slot) {
    if (action === "move") {
      if (free(slot)) setAction({ move: slot.slot });
      return;
    }
    setSelected(slot.slot);
    setAction(null);
  }

  function actionHint() {
    if (current == null) return t("slots.pickSlot");
    if (!current.occupied) return null;
    if (action === "move")
      return t("slots.moveHint", { slot: current.slot, name: slotName(current) });
    if (current.slot === source) return t("slots.openLocked");
    if (!current.fileExists) return t("slots.noFileNote", { slot: current.slot });
    return null;
  }

  function slotName(slot) {
    return slot.occupied ? slot.name || t("slots.unnamed") : t("chalices.empty");
  }

  const hint = actionHint();

  return (
    <PageShell
      className="slots-page"
      eyebrow={t("sidebar.groups.tools")}
      title={t("slots.title")}
      lead={t("slots.lead")}
    >
      <div className="slots__info" role="note">
        <p>{t("slots.info")}</p>
        <p>
          {t("slots.reencrypt")}{" "}
          <a href="https://garlicsaves.com/" target="_blank" rel="noreferrer">
            garlicsaves.com
          </a>
        </p>
      </div>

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
            const isSource = slot.slot === source;
            const choosing = action === "move";
            // A file without its slot entry is left alone; while moving, only
            // empty slots can be the destination.
            const disabled =
              (!slot.occupied && slot.fileExists) || (choosing && !free(slot)) || busy;
            return (
              <button
                key={slot.slot}
                type="button"
                disabled={disabled}
                aria-pressed={selected === slot.slot}
                className={`altar-card slots__slot ${selected === slot.slot ? "is-selected" : ""} ${isSource ? "is-source" : ""} ${choosing && free(slot) ? "is-target" : ""}`}
                onClick={() => pick(slot)}
              >
                <span className="altar-card__number" aria-hidden="true">
                  {slot.slot}
                </span>
                <span className="altar-card__text">
                  <small>{`userdata000${slot.slot}`}</small>
                  <strong>{slotName(slot)}</strong>
                  <small>
                    {[
                      slot.level != null ? t("slots.level", { level: slot.level }) : null,
                      isSource
                        ? t("slots.isSource")
                        : slot.occupied
                          ? slot.fileExists
                            ? t("slots.occupied")
                            : t("slots.noFile")
                          : slot.fileExists
                            ? t("slots.fileExists")
                            : t("slots.free"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
              </button>
            );
          })}
        </section>
      ) : null}

      {slots ? (
        <div className="slots__actions" aria-live="polite">
          <div className="slots__buttons">
            {current && free(current) ? (
              <button
                type="button"
                className="control-button control-button--primary"
                disabled={busy || !sourceValid || source == null}
                onClick={copy}
              >
                {t("slots.copy", { slot: current.slot })}
              </button>
            ) : null}

            {current?.occupied && action === "move" ? (
              <button
                type="button"
                className="control-button control-button--quiet"
                onClick={() => setAction(null)}
              >
                {t("forge.cancel")}
              </button>
            ) : null}

            {current?.occupied && action !== "move" ? (
              <>
                <button
                  type="button"
                  className="control-button control-button--quiet"
                  disabled={!current.fileExists || busy}
                  onClick={() => setInfoSlot(current.slot)}
                >
                  {t("slots.infoAction")}
                </button>
                <button
                  type="button"
                  className="control-button control-button--quiet"
                  disabled={current.slot === source || !current.fileExists || busy}
                  onClick={() => setAction("move")}
                >
                  {t("slots.moveAction")}
                </button>
                <button
                  type="button"
                  className="control-button control-button--quiet"
                  disabled={current.slot === source || !current.fileExists || busy}
                  onClick={editSlot}
                >
                  {t("slots.editAction")}
                </button>
                <button
                  type="button"
                  className="control-button control-button--danger"
                  disabled={current.slot === source || busy}
                  onClick={() => setAction("delete")}
                >
                  {t("slots.deleteAction")}
                </button>
              </>
            ) : null}
          </div>
          {hint ? <p className="slots__hint">{hint}</p> : null}
        </div>
      ) : null}

      {action?.move != null ? (
        <ConfirmDialog
          title={t("slots.moveTitle", { from: selected, to: action.move })}
          description={t("slots.moveDescription", { from: selected, to: action.move })}
          confirmLabel={t("slots.moveAction")}
          onConfirm={() => move(action.move)}
          onCancel={() => setAction(null)}
        />
      ) : null}
      {action === "delete" && current ? (
        <ConfirmDialog
          tone="danger"
          title={t("slots.deleteTitle", { slot: current.slot, name: slotName(current) })}
          description={
            current.fileExists
              ? t("slots.deleteDescription", { slot: current.slot })
              : t("slots.deleteDescriptionNoFile")
          }
          confirmLabel={t("slots.deleteAction")}
          onConfirm={remove}
          onCancel={() => setAction(null)}
        />
      ) : null}
      {infoSlot != null ? (
        <SlotInfoDialog systemPath={systemPath} slot={infoSlot} onClose={() => setInfoSlot(null)} />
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
