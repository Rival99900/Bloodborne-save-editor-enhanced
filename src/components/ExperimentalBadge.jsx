import { useLocalization } from "../i18n/localization";

// One badge for every write that is not fully validated in game (v0.8.0).
// tested: checked in game; inferred: deduced from save comparisons;
// untested: never tried.
export const EXPERIMENTAL_LEVELS = ["tested", "inferred", "untested"];

function ExperimentalBadge({ level = "untested", compact = false }) {
  const { t } = useLocalization();
  const safeLevel = EXPERIMENTAL_LEVELS.includes(level) ? level : "untested";
  return (
    <span
      className={`exp-badge exp-badge--${safeLevel} ${compact ? "exp-badge--compact" : ""}`}
      title={t(`experimental.levelHelp.${safeLevel}`)}
    >
      {t(`experimental.level.${safeLevel}`)}
    </span>
  );
}

/** Warning shown at the top of a page or a dialog that writes experimental data. */
export function ExperimentalNotice({ children }) {
  const { t } = useLocalization();
  return (
    <div className="exp-notice" role="note">
      <strong>{t("experimental.title")}</strong>
      <p>{children ?? t("experimental.notice")}</p>
    </div>
  );
}

export default ExperimentalBadge;
