import { type IsoDate, isIsoDate, toIsoDate } from './dates';

/** Earliest date the picker offers; older dates are rejected by the rest of the app anyway. */
export const PICKER_MIN_YEAR = 1900;

/**
 * Turns a "YYYY-MM-DD" date into the Date a calendar picker shows: that day at 12:00 noon,
 * phone's local time. Noon (not midnight) keeps the day the same even if the phone's clock
 * moves an hour for daylight saving.
 *
 * @param date - A real date, "YYYY-MM-DD".
 * @returns A Date on that local day.
 * @throws RangeError if `date` is not a real date.
 */
export function toPickerDate(date: IsoDate): Date {
  if (!isIsoDate(date)) {
    throw new RangeError('Date must be a real date as YYYY-MM-DD');
  }
  const [year, month, day] = date.split('-').map(Number);
  const picked = new Date(0);
  // setFullYear, not the Date(year, …) constructor, so years are never treated as 19xx.
  picked.setFullYear(year, month - 1, day);
  picked.setHours(12, 0, 0, 0);
  return picked;
}

/**
 * Turns the Date a picker hands back into "YYYY-MM-DD", using the phone's local day.
 *
 * @param picked - The Date chosen in the picker.
 * @returns The local calendar day it falls on.
 * @throws RangeError if `picked` is an invalid Date.
 */
export function fromPickerDate(picked: Date): IsoDate {
  return toIsoDate(picked);
}

/** The earliest date the picker should allow, 1 Jan `PICKER_MIN_YEAR`. */
export function pickerMinimumDate(): Date {
  return toPickerDate(`${PICKER_MIN_YEAR}-01-01`);
}