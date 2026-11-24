import { lazy, Suspense, useContext } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import SideBar from "./SideBar";
import { SaveContext } from "../../context/context";
import { ItemsProvider } from "../../context/itemsContext";
import { ImagesContext } from "../../context/imagesContext";
import { useLocalization } from "../../i18n/localization";
const Inventory = lazy(() => import("../inventory/Inventory"));
const Stats = lazy(() => import("../stats/Stats"));
const Character = lazy(() => import("../character/Character"));
const EquippedGems = lazy(() => import("./EquippedGems"));
const Bosses = lazy(() => import("../bosses/Bosses"));
const Npcs = lazy(() => import("../npcs/Npcs"));
const Patches = lazy(() => import("../patches/Patches"));
const Flags = lazy(() => import("../flags/Flags"));
const Tools = lazy(() => import("../tools/Tools"));
const Chalices = lazy(() => import("../chalices/Chalices"));
const Shortcuts = lazy(() => import("../shortcuts/Shortcuts"));
const HexEditor = lazy(() => import("../hex/HexEditor"));
const CharacterCopy = lazy(() => import("../slots/CharacterCopy"));

const Main = ({ save, setSave, loading, currentPath = "" }) => {
  const { loading: loadingImages } = useContext(ImagesContext);
  const { t } = useLocalization();

  return (
    <>
      <div
        className={`startup-overlay ${loadingImages ? "" : "fade-out"}`}
        aria-hidden={!loadingImages}
      >
        <img src="/assets/icon.webp" width="120" height="120" alt="" />
        <p>{t("operation.preparing")}</p>
        <div className="spinner" />
      </div>

      <main className="editor-shell">
        <SaveContext.Provider value={{ save, setSave, currentPath }}>
          <SideBar />

          {loading ? (
            <div className="operation-state" role="status">
              <div className="spinner" />
              <div>
                <p className="operation-state__eyebrow">{t("operation.eyebrow")}</p>
                <p className="operation-state__title">{t("operation.title")}</p>
              </div>
            </div>
          ) : null}

          {save ? (
            <Suspense
              fallback={
                <div className="operation-state" role="status">
                  <div className="spinner" />
                  <div>
                    <p className="operation-state__eyebrow">{t("operation.preparing")}</p>
                    <p className="operation-state__title">{t("operation.title")}</p>
                  </div>
                </div>
              }
            >
              <Routes>
                <Route
                  path="/"
                  element={
                    <ItemsProvider>
                      <Inventory key="inventory" inv={save.inventory} isStorage={false} />
                    </ItemsProvider>
                  }
                />
                <Route
                  path="/storage"
                  element={
                    <ItemsProvider>
                      <Inventory key="storage" inv={save.storage} isStorage />
                    </ItemsProvider>
                  }
                />
                <Route path="/stats" element={<Stats />} />
                <Route path="/character" element={<Character />} />
                <Route
                  path="/equippedGems"
                  element={
                    <ItemsProvider>
                      <EquippedGems />
                    </ItemsProvider>
                  }
                />
                <Route path="/bosses" element={<Bosses />} />
                <Route path="/npcs" element={<Npcs />} />
                <Route path="/patches" element={<Patches />} />
                <Route path="/flags" element={<Flags />} />
                <Route path="/chalices" element={<Chalices />} />
                <Route path="/shortcuts" element={<Shortcuts />} />
                <Route path="/hex" element={<HexEditor />} />
                <Route path="/slots" element={<CharacterCopy />} />
                <Route
                  path="/tools"
                  element={
                    <ItemsProvider>
                      <Tools currentPath={currentPath} />
                    </ItemsProvider>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          ) : (
            <section className="empty-state" aria-labelledby="welcome-title">
              <p className="empty-state__eyebrow">{t("home.eyebrow")}</p>
              <h1 id="welcome-title">{t("home.title")}</h1>
              <p className="empty-state__lead">{t("home.lead")}</p>

              <div className="empty-state__grid">
                <article>
                  <span className="step-number">01</span>
                  <h2>{t("home.stepOneTitle")}</h2>
                  <p>{t("home.stepOneDescription")}</p>
                </article>
                <article>
                  <span className="step-number">02</span>
                  <h2>{t("home.stepTwoTitle")}</h2>
                  <p>{t("home.stepTwoDescription")}</p>
                </article>
                <article>
                  <span className="step-number">03</span>
                  <h2>{t("home.stepThreeTitle")}</h2>
                  <p>{t("home.stepThreeDescription")}</p>
                </article>
              </div>

              <a
                className="help-link"
                href="https://github.com/Noxde/Bloodborne-save-editor/wiki/How-to-decrypt-a-save"
                target="_blank"
                rel="noreferrer"
              >
                {t("home.guide")}
              </a>
            </section>
          )}
        </SaveContext.Provider>
      </main>
    </>
  );
};

export default Main;
