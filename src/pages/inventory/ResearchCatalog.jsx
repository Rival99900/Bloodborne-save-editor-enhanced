import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import ExperimentalBadge from "../../components/ExperimentalBadge";
import { useLocalization } from "../../i18n/localization";

const FAMILIES = ["items", "weapons", "armors"];

// Research records (Argagaes' tool): present in the game parameters, never
// obtainable in normal play, never tested in game.
function ResearchCatalog({ selected, onSelect }) {
  const { t } = useLocalization();
  const [catalog, setCatalog] = useState(null);
  const [family, setFamily] = useState("items");
  const [query, setQuery] = useState("");

  useEffect(() => {
    invoke("return_research_catalog")
      .then(setCatalog)
      .catch(() => setCatalog({ items: [], weapons: [], armors: [] }));
  }, []);

  const entries = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (catalog?.[family] ?? []).filter(
      (entry) =>
        !needle || `${entry.id} ${entry.name} ${entry.kind}`.toLowerCase().includes(needle),
    );
  }, [catalog, family, query]);

  return (
    <div className="research-catalog">
      <div className="chalices__chips" role="group" aria-label={t("inventory.researchFamily")}>
        {FAMILIES.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={family === key}
            className={`chalices__chip ${family === key ? "is-active" : ""}`}
            onClick={() => {
              setFamily(key);
              onSelect(null);
            }}
          >
            {t(`inventory.researchFamilies.${key}`)} ({catalog?.[key]?.length ?? 0})
          </button>
        ))}
      </div>
      <input
        type="search"
        className="research-catalog__search"
        value={query}
        placeholder={t("inventory.researchSearch")}
        aria-label={t("inventory.researchSearch")}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ul className="research-catalog__list">
        {entries.map((entry) => {
          const isSelected = selected?.id === entry.id && selected?.family === family;
          return (
            <li key={`${family}-${entry.id}`}>
              <button
                type="button"
                aria-pressed={isSelected}
                className={`research-catalog__row ${isSelected ? "is-selected" : ""}`}
                onClick={() => onSelect({ ...entry, family })}
              >
                <code>{entry.id}</code>
                <span>{entry.name}</span>
                <small>{entry.kind}</small>
                <ExperimentalBadge level="untested" compact />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default ResearchCatalog;
