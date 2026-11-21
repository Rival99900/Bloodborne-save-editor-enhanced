import { createContext } from "react";
import RUNE_PRESETS from "../data/runePresets";
import { useCatalogs } from "./useCatalogs";
import { useUserForgePresets } from "./forgePresets";
import { useCustomEffects } from "./customEffects";

// Shared catalogues, built-in Rune presets, personal Forge presets and the
// custom effect library.
export const ItemsContext = createContext();

export const ItemsProvider = ({ children }) => {
  const catalogs = useCatalogs();
  const forgePresets = useUserForgePresets();
  const customEffects = useCustomEffects();

  return (
    <ItemsContext.Provider
      value={{ ...catalogs, runePresets: RUNE_PRESETS, ...forgePresets, ...customEffects }}
    >
      {children}
    </ItemsContext.Provider>
  );
};
