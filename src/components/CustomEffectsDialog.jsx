import { useContext, useMemo, useState } from "react";
import * as dialog from "@tauri-apps/plugin-dialog";
import { ItemsContext } from "../context/itemsContext";
import DarkSelect from "./DarkSelect";
import {
  CUSTOM_EFFECT_KINDS,
  CUSTOM_EFFECT_STATUSES,
  parseEffectNumber,
} from "../context/customEffects";
import { readTextDocument, writeTextDocument } from "../utils/textDocuments";
import useDialogFocus from "../utils/useDialogFocus";
import { useLocalization } from "../i18n/localization";

const EMPTY_FORM = {
  value: "",
  name: "",
  observed: "",
  kind: "Gem",
  status: "untested",
  notes: "",
};

// Gem Forge / Rune Forge: the personal library of effect numbers.
// `suggestions` = numbers of the open Gem/Rune that are outside the catalogue.
function CustomEffectsDialog({ defaultKind = "Gem", suggestions = [], onClose }) {
  const { t } = useLocalization();
  const {
    customEffects,
    saveCustomEffect,
    deleteCustomEffect,
    exportCustomEffects,
    importCustomEffects,
  } = useContext(ItemsContext);
  const [form, setForm] = useState({ ...EMPTY_FORM, kind: defaultKind });
  const [status, setStatus] = useState(null);
  const [filter, setFilter] = useState("");
  const dialogRef = useDialogFocus(onClose);

  const visible = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return customEffects.filter(
      (entry) =>
        !needle ||
        `${entry.name} ${entry.observed} ${entry.notes} ${entry.value}`
          .toLowerCase()
          .includes(needle),
    );
  }, [customEffects, filter]);
  // Numbers already in the library are no longer suggested.
  const known = new Set(customEffects.map((entry) => Number(entry.value)));
  const pending = suggestions.filter((entry) => !known.has(Number(entry.value)));

  function submit(event) {
    event.preventDefault();
    if (parseEffectNumber(form.value) === null) {
      setStatus({ tone: "error", text: t("customEffects.invalidNumber") });
      return;
    }
    const saved = saveCustomEffect(form);
    setStatus({ tone: "success", text: t("customEffects.saved", { name: saved.name }) });
    setForm({ ...EMPTY_FORM, kind: form.kind });
  }

  async function exportLibrary() {
    try {
      const path = await dialog.save({
        defaultPath: "bloodborne-custom-effects.json",
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!path) return;
      await writeTextDocument(path, `${JSON.stringify(exportCustomEffects(), null, 2)}\n`);
      setStatus({
        tone: "success",
        text: t("customEffects.exported", { count: customEffects.length }),
      });
    } catch (error) {
      console.error("Custom effects export failed.", error);
      setStatus({ tone: "error", text: t("bulk.transfer.writeFailed") });
    }
  }

  async function importLibrary() {
    try {
      const path = await dialog.open({
        multiple: false,
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!path) return;
      const added = importCustomEffects(JSON.parse(await readTextDocument(path)));
      setStatus({ tone: "success", text: t("customEffects.imported", { count: added }) });
    } catch (error) {
      console.error("Custom effects import failed.", error);
      setStatus({ tone: "error", text: t("customEffects.importFailed") });
    }
  }

  const hex = (value) => `0x${Number(value).toString(16).toUpperCase().padStart(8, "0")}`;

  return (
    <div className="bulk-backdrop custom-effects-backdrop">
      <div
        className="bulk-dialog custom-effects"
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-effects-title"
        ref={dialogRef}
      >
        <button
          type="button"
          className="inventory-dialog__close custom-effects__close"
          onClick={onClose}
          aria-label={t("forge.close")}
          title={t("forge.close")}
        >
          ×
        </button>
        <header className="custom-effects__header">
          <h2 id="custom-effects-title">{t("customEffects.title")}</h2>
          <p>{t("customEffects.lead")}</p>
        </header>

        {pending.length ? (
          <label className="custom-effects__suggestions">
            <span>{t("customEffects.fromThisUpgrade")}</span>
            <DarkSelect
              ariaLabel={t("customEffects.fromThisUpgrade")}
              placeholder={t("customEffects.pickSuggestion", { count: pending.length })}
              value=""
              options={pending.map((entry) => ({
                value: entry.value,
                label: `${hex(entry.value)} · ${entry.label}`,
              }))}
              onChange={(value) => {
                const entry = pending.find((item) => String(item.value) === String(value));
                if (entry)
                  setForm({
                    ...EMPTY_FORM,
                    kind: defaultKind,
                    value: String(entry.value),
                    name: entry.label,
                  });
              }}
            />
          </label>
        ) : null}

        <form className="custom-effects__form" onSubmit={submit}>
          <label>
            <span>{t("customEffects.number")}</span>
            <input
              value={form.value}
              placeholder="165624 / 0x000286F8"
              onChange={(event) => setForm({ ...form, value: event.target.value })}
            />
          </label>
          <label>
            <span>{t("customEffects.name")}</span>
            <input
              value={form.name}
              maxLength={80}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </label>
          <label>
            <span>{t("customEffects.observed")}</span>
            <input
              value={form.observed}
              maxLength={80}
              placeholder="+30%"
              onChange={(event) => setForm({ ...form, observed: event.target.value })}
            />
          </label>
          <label>
            <span>{t("customEffects.kind")}</span>
            <DarkSelect
              ariaLabel={t("customEffects.kind")}
              value={form.kind}
              onChange={(kind) => setForm({ ...form, kind })}
              options={CUSTOM_EFFECT_KINDS.map((kind) => ({
                value: kind,
                label: t(`customEffects.kinds.${kind}`),
              }))}
            />
          </label>
          <label>
            <span>{t("customEffects.status")}</span>
            <DarkSelect
              ariaLabel={t("customEffects.status")}
              value={form.status}
              onChange={(status) => setForm({ ...form, status })}
              options={CUSTOM_EFFECT_STATUSES.map((name) => ({
                value: name,
                label: t(`customEffects.statuses.${name}`),
              }))}
            />
          </label>
          <label className="custom-effects__notes">
            <span>{t("customEffects.notes")}</span>
            <input
              value={form.notes}
              maxLength={400}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
            />
          </label>
          <button type="submit" className="control-button control-button--primary">
            {t("customEffects.save")}
          </button>
        </form>

        {status ? (
          <p className={`bulk-dialog__status bulk-dialog__status--${status.tone}`} role="status">
            {status.text}
          </p>
        ) : null}

        <div className="bulk-dialog__inline">
          <input
            type="search"
            value={filter}
            placeholder={t("customEffects.search")}
            aria-label={t("customEffects.search")}
            onChange={(event) => setFilter(event.target.value)}
          />
          <button
            type="button"
            className="control-button control-button--quiet"
            onClick={exportLibrary}
          >
            {t("customEffects.export")}
          </button>
          <button
            type="button"
            className="control-button control-button--quiet"
            onClick={importLibrary}
          >
            {t("customEffects.import")}
          </button>
        </div>

        {visible.length ? (
          <div className="compare-table-wrap custom-effects__list" tabIndex={0}>
            <table className="compare-table">
              <thead>
                <tr>
                  <th scope="col">{t("customEffects.number")}</th>
                  <th scope="col">{t("customEffects.name")}</th>
                  <th scope="col">{t("customEffects.kind")}</th>
                  <th scope="col">{t("customEffects.status")}</th>
                  <th scope="col" aria-label={t("customEffects.actions")} />
                </tr>
              </thead>
              <tbody>
                {visible.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      {entry.value}
                      <small> {hex(entry.value)}</small>
                    </td>
                    <td>
                      {entry.name}
                      {entry.observed ? <small> · {entry.observed}</small> : null}
                      {entry.notes ? (
                        <small className="custom-effects__note">{entry.notes}</small>
                      ) : null}
                    </td>
                    <td>{t(`customEffects.kinds.${entry.kind}`)}</td>
                    <td>
                      <span
                        className={`custom-effects__status custom-effects__status--${entry.status}`}
                      >
                        {t(`customEffects.statuses.${entry.status}`)}
                      </span>
                    </td>
                    <td className="custom-effects__actions">
                      <button
                        type="button"
                        className="control-button control-button--quiet"
                        onClick={() => setForm({ ...entry, value: String(entry.value) })}
                      >
                        {t("customEffects.edit")}
                      </button>
                      <button
                        type="button"
                        className="control-button control-button--quiet"
                        onClick={() => deleteCustomEffect(entry.id)}
                      >
                        {t("customEffects.delete")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="tools-note">{t("customEffects.empty")}</p>
        )}
        <p className="tools-note">{t("customEffects.warning")}</p>
      </div>
    </div>
  );
}

export default CustomEffectsDialog;
