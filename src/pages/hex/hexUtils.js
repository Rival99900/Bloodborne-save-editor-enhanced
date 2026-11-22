// Helpers of the byte editor (pure, tested in hexUtils.test.js).
export const hexByte = (value) => value.toString(16).toUpperCase().padStart(2, "0");
export const formatOffset = (value) => `0x${value.toString(16).toUpperCase().padStart(6, "0")}`;

/** "0x1A2B", "1A2Bh" or decimal; null when invalid. */
export function parseOffset(text) {
  const value = String(text).trim();
  let number = null;
  if (/^0x[0-9a-f]+$/i.test(value)) number = Number.parseInt(value.slice(2), 16);
  else if (/^[0-9a-f]+h$/i.test(value)) number = Number.parseInt(value.slice(0, -1), 16);
  else if (/^\d+$/.test(value)) number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

/** Bytes of a search or a write: "40 F0 ff ff" / "40F0FFFF" in hex mode, raw ASCII in text mode. */
export function parsePattern(text, mode = "hex") {
  const value = String(text);
  if (mode === "text") {
    if (!value.length || value.length > 256 || /[^\x20-\x7e]/.test(value)) return null;
    return Array.from(value, (char) => char.charCodeAt(0));
  }
  const compact = value.replace(/(0x|[\s,])/gi, "");
  if (!compact.length || compact.length % 2 || /[^0-9a-f]/i.test(compact) || compact.length > 512)
    return null;
  return compact.match(/../g).map((pair) => Number.parseInt(pair, 16));
}

/** Most specific region holding `offset` (altars sit inside the flag area). */
export function regionAt(regions, offset) {
  let best = null;
  for (const region of regions) {
    if (offset >= region.start && offset < region.start + region.length) {
      if (!best || region.length < best.length) best = region;
    }
  }
  return best;
}
