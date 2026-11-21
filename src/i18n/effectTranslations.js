// Generated display translations. English effect strings and IDs remain canonical for save operations.
const translationLoaders = {
  fr: () => import("./effectTranslations/fr.json"),
  it: () => import("./effectTranslations/it.json"),
  de: () => import("./effectTranslations/de.json"),
  es: () => import("./effectTranslations/es.json"),
  nl: () => import("./effectTranslations/nl.json"),
  pl: () => import("./effectTranslations/pl.json"),
  ru: () => import("./effectTranslations/ru.json"),
  da: () => import("./effectTranslations/da.json"),
  nb: () => import("./effectTranslations/nb.json"),
  fi: () => import("./effectTranslations/fi.json"),
  sv: () => import("./effectTranslations/sv.json"),
  tr: () => import("./effectTranslations/tr.json"),
  "pt-PT": () => import("./effectTranslations/pt-PT.json"),
};

const cache = new Map();
// translations object -> language, for the suffixes built by the backend.
const languageOf = new WeakMap();

// Suffixes of effects outside the catalogue (data_handling/effects.rs).
// {r} rank, {t} tier, {l} level.
const SUFFIXES = {
  fr: ["rang {r}, hors catalogue", "effet coupé, niveau {t} rang {r}", "effet coupé, niveau {l}"],
  it: [
    "grado {r}, fuori catalogo",
    "effetto tagliato, livello {t} grado {r}",
    "effetto tagliato, livello {l}",
  ],
  de: [
    "Rang {r}, außerhalb des Katalogs",
    "gestrichener Effekt, Stufe {t} Rang {r}",
    "gestrichener Effekt, Stufe {l}",
  ],
  es: [
    "rango {r}, fuera del catálogo",
    "efecto recortado, nivel {t} rango {r}",
    "efecto recortado, nivel {l}",
  ],
  nl: [
    "rang {r}, buiten de catalogus",
    "geschrapt effect, niveau {t} rang {r}",
    "geschrapt effect, niveau {l}",
  ],
  pl: [
    "ranga {r}, poza katalogiem",
    "wycięty efekt, poziom {t} ranga {r}",
    "wycięty efekt, poziom {l}",
  ],
  ru: [
    "ранг {r}, вне каталога",
    "вырезанный эффект, уровень {t} ранг {r}",
    "вырезанный эффект, уровень {l}",
  ],
  da: [
    "rang {r}, uden for kataloget",
    "fjernet effekt, niveau {t} rang {r}",
    "fjernet effekt, niveau {l}",
  ],
  nb: [
    "rang {r}, utenfor katalogen",
    "fjernet effekt, nivå {t} rang {r}",
    "fjernet effekt, nivå {l}",
  ],
  fi: [
    "taso {r}, luettelon ulkopuolella",
    "poistettu efekti, aste {t} taso {r}",
    "poistettu efekti, aste {l}",
  ],
  sv: [
    "rang {r}, utanför katalogen",
    "borttagen effekt, nivå {t} rang {r}",
    "borttagen effekt, nivå {l}",
  ],
  tr: [
    "derece {r}, katalog dışı",
    "kesilmiş efekt, seviye {t} derece {r}",
    "kesilmiş efekt, seviye {l}",
  ],
  "pt-PT": [
    "nível {r}, fora do catálogo",
    "efeito cortado, grau {t} nível {r}",
    "efeito cortado, grau {l}",
  ],
};
const SUFFIX_PATTERNS = [
  /^(.*) \(rank (\d+), beyond the catalogue\)$/,
  /^(.*) \(cut effect, tier (\d+) rank (\d+)\)$/,
  /^(.*) \(cut effect, level (\d+)\)$/,
];
const VALUE = /\s*[+-]?\d+(?:[.,]\d+)?%?\s*$/;
const strippedIndex = new WeakMap();

// "Physical ATK UP +27.2%" -> "Physical ATK UP", for bases without a value.
function strippedTranslation(translations, base) {
  if (!strippedIndex.has(translations)) {
    const index = new Map();
    for (const [source, target] of Object.entries(translations)) {
      const key = source.replace(VALUE, "");
      if (key && key !== source && !index.has(key))
        index.set(key, target.replace(VALUE, "").replace(/\s*:\s*$/, ""));
    }
    strippedIndex.set(translations, index);
  }
  return translations[base] ?? strippedIndex.get(translations).get(base) ?? base;
}

/** Marks a translations object with its language (used by tests and loaders). */
export function tagEffectTranslations(translations, language) {
  languageOf.set(translations, language);
  return translations;
}

function localizeSuffix(translations, text) {
  const language = languageOf.get(translations);
  const forms = SUFFIXES[language];
  if (!forms) return undefined;
  for (const [index, pattern] of SUFFIX_PATTERNS.entries()) {
    const match = text.match(pattern);
    if (!match) continue;
    const values =
      index === 0 ? { r: match[2] } : index === 1 ? { t: match[2], r: match[3] } : { l: match[2] };
    const suffix = forms[index].replace(/\{(\w)\}/g, (_, key) => values[key]);
    return `${strippedTranslation(translations, match[1])} (${suffix})`;
  }
  return undefined;
}

export async function loadEffectTranslations(language) {
  const loader = translationLoaders[language];
  if (!loader) return undefined;
  if (!cache.has(language)) {
    cache.set(
      language,
      loader()
        .then((module) => {
          const translations = module.default?.effects ?? {};
          languageOf.set(translations, language);
          return translations;
        })
        .catch(() => undefined),
    );
  }
  return cache.get(language);
}

// Translation data occasionally contains a duplicated or contradictory sign such as
// `++18.8%` or `+-10`. This is presentation-only normalization: canonical effect
// IDs and the source strings persisted in a save are never changed.
export function normalizeEffectDisplaySigns(text) {
  if (typeof text !== "string") return text;
  return text.replace(/[+-]\s*[+-](?=\s*(?:\d|[.,]\d))/g, (match) => match.trim().at(-1));
}

export function localizeEffectText(translations, sourceText) {
  if (!sourceText || !translations) return normalizeEffectDisplaySigns(sourceText);
  const direct = translations[sourceText];
  if (direct) return normalizeEffectDisplaySigns(direct);
  return normalizeEffectDisplaySigns(localizeSuffix(translations, sourceText) ?? sourceText);
}
