import type { Currency } from './currency';
import { type IsoDate, isIsoDate } from './dates';

/** The themes the Bubbles chart can be drawn in. */
export type BubbleThemeId = 'classic' | 'lagos-sunset' | 'christmas' | 'halloween';

/** One look for the Bubbles chart. */
export interface BubbleTheme {
  id: BubbleThemeId;
  /** Shown on the picker. */
  name: string;
  /** Bubble colour for each currency. The bubbles' text is always white on these. */
  colors: Readonly<Record<Currency, string>>;
  /** A small decoration for the chart corner, or null for none. */
  emoji: string | null;
  /** The month (1–12) a seasonal theme can be used in, or null if it's available all year. */
  seasonMonth: number | null;
}

/** Every theme, in picker order. Classic first: it's the default and the fallback. */
export const BUBBLE_THEMES: readonly BubbleTheme[] = [
  {
    id: 'classic',
    name: 'Classic',
    colors: { NGN: '#15803d', USD: '#1d4ed8' },
    emoji: null,
    seasonMonth: null,
  },
  {
    id: 'lagos-sunset',
    name: 'Lagos Sunset',
    colors: { NGN: '#c2410c', USD: '#6b21a8' },
    emoji: null,
    seasonMonth: null,
  },
  {
    id: 'christmas',
    name: 'Christmas',
    colors: { NGN: '#b91c1c', USD: '#166534' },
    emoji: '❄️',
    seasonMonth: 12,
  },
  {
    id: 'halloween',
    name: 'Halloween',
    colors: { NGN: '#b45309', USD: '#3b0764' },
    emoji: '🎃',
    seasonMonth: 10,
  },
];

/** The theme used when none was picked, or when the picked one is out of season. */
export const DEFAULT_BUBBLE_THEME: BubbleThemeId = 'classic';

/**
 * Whether a text is one of the theme ids.
 *
 * @param value - Anything.
 * @returns True for "classic", "lagos-sunset", "christmas" or "halloween".
 */
export function isBubbleThemeId(value: unknown): value is BubbleThemeId {
  return BUBBLE_THEMES.some((theme) => theme.id === value);
}

function themeById(id: BubbleThemeId): BubbleTheme {
  // Every id has a theme (isBubbleThemeId and the type make sure of it); classic is the safety net.
  return BUBBLE_THEMES.find((theme) => theme.id === id) ?? BUBBLE_THEMES[0];
}

function monthOfDate(today: IsoDate): number {
  if (!isIsoDate(today)) {
    throw new RangeError('today must be a real date as YYYY-MM-DD');
  }
  return Number(today.slice(5, 7));
}

/**
 * The themes that can be picked today: the all-year ones, plus a seasonal one in its month
 * (Christmas in December, Halloween in October).
 *
 * @param today - Today's date, "YYYY-MM-DD".
 * @returns The themes in picker order.
 * @throws RangeError if `today` is not a real date.
 */
export function availableThemes(today: IsoDate): BubbleTheme[] {
  const month = monthOfDate(today);
  return BUBBLE_THEMES.filter((theme) => theme.seasonMonth === null || theme.seasonMonth === month);
}

/**
 * The theme to draw the chart in today: the chosen one if it's available, otherwise Classic
 * (so a Christmas pick quietly goes back to Classic in January, and comes back next December).
 *
 * @param chosen - The theme saved in settings.
 * @param today - Today's date, "YYYY-MM-DD".
 * @returns The theme to use.
 * @throws RangeError if `today` is not a real date.
 */
export function activeTheme(chosen: BubbleThemeId, today: IsoDate): BubbleTheme {
  const available = availableThemes(today).some((theme) => theme.id === chosen);
  return themeById(available ? chosen : DEFAULT_BUBBLE_THEME);
}

/** Relative luminance of a "#rrggbb" colour, as defined by WCAG. */
function luminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (match === null) {
    throw new RangeError(`Colour must be #rrggbb, got ${hex}`);
  }
  const channels = [0, 2, 4].map((start) => {
    const value = parseInt(match[1].slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * The WCAG contrast ratio between two colours, from 1 (none) to 21 (black on white).
 * Body text needs at least 4.5.
 *
 * @param a - A colour, "#rrggbb".
 * @param b - Another colour, "#rrggbb".
 * @returns The ratio.
 * @throws RangeError if a colour isn't "#rrggbb".
 */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
