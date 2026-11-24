import { useEffect, useMemo, useRef, useState } from "react";
import mapData from "../../data/shortcutMaps.json";
import useDialogFocus from "../../utils/useDialogFocus";
import { useLocalization } from "../../i18n/localization";
import ExperimentalBadge from "../../components/ExperimentalBadge";
import { shortcutLabel } from "./shortcutNames";

const MAPS = mapData.maps;

/** Position on the map image, from game coordinates (x, y, z). */
export function mapPoint(chart, position) {
  return { x: (position[0] - chart.x0) * chart.ppm, y: (chart.z1 - position[2]) * chart.ppm };
}

// Map of one area: numbered markers, green when open, red when locked. A
// click on a marker or a row toggles the draft state, like the checkbox.
function ShortcutMapDialog({ title, entries, draft, saved, onToggle, onClose }) {
  const { t } = useLocalization();
  const dialogRef = useDialogFocus(onClose);
  const viewportRef = useRef(null);
  const mapIds = useMemo(
    () => [...new Set(entries.map((entry) => entry.map))].filter((id) => MAPS[id]),
    [entries],
  );
  const [mapId, setMapId] = useState(mapIds[0] ?? null);
  const [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState(null);
  const chart = mapId ? MAPS[mapId] : null;
  const numbered = entries.map((entry, index) => ({ ...entry, number: index + 1 }));
  const onMap = numbered.filter((entry) => entry.map === mapId && entry.positions?.length);
  const withoutPosition = numbered.filter((entry) => !entry.positions?.length || !MAPS[entry.map]);

  useEffect(() => {
    setZoom(1);
    viewportRef.current?.scrollTo({ left: 0, top: 0 });
  }, [mapId]);

  // Bring the selected marker into view.
  useEffect(() => {
    const entry = onMap.find((item) => item.eventFlag === selected);
    const viewport = viewportRef.current;
    if (!entry || !viewport || !chart) return;
    const point = mapPoint(chart, entry.positions[0]);
    const scale = (viewport.clientWidth * zoom) / chart.width;
    viewport.scrollTo({
      left: point.x * scale - viewport.clientWidth / 2,
      top: point.y * scale - viewport.clientHeight / 2,
      behavior: "smooth",
    });
    // onMap is derived from the props on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, zoom, chart]);

  const markerRadius = chart ? Math.max(14, chart.width / 70) : 14;

  function toggle(entry) {
    setSelected(entry.eventFlag);
    onToggle(entry.index, !draft[entry.index]);
  }

  return (
    <div className="bulk-backdrop shortcut-map-backdrop">
      <div
        className="bulk-dialog shortcut-map"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcut-map-title"
        ref={dialogRef}
      >
        <button
          type="button"
          className="inventory-dialog__close shortcut-map__close"
          onClick={onClose}
          aria-label={t("forge.close")}
          title={t("forge.close")}
        >
          ×
        </button>
        <header className="shortcut-map__header">
          <h2 id="shortcut-map-title">{title}</h2>
          <p>{t("shortcuts.map.lead")}</p>
        </header>

        {mapIds.length > 1 ? (
          <div className="chalices__chips" role="group" aria-label={t("shortcuts.map.maps")}>
            {mapIds.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={mapId === id}
                className={`chalices__chip ${mapId === id ? "is-active" : ""}`}
                onClick={() => setMapId(id)}
              >
                {id}
              </button>
            ))}
          </div>
        ) : null}

        <div className="shortcut-map__body">
          <div className="shortcut-map__stage">
            {chart ? (
              <>
                <div className="shortcut-map__tools">
                  <span>
                    <i className="shortcut-map__dot is-open" aria-hidden="true" />
                    {t("shortcuts.open")}
                    <i className="shortcut-map__dot" aria-hidden="true" />
                    {t("shortcuts.locked")}
                  </span>
                  <button
                    type="button"
                    className="control-button control-button--quiet"
                    aria-label={t("shortcuts.map.zoomOut")}
                    disabled={zoom <= 1}
                    onClick={() => setZoom((value) => Math.max(1, value / 1.4))}
                  >
                    −
                  </button>
                  <span>{Math.round(zoom * 100)} %</span>
                  <button
                    type="button"
                    className="control-button control-button--quiet"
                    aria-label={t("shortcuts.map.zoomIn")}
                    disabled={zoom >= 4}
                    onClick={() => setZoom((value) => Math.min(4, value * 1.4))}
                  >
                    +
                  </button>
                </div>
                <div className="shortcut-map__viewport" ref={viewportRef}>
                  <svg
                    viewBox={`0 0 ${chart.width} ${chart.height}`}
                    style={{ width: `${zoom * 100}%` }}
                    role="group"
                    aria-label={t("shortcuts.map.markers", { area: title })}
                  >
                    <image
                      href={`${import.meta.env.BASE_URL}${chart.image}`}
                      x="0"
                      y="0"
                      width={chart.width}
                      height={chart.height}
                    />
                    {onMap.flatMap((entry) =>
                      entry.positions.map((position, point) => {
                        const { x, y } = mapPoint(chart, position);
                        const open = Boolean(draft[entry.index]);
                        const changed = draft[entry.index] !== saved[entry.index];
                        return (
                          <g
                            key={`${entry.eventFlag}-${point}`}
                            className={`shortcut-map__marker ${open ? "is-open" : ""} ${selected === entry.eventFlag ? "is-selected" : ""} ${changed ? "is-changed" : ""}`}
                            role="button"
                            tabIndex={0}
                            aria-label={`${entry.number}. ${shortcutLabel(entry, t)}: ${open ? t("shortcuts.open") : t("shortcuts.locked")}`}
                            onClick={() => toggle(entry)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                toggle(entry);
                              }
                            }}
                          >
                            <title>{shortcutLabel(entry, t)}</title>
                            <circle cx={x} cy={y} r={markerRadius} />
                            <text
                              x={x}
                              y={y}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontSize={markerRadius}
                            >
                              {entry.number}
                            </text>
                          </g>
                        );
                      }),
                    )}
                  </svg>
                </div>
              </>
            ) : (
              <p className="tools-note">{t("shortcuts.map.none")}</p>
            )}
          </div>

          <ol className="shortcut-map__list">
            {numbered.map((entry) => {
              const open = Boolean(draft[entry.index]);
              return (
                <li key={entry.eventFlag}>
                  <button
                    type="button"
                    className={`shortcut-map__row ${selected === entry.eventFlag ? "is-selected" : ""}`}
                    onClick={() => {
                      if (entry.map !== mapId && MAPS[entry.map]) setMapId(entry.map);
                      toggle(entry);
                    }}
                  >
                    <span className={`shortcut-map__number ${open ? "is-open" : ""}`}>
                      {entry.number}
                    </span>
                    <span className="shortcut-map__name">{shortcutLabel(entry, t)}</span>
                    <ExperimentalBadge level={entry.verified ? "tested" : "inferred"} compact />
                    <span className={`shortcuts__state ${open ? "is-open" : ""}`}>
                      {open ? t("shortcuts.open") : t("shortcuts.locked")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        {withoutPosition.length ? (
          <p className="tools-note">
            {t("shortcuts.map.noPosition", { count: withoutPosition.length })}
          </p>
        ) : null}
        <p className="tools-note">{t("shortcuts.map.credit")}</p>
      </div>
    </div>
  );
}

export default ShortcutMapDialog;
