import { useContext, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { SaveContext } from "../../context/context";
import { useLocalization } from "../../i18n/localization";

// Pages grouped by theme (v0.8.0). Groups fold; the group of the current page
// always stays open.
const GROUPS = [
  {
    key: "items",
    pages: [
      { to: "/", key: "inventory", end: true },
      { to: "/storage", key: "storage" },
    ],
  },
  {
    key: "character",
    pages: [
      { to: "/stats", key: "stats" },
      { to: "/character", key: "character" },
    ],
  },
  {
    key: "world",
    pages: [
      { to: "/bosses", key: "bosses" },
      { to: "/npcs", key: "npcs", experimental: true },
      { to: "/chalices", key: "chalices" },
      { to: "/shortcuts", key: "shortcuts", experimental: true },
      { to: "/flags", key: "flags" },
    ],
  },
  {
    key: "tools",
    pages: [
      { to: "/patches", key: "patches" },
      { to: "/tools", key: "tools" },
      { to: "/hex", key: "hex", experimental: true },
      { to: "/slots", key: "slots" },
    ],
  },
];

const FOLDED_KEY = "bloodborne-save-editor.sidebar-folded.v1";

function readFolded() {
  try {
    const value = JSON.parse(localStorage.getItem(FOLDED_KEY) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function isCurrent(page, pathname) {
  return page.end ? pathname === page.to : pathname.startsWith(page.to);
}

function SideBar() {
  const { save } = useContext(SaveContext);
  const { t } = useLocalization();
  const { pathname } = useLocation();
  const [folded, setFolded] = useState(readFolded);

  function toggle(key) {
    setFolded((current) => {
      const next = current.includes(key)
        ? current.filter((entry) => entry !== key)
        : [...current, key];
      try {
        localStorage.setItem(FOLDED_KEY, JSON.stringify(next));
      } catch {
        // Folding is a convenience; it simply is not remembered.
      }
      return next;
    });
  }

  return (
    <aside className="sidebar" aria-label={t("sidebar.workspace")}>
      <div className="sidebar__header">
        <p className="sidebar__eyebrow">{t("sidebar.workspace")}</p>
        <p className="sidebar__title">{t("sidebar.characterData")}</p>
      </div>

      <nav className="sidebar__nav" aria-label={t("sidebar.characterData")}>
        {GROUPS.map((group) => {
          const holdsCurrent = save && group.pages.some((page) => isCurrent(page, pathname));
          const open = holdsCurrent || !folded.includes(group.key);
          const listId = `sidebar-group-${group.key}`;
          return (
            <section key={group.key} className="sidebar__group">
              <button
                type="button"
                className="sidebar__group-toggle"
                aria-expanded={open}
                aria-controls={listId}
                disabled={holdsCurrent}
                onClick={() => toggle(group.key)}
              >
                <span>{t(`sidebar.groups.${group.key}`)}</span>
                <span className="sidebar__chevron" aria-hidden="true">
                  {open ? "▾" : "▸"}
                </span>
              </button>
              {open ? (
                <div id={listId} className="sidebar__group-pages">
                  {group.pages.map(({ to, key, end, experimental }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      aria-disabled={!save}
                      tabIndex={save ? 0 : -1}
                      onClick={(event) => {
                        if (!save) event.preventDefault();
                      }}
                      className={({ isActive }) =>
                        `nav-link ${isActive && save ? "active" : ""} ${save ? "" : "disabled"}`
                      }
                    >
                      <span className="nav-link__label">
                        {t(`sidebar.${key}`)}
                        {experimental ? (
                          <span className="nav-link__exp" title={t("experimental.title")}>
                            β
                          </span>
                        ) : null}
                      </span>
                      <span className="nav-link__description">
                        {t(`sidebar.${key}Description`)}
                      </span>
                    </NavLink>
                  ))}
                </div>
              ) : null}
            </section>
          );
        })}
      </nav>
    </aside>
  );
}

export default SideBar;
