import { type BubbleThemeId, DEFAULT_BUBBLE_THEME, isBubbleThemeId } from './bubble-themes';
import { MAX_DAYS_BEFORE, REMINDER_DAYS_BEFORE, REMINDER_HOUR } from './reminders';

/** The user's preferences. Kept apart from the subscriptions, so loading demo data never resets them. */
export interface Settings {
  version: 1;
  /** Days of warning before each charge, 0 (on the day) to `MAX_DAYS_BEFORE`. */
  reminderDaysBefore: number;
  /** Hour of the day reminders appear, 0 to 23, phone's local time. Roundups come at this hour too. */
  reminderHour: number;
  /** Whether the monthly roundup notification comes on the last day of each month. */
  monthlyRoundup: boolean;
  /** The Bubbles chart's theme. A seasonal one is only drawn in its month (see `activeTheme`). */
  bubbleTheme: BubbleThemeId;
}

/** What a new install starts with: the day before, at 9:00, the monthly roundup on, Classic bubbles. */
export function defaultSettings(): Settings {
  return {
    version: 1,
    reminderDaysBefore: REMINDER_DAYS_BEFORE,
    reminderHour: REMINDER_HOUR,
    monthlyRoundup: true,
    bubbleTheme: DEFAULT_BUBBLE_THEME,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkDaysBefore(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_DAYS_BEFORE) {
    throw new RangeError(`Reminder days must be a whole number from 0 to ${MAX_DAYS_BEFORE}`);
  }
  return value;
}

function checkHour(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 23) {
    throw new RangeError('Reminder hour must be a whole number from 0 to 23');
  }
  return value;
}

function checkSwitch(value: unknown): boolean {
  if (typeof value !== 'boolean') {
    throw new RangeError('Monthly roundup must be true or false');
  }
  return value;
}

function checkTheme(value: unknown): BubbleThemeId {
  if (!isBubbleThemeId(value)) {
    throw new RangeError('Bubble theme must be one of the app\'s themes');
  }
  return value;
}

/**
 * A saved theme as read back. Text that isn't a theme any more (for example one a later version
 * removed) falls back to the default rather than making all the settings unreadable.
 */
function readTheme(value: unknown, fallback: BubbleThemeId): BubbleThemeId {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value !== 'string') {
    throw new RangeError('Bubble theme must be text');
  }
  return isBubbleThemeId(value) ? value : fallback;
}

/**
 * Reads saved settings. Nothing saved yet gives the defaults; a setting that is missing (for
 * example one added in a later version of the app) gets its default too, and so does a bubble
 * theme the app no longer has.
 *
 * @param json - The saved text, or null if nothing has been saved.
 * @returns Checked settings.
 * @throws RangeError if the text isn't valid settings (bad JSON, unknown version, a value out of range).
 */
export function parseSettings(json: string | null): Settings {
  const defaults = defaultSettings();
  if (json === null) {
    return defaults;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new RangeError('Saved settings are not valid JSON');
  }
  if (!isRecord(raw)) {
    throw new RangeError('Saved settings are not an object');
  }
  if (raw.version !== 1) {
    // Only numbers are shown: String() on an object from JSON can itself throw a TypeError.
    const shown = typeof raw.version === 'number' ? ` ${raw.version}` : '';
    throw new RangeError(`Saved settings have an unknown version${shown}`);
  }
  return {
    version: 1,
    reminderDaysBefore:
      raw.reminderDaysBefore === undefined ? defaults.reminderDaysBefore : checkDaysBefore(raw.reminderDaysBefore),
    reminderHour: raw.reminderHour === undefined ? defaults.reminderHour : checkHour(raw.reminderHour),
    monthlyRoundup: raw.monthlyRoundup === undefined ? defaults.monthlyRoundup : checkSwitch(raw.monthlyRoundup),
    bubbleTheme: readTheme(raw.bubbleTheme, defaults.bubbleTheme),
  };
}

/**
 * Turns settings into text for saving, after checking them.
 *
 * @param settings - The settings to save.
 * @returns JSON text.
 * @throws RangeError if a value is out of range.
 */
export function serializeSettings(settings: Settings): string {
  return JSON.stringify({
    version: 1,
    reminderDaysBefore: checkDaysBefore(settings.reminderDaysBefore),
    reminderHour: checkHour(settings.reminderHour),
    monthlyRoundup: checkSwitch(settings.monthlyRoundup),
    bubbleTheme: checkTheme(settings.bubbleTheme),
  });
}

/**
 * Describes when reminders come, for the screen: "the day before each charge, at 9:00".
 *
 * @param settings - The current settings.
 * @returns A short phrase.
 */
export function reminderTimingText(settings: Settings): string {
  const days = settings.reminderDaysBefore;
  let when = `${days} days before each charge`;
  if (days === 0) {
    when = 'on the day of each charge';
  } else if (days === 1) {
    when = 'the day before each charge';
  }
  return `${when}, at ${settings.reminderHour}:00`;
}


/** The "days before" choices offered on the Settings screen. */
export const REMINDER_DAY_OPTIONS: readonly number[] = [0, 1, 2, 3, 7];

/** The reminder times offered on the Settings screen (hours, 24-hour clock). */
export const REMINDER_HOUR_OPTIONS: readonly number[] = [7, 9, 12, 18, 21];

/**
 * A short label for a "days before" choice: "On the day", "1 day before", "3 days before".
 *
 * @param days - Days before the charge, 0 or more.
 * @returns The label.
 */
export function daysBeforeLabel(days: number): string {
  if (days === 0) {
    return 'On the day';
  }
  return days === 1 ? '1 day before' : `${days} days before`;
}

/**
 * A short label for a reminder hour: "7:00", "18:00".
 *
 * @param hour - Hour of the day, 0 to 23.
 * @returns The label.
 */
export function hourLabel(hour: number): string {
  return `${hour}:00`;
}