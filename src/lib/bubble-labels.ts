import { formatCompactNaira } from './money';

/** Approximate width of one character at the name font size (12px), in screen units. */
const CHAR_WIDTH = 7;
/** Space kept clear inside the bubble edge on each side. */
const PADDING = 6;
/** Bubbles at least this big can show the full name, if it fits. Smaller ones get the monogram. */
export const MIN_LABEL_RADIUS = 30;
/** Bubbles at least this big also show the monthly amount under the name or monogram. */
export const MIN_AMOUNT_RADIUS = 40;
/** Bubbles smaller than this show no text at all: even two letters wouldn't be readable. */
export const MIN_MONOGRAM_RADIUS = 14;

/** Font sizes for the title line. */
export const NAME_SIZE = 12;
/** A monogram in a bubble big enough for a name: a little larger, so it looks deliberate. */
export const BIG_MONOGRAM_SIZE = 15;
/** A monogram in a small bubble. */
export const SMALL_MONOGRAM_SIZE = 11;

/** What to write inside one bubble. Null means "write nothing on that line". */
export interface BubbleLabel {
  /** The full name, its monogram, or null. */
  title: string | null;
  /** Font size for the title. */
  titleSize: number;
  amount: string | null;
}

/**
 * Code point ranges that are never part of a name's letters: punctuation, symbols, emoji and the
 * joiners/marks that go with them. (Ranges, not a `\p{L}` regex: the Hermes engine on phones
 * doesn't support Unicode property escapes, and an unsupported regex crashes the app.)
 */
const SYMBOL_RANGES: readonly (readonly [number, number])[] = [
  [0x00a0, 0x00bf], // Latin-1 punctuation and signs: £ ¥ © ® ° …
  [0x00d7, 0x00d7], // ×
  [0x00f7, 0x00f7], // ÷
  [0x0300, 0x036f], // combining accents on their own
  [0x2000, 0x2bff], // general punctuation, currency (₦ $ €), arrows, maths, dingbats, misc symbols ⭐
  [0x3000, 0x303f], // CJK punctuation
  [0xe000, 0xf8ff], // private use
  [0xfe00, 0xfe0f], // emoji variation selectors
  [0x1f000, 0x1faff], // emoji and pictographs
];

/**
 * Whether a character counts as part of a name: a digit, a letter with upper/lower case, or a
 * letter from a script without case (Chinese, Arabic, Hindi…). Symbols and emoji don't.
 */
function isNameChar(char: string): boolean {
  if (char >= '0' && char <= '9') {
    return true;
  }
  if (char.toLowerCase() !== char.toUpperCase()) {
    return true;
  }
  const code = char.codePointAt(0) ?? 0;
  // ASCII that isn't a letter or digit is punctuation, a symbol or a control character.
  if (code < 0x80) {
    return false;
  }
  return !SYMBOL_RANGES.some(([from, to]) => code >= from && code <= to);
}

function isCapital(char: string): boolean {
  return char !== char.toLowerCase() && char === char.toUpperCase();
}

/**
 * A short 1–2 character stand-in for a name, for bubbles too small for the whole name.
 * A capital inside the first word is kept with its first letter ("iCloud+" → "iC", "DStv" → "DS",
 * "ChatGPT Plus" → "CG"); otherwise the first letters of the first two words ("Mobile data" → "MD");
 * otherwise the first letter ("Netflix" → "N"). Letters from scripts without capitals count too
 * ("中文 Music" → "中M"); symbols and emoji are skipped.
 *
 * @param name - The subscription name.
 * @returns The monogram; the name's first character if it has no letters or digits, or "?" if empty.
 */
export function monogram(name: string): string {
  const trimmed = name.trim();
  const words = trimmed
    .split(/\s+/)
    .map((word) => Array.from(word).filter(isNameChar))
    .filter((word) => word.length > 0);
  if (words.length === 0) {
    return Array.from(trimmed)[0] ?? '?';
  }
  const first = words[0];
  const innerCapital = first.slice(1).find(isCapital);
  if (innerCapital !== undefined) {
    return `${first[0]}${innerCapital}`;
  }
  if (words.length >= 2) {
    return `${first[0]}${words[1][0]}`.toUpperCase();
  }
  return first[0].toUpperCase();
}

/**
 * Decides what text goes inside a bubble: the whole name when it fits, otherwise its monogram
 * (never a name cut short with "…"); and, for bigger bubbles, the monthly cost in short form like "₦19K".
 *
 * @param name - The subscription name.
 * @param monthlyKobo - Monthly cost in kobo.
 * @param radius - The bubble's radius in screen units.
 * @returns The lines to draw; only tiny bubbles get none (they can still be tapped for details).
 * @throws RangeError if the radius is negative or not finite, or the amount is not a whole number of kobo.
 */
export function bubbleLabel(name: string, monthlyKobo: number, radius: number): BubbleLabel {
  if (!Number.isFinite(radius) || radius < 0) {
    throw new RangeError('Radius must be a finite number, zero or more');
  }
  const amount = formatCompactNaira(monthlyKobo); // also validates the amount
  if (radius < MIN_MONOGRAM_RADIUS) {
    return { title: null, titleSize: NAME_SIZE, amount: null };
  }
  if (radius < MIN_LABEL_RADIUS) {
    return { title: monogram(name), titleSize: SMALL_MONOGRAM_SIZE, amount: null };
  }
  const maxChars = Math.floor((2 * radius - 2 * PADDING) / CHAR_WIDTH);
  const trimmed = name.trim();
  const fits = Array.from(trimmed).length <= maxChars;
  return {
    title: fits ? trimmed : monogram(name),
    titleSize: fits ? NAME_SIZE : BIG_MONOGRAM_SIZE,
    amount: radius >= MIN_AMOUNT_RADIUS ? amount : null,
  };
}
