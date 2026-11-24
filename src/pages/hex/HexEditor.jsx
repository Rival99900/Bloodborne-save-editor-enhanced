import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useSearchParams } from "react-router-dom";
import DarkSelect from "../../components/DarkSelect";
import PageShell from "../../components/PageShell";
import { ExperimentalNotice } from "../../components/ExperimentalBadge";
import { SaveContext } from "../../context/context";
import { useLocalization } from "../../i18n/localization";
import { formatOffset, hexByte, parseOffset, parsePattern, regionAt } from "./hexUtils";
import "./hex.css";

const ROW = 16;
const ROWS = 24;
const PAGE = ROW * ROWS;

function HexEditor() {
  const { setSave } = useContext(SaveContext);
  const { t } = useLocalization();
  const [params] = useSearchParams();
  const [map, setMap] = useState(null);
  const [start, setStart] = useState(0);
  const [bytes, setBytes] = useState([]);
  const [selected, setSelected] = useState(() => parseOffset(params.get("offset") ?? "") ?? 0);
  const [goTo, setGoTo] = useState("");
  const [pattern, setPattern] = useState("");
  const [patternMode, setPatternMode] = useState("hex");
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const length = map?.length ?? 0;
  const gridRef = useRef(null);

  const load = useCallback(async (from) => {
    const page = await invoke("read_save_bytes", { offset: from, length: PAGE });
    setBytes(page);
  }, []);

  useEffect(() => {
    invoke("get_byte_map")
      .then(setMap)
      .catch((reason) => setNotice({ tone: "error", text: String(reason) }));
  }, []);

  // Keep the selected byte on screen: the page starts at its row, a few rows up.
  const showOffset = useCallback(
    (offset, { select = true } = {}) => {
      if (!length) return;
      const bounded = Math.max(0, Math.min(length - 1, offset));
      const row = Math.floor(bounded / ROW) * ROW;
      const nextStart = Math.max(0, Math.min(row - ROW * 4, Math.max(0, length - PAGE)));
      const alignedStart = nextStart - (nextStart % ROW);
      setStart(alignedStart);
      if (select) setSelected(bounded);
    },
    [length],
  );

  useEffect(() => {
    if (length) showOffset(selected);
    // Only on first load of the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [length]);

  useEffect(() => {
    if (length) load(start).catch((reason) => setNotice({ tone: "error", text: String(reason) }));
  }, [start, length, load]);

  useEffect(() => {
    const local = selected - start;
    if (local >= 0 && local < bytes.length) setDraft(hexByte(bytes[local]));
  }, [selected, start, bytes]);

  const regionOptions = useMemo(
    () =>
      (map?.regions ?? []).map((region, index) => ({
        value: String(index),
        label: `${regionName(region, t)} · ${formatOffset(region.start)}`,
      })),
    [map, t],
  );
  const fieldOptions = useMemo(
    () =>
      (map?.fields ?? []).map((field, index) => ({
        value: String(index),
        label: `${t(`hex.fields.${field.key}`)}${field.name ? ` · ${field.name}` : ""} · ${formatOffset(field.start)}`,
      })),
    [map, t],
  );

  function scrollRows(rows) {
    if (!length) return;
    const maxStart = Math.max(0, length - PAGE);
    setStart((current) => {
      const next = Math.max(0, Math.min(maxStart, current + rows * ROW));
      return next - (next % ROW);
    });
  }

  // The wheel scrolls the bytes while the cursor is over the grid, and the
  // page everywhere else. React wheel listeners are passive and cannot stop
  // the page from scrolling, hence the native listener.
  const scrollRowsRef = useRef(scrollRows);
  scrollRowsRef.current = scrollRows;
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      const rows = Math.max(1, Math.round(Math.abs(event.deltaY) / 40));
      scrollRowsRef.current(event.deltaY > 0 ? rows : -rows);
    };
    grid.addEventListener("wheel", onWheel, { passive: false });
    return () => grid.removeEventListener("wheel", onWheel);
  }, []);

  function jump(event) {
    event.preventDefault();
    const offset = parseOffset(goTo);
    if (offset == null || offset >= length) {
      setNotice({ tone: "error", text: t("hex.errors.offset") });
      return;
    }
    setNotice(null);
    showOffset(offset);
  }

  async function search(backwards) {
    const needle = parsePattern(pattern, patternMode);
    if (!needle) {
      setNotice({ tone: "error", text: t("hex.errors.pattern") });
      return;
    }
    const found = await invoke("find_save_bytes", { pattern: needle, from: selected, backwards });
    if (found == null) {
      setNotice({ tone: "error", text: t("hex.notFound") });
      return;
    }
    setNotice({ tone: "success", text: t("hex.found", { offset: formatOffset(found) }) });
    showOffset(found);
  }

  async function write(event) {
    event.preventDefault();
    const data = parsePattern(draft, "hex");
    if (!data) {
      setNotice({ tone: "error", text: t("hex.errors.pattern") });
      return;
    }
    setBusy(true);
    try {
      const updated = await setSave(t("revision.bytesWritten"), () =>
        invoke("write_save_bytes", { offset: selected, data }),
      );
      if (updated) {
        await load(start);
        setNotice({
          tone: "success",
          text: t("hex.written", { count: data.length, offset: formatOffset(selected) }),
        });
      }
    } catch (reason) {
      const key = String(reason);
      setNotice({ tone: "error", text: key.startsWith("hex.") ? t(key) : key });
    } finally {
      setBusy(false);
    }
  }

  const local = selected - start;
  const value = local >= 0 && local < bytes.length ? bytes[local] : null;
  const word =
    local >= 0 && local + 3 < bytes.length
      ? (bytes[local] |
          (bytes[local + 1] << 8) |
          (bytes[local + 2] << 16) |
          (bytes[local + 3] << 24)) >>>
        0
      : null;
  const region = map ? regionAt(map.regions, selected) : null;
  const fields = (map?.fields ?? []).filter((field) => field.start === selected);
  const rows = [];
  for (let row = 0; row * ROW < bytes.length; row++) rows.push(row);

  return (
    <PageShell
      className="hex-page"
      eyebrow={t("sidebar.groups.tools")}
      title={t("hex.title")}
      lead={t("hex.lead")}
    >
      <ExperimentalNotice>{t("hex.notice")}</ExperimentalNotice>

      <div className="hex__controls">
        <DarkSelect
          className="hex__select"
          ariaLabel={t("hex.region")}
          placeholder={t("hex.region")}
          value=""
          options={regionOptions}
          onChange={(index) => {
            const target = map.regions[Number(index)];
            if (target) showOffset(target.start);
          }}
        />
        <DarkSelect
          className="hex__select"
          ariaLabel={t("hex.field")}
          placeholder={t("hex.field")}
          value=""
          options={fieldOptions}
          onChange={(index) => {
            const target = map.fields[Number(index)];
            if (target) showOffset(target.start);
          }}
        />
        <form className="hex__inline" onSubmit={jump}>
          <input
            value={goTo}
            placeholder="0x01A2B3"
            aria-label={t("hex.goTo")}
            spellCheck="false"
            onChange={(event) => setGoTo(event.target.value)}
          />
          <button type="submit" className="control-button control-button--quiet">
            {t("hex.goTo")}
          </button>
        </form>
      </div>

      <form
        className="hex__inline hex__search"
        onSubmit={(event) => {
          event.preventDefault();
          search(false);
        }}
      >
        <DarkSelect
          className="hex__mode"
          ariaLabel={t("hex.patternMode")}
          value={patternMode}
          onChange={setPatternMode}
          options={[
            { value: "hex", label: t("hex.modes.hex") },
            { value: "text", label: t("hex.modes.text") },
          ]}
        />
        <input
          value={pattern}
          placeholder={patternMode === "hex" ? "40 F0 FF FF" : "FACE"}
          aria-label={t("hex.search")}
          spellCheck="false"
          onChange={(event) => setPattern(event.target.value)}
        />
        <button
          type="button"
          className="control-button control-button--quiet"
          onClick={() => search(true)}
        >
          {t("hex.previous")}
        </button>
        <button type="submit" className="control-button control-button--quiet">
          {t("hex.next")}
        </button>
      </form>

      <div className="hex__body">
        <div
          className="hex__grid"
          tabIndex={0}
          role="grid"
          aria-label={t("hex.title")}
          ref={gridRef}
          onKeyDown={(event) => {
            const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: ROW, ArrowUp: -ROW };
            if (event.key === "PageDown") scrollRows(ROWS - 2);
            else if (event.key === "PageUp") scrollRows(-(ROWS - 2));
            else if (moves[event.key]) {
              event.preventDefault();
              showOffset(selected + moves[event.key]);
            }
          }}
        >
          <div className="hex__row hex__row--head" role="row">
            <span className="hex__offset">{t("hex.offset")}</span>
            {Array.from({ length: ROW }, (_, i) => (
              <span key={i} className="hex__col">
                {hexByte(i)}
              </span>
            ))}
            <span className="hex__ascii">ASCII</span>
          </div>
          {rows.map((row) => {
            const rowStart = start + row * ROW;
            const slice = bytes.slice(row * ROW, row * ROW + ROW);
            return (
              <div key={rowStart} className="hex__row" role="row">
                <span className="hex__offset">{formatOffset(rowStart)}</span>
                {slice.map((byte, i) => {
                  const offset = rowStart + i;
                  const zone = map ? regionAt(map.regions, offset) : null;
                  return (
                    <button
                      key={offset}
                      type="button"
                      role="gridcell"
                      className={`hex__byte ${zone ? `hex__byte--${zone.key}` : ""} ${offset === selected ? "is-selected" : ""}`}
                      aria-selected={offset === selected}
                      aria-label={`${formatOffset(offset)} ${hexByte(byte)}`}
                      onClick={() => setSelected(offset)}
                    >
                      {hexByte(byte)}
                    </button>
                  );
                })}
                <span className="hex__ascii">
                  {slice
                    .map((byte) => (byte >= 32 && byte < 127 ? String.fromCharCode(byte) : "."))
                    .join("")}
                </span>
              </div>
            );
          })}
        </div>

        <aside className="hex__detail">
          <h2>{formatOffset(selected)}</h2>
          {value != null ? (
            <dl>
              <dt>{t("hex.value")}</dt>
              <dd>
                {hexByte(value)} · {value} · {value.toString(2).padStart(8, "0")}
              </dd>
              {word != null ? (
                <>
                  <dt>{t("hex.word")}</dt>
                  <dd>{word}</dd>
                </>
              ) : null}
              <dt>{t("hex.zone")}</dt>
              <dd>{region ? regionName(region, t) : t("hex.unknownZone")}</dd>
              {fields.map((field) => (
                <div key={`${field.key}-${field.name}-${field.mask}`} className="hex__field">
                  <dt>{t(`hex.fields.${field.key}`)}</dt>
                  <dd>
                    {field.name}
                    {field.mask != null
                      ? ` · ${t("hex.bit", { mask: hexByte(field.mask), state: value & field.mask ? t("hex.on") : t("hex.off") })}`
                      : ""}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          <form className="hex__write" onSubmit={write}>
            <label>
              <span>{t("hex.writeAt", { offset: formatOffset(selected) })}</span>
              <input
                value={draft}
                spellCheck="false"
                placeholder="01 FF 00"
                onChange={(event) => setDraft(event.target.value)}
              />
            </label>
            <button
              type="submit"
              className="control-button control-button--primary"
              disabled={busy}
            >
              {t("hex.write")}
            </button>
          </form>
          <p className="tools-note">{t("hex.writeHelp")}</p>
          {notice ? (
            <p className={`chalices__status chalices__status--${notice.tone}`} role="status">
              {notice.text}
            </p>
          ) : null}
          <div className="hex__legend" aria-label={t("hex.legend")}>
            {["upgrades", "character", "inventory", "storage", "flags", "altar"].map((key) => (
              <span key={key}>
                <i className={`hex__swatch hex__byte--${key}`} aria-hidden="true" />
                {t(`hex.regions.${key}`)}
              </span>
            ))}
          </div>
        </aside>
      </div>
      <div className="hex__pager">
        <button
          type="button"
          className="control-button control-button--quiet"
          onClick={() => scrollRows(-ROWS)}
        >
          {t("hex.pageUp")}
        </button>
        <span className="tools-note">
          {formatOffset(start)} – {formatOffset(Math.min(length, start + PAGE) - 1)} /{" "}
          {length.toLocaleString()} {t("hex.bytes")}
        </span>
        <button
          type="button"
          className="control-button control-button--quiet"
          onClick={() => scrollRows(ROWS)}
        >
          {t("hex.pageDown")}
        </button>
      </div>
    </PageShell>
  );
}

function regionName(region, t) {
  const name = t(`hex.regions.${region.key}`);
  return region.number ? `${name} ${region.number}` : name;
}

export default HexEditor;
