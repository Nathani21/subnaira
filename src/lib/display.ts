import { type Currency, formatUsd } from './currency';
import { type IsoDate, isIsoDate } from './dates';
import { formatNaira } from './money';

/**
 * Naira for reading on screen: like `formatNaira`, but whole amounts drop the ".00".
 * 1000000 → "₦10,000", 155050 → "₦1,550.50". Use `formatNaira` where the exact form is needed.
 *
 * @param amountKobo - Whole number of kobo.
 * @returns The amount, without ".00" when there are no kobo.
 * @throws RangeError if the amount is not a whole number of kobo.
 */
export function displayNaira(amountKobo: number): string {
  const exact = formatNaira(amountKobo);
  // formatNaira always ends in two kobo digits, so this only ever removes ".00".
  return amountKobo % 100 === 0 ? exact.slice(0, -3) : exact;
}

/**
 * Dollars for reading on screen: whole amounts drop the ".00". 2000 → "$20", 1549 → "$15.49".
 *
 * @param amountCents - Whole number of cents.
 * @returns The amount, without ".00" when there are no cents.
 * @throws RangeError if the amount is not a whole number of cents.
 */
export function displayUsd(amountCents: number): string {
  const exact = formatUsd(amountCents);
  return amountCents % 100 === 0 ? exact.slice(0, -3) : exact;
}

/**
 * An amount in its own currency, for reading on screen.
 *
 * @param amount - Whole number in the currency's smallest unit.
 * @param currency - The currency the amount is in.
 * @returns For example "₦19,000" or "$15.49".
 */
export function displayAmount(amount: number, currency: Currency): string {
  return currency === 'USD' ? displayUsd(amount) : displayNaira(amount);
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A date the way people say it: "Fri 4 Dec", with the year only when it isn't this year
 * ("Mon 4 Jan 2027").
 *
 * @param date - The date, "YYYY-MM-DD".
 * @param today - Today's date, "YYYY-MM-DD", to decide whether the year is needed.
 * @returns The friendly date.
 * @throws RangeError if either date is not a real date.
 */
export function friendlyDate(date: IsoDate, today: IsoDate): string {
  if (!isIsoDate(date) || !isIsoDate(today)) {
    throw new RangeError('Dates must be real dates as YYYY-MM-DD');
  }
  const [year, month, day] = date.split('-').map(Number);
  const moment = new Date(0);
  // setUTCFullYear, not Date.UTC, so years are never treated as 19xx.
  moment.setUTCFullYear(year, month - 1, day);
  const text = `${WEEKDAYS[moment.getUTCDay()]} ${day} ${MONTHS[month - 1]}`;
  return date.slice(0, 4) === today.slice(0, 4) ? text : `${text} ${year}`;
}


/**
 * The time of day of a moment, phone's local time, 24-hour: 9:00, 18:05.
 *
 * @param moment - The moment.
 * @returns Hours (no leading zero) and two-digit minutes.
 * @throws RangeError if `moment` is an invalid Date.
 */
export function clockTime(moment: Date): string {
  if (Number.isNaN(moment.getTime())) {
    throw new RangeError('Time must be a valid date');
  }
  return `${moment.getHours()}:${String(moment.getMinutes()).padStart(2, '0')}`;
}