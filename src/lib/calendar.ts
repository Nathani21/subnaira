import { type IsoDate, isIsoDate, nextChargeDate } from './dates';
import type { SavedData, Subscription } from './subscriptions';

/** A month of a year. `month` is 1 (January) to 12 (December). */
export interface CalendarMonth {
  year: number;
  month: number;
}

/** What happens to a subscription on a day: a normal charge, or the day its free trial ends. */
export type CalendarEntryKind = 'charge' | 'trialEnd';

/** One subscription due on one day. */
export interface CalendarEntry {
  subscription: Subscription;
  kind: CalendarEntryKind;
}

/** Column headings for `monthGrid`, Monday first. */
export const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** Same range the rest of the app accepts for dates. */
const MIN_YEAR = 1900;
const MAX_YEAR = 9999;

function checkMonth({ year, month }: CalendarMonth): void {
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(`year must be a whole number from ${MIN_YEAR} to ${MAX_YEAR}`);
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError('month must be a whole number from 1 to 12');
  }
}

function isoDate(year: number, month: number, day: number): IsoDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this month. Years from 1900 are safe with Date.UTC.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Every day of the month, "YYYY-MM-DD", in order. */
function daysOf({ year, month }: CalendarMonth): IsoDate[] {
  return Array.from({ length: daysInMonth(year, month) }, (_, i) => isoDate(year, month, i + 1));
}

/**
 * The month a date falls in.
 *
 * @param date - A date, "YYYY-MM-DD".
 * @returns Its year and month.
 * @throws RangeError if `date` is not a real date.
 */
export function monthOf(date: IsoDate): CalendarMonth {
  if (!isIsoDate(date)) {
    throw new RangeError('date must be a real date as YYYY-MM-DD');
  }
  return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) };
}

/**
 * Moves forwards or backwards by whole months, across year ends.
 *
 * @param from - The starting month.
 * @param months - How many months to move; negative goes back.
 * @returns The month reached.
 * @throws RangeError if either month is out of range or `months` is not a whole number.
 */
export function shiftMonth(from: CalendarMonth, months: number): CalendarMonth {
  checkMonth(from);
  if (!Number.isInteger(months)) {
    throw new RangeError('months must be a whole number');
  }
  const index = from.year * 12 + (from.month - 1) + months;
  const result = { year: Math.floor(index / 12), month: (index % 12) + 1 };
  checkMonth(result);
  return result;
}

/**
 * The heading for a month: "December 2026".
 *
 * @param month - The month.
 * @returns Month name and year.
 * @throws RangeError if the month is out of range.
 */
export function monthTitle(month: CalendarMonth): string {
  checkMonth(month);
  return `${MONTH_NAMES[month.month - 1]} ${month.year}`;
}

/**
 * The month laid out in weeks, Monday to Sunday, as on a wall calendar. Days outside the month are null.
 *
 * @param month - The month.
 * @returns 4 to 6 weeks of 7 cells each; each cell is a date "YYYY-MM-DD" or null.
 * @throws RangeError if the month is out of range.
 */
export function monthGrid(month: CalendarMonth): (IsoDate | null)[][] {
  checkMonth(month);
  const days = daysOf(month);
  // getUTCDay: 0 is Sunday. Shift so Monday is 0.
  const blanksBefore = (new Date(Date.UTC(month.year, month.month - 1, 1)).getUTCDay() + 6) % 7;
  const cells: (IsoDate | null)[] = [...Array<null>(blanksBefore).fill(null), ...days];
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  const weeks: (IsoDate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

/**
 * What is due on each day of a month: every charge from each subscription's first charge onwards.
 * The first charge of a free trial is marked `trialEnd`.
 *
 * @param data - The saved data.
 * @param month - The month.
 * @returns Entries by date "YYYY-MM-DD"; days with nothing due are left out. Each day's entries
 *   are sorted by name, then id.
 * @throws RangeError if the month is out of range.
 */
export function calendarEntries(data: SavedData, month: CalendarMonth): Record<IsoDate, CalendarEntry[]> {
  checkMonth(month);
  const days = daysOf(month);
  const byDay: Record<IsoDate, CalendarEntry[]> = {};
  for (const subscription of data.subscriptions) {
    for (const day of days) {
      // A day is a charge day exactly when the next charge from that day is that day.
      if (nextChargeDate(subscription.firstCharge, subscription.cycle, day) !== day) {
        continue;
      }
      const kind: CalendarEntryKind =
        subscription.freeTrial === true && day === subscription.firstCharge ? 'trialEnd' : 'charge';
      (byDay[day] ??= []).push({ subscription, kind });
    }
  }
  for (const entries of Object.values(byDay)) {
    entries.sort(
      (a, b) =>
        a.subscription.name.localeCompare(b.subscription.name) ||
        (a.subscription.id < b.subscription.id ? -1 : a.subscription.id > b.subscription.id ? 1 : 0),
    );
  }
  return byDay;
}