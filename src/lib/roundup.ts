import { calendarEntries, monthGrid, monthOf, monthTitle, shiftMonth, type CalendarMonth } from './calendar';
import { usdToKobo } from './currency';
import { daysBetween, type IsoDate } from './dates';
import { displayAmount, displayNaira, displayUsd } from './display';
import type { SavedData, Subscription } from './subscriptions';

/** The words of one monthly roundup notification. */
export interface RoundupText {
  title: string;
  body: string;
}

/** A roundup with the exact moment to show it and the name it is scheduled under. */
export interface ScheduledRoundup extends RoundupText {
  /** "roundup:2026-11": one per month, so it can be found and replaced. */
  identifier: string;
  month: CalendarMonth;
  at: Date;
}

/** Months of roundups scheduled ahead, so they keep coming even if the app isn't opened for a while. */
export const ROUNDUPS_AHEAD = 3;

/** One payment in the month, with its value in kobo when it can be worked out. */
interface Payment {
  day: IsoDate;
  subscription: Subscription;
  trialEnd: boolean;
  /** Null for a dollar payment when no exchange rate is set. */
  kobo: number | null;
}

/** "November" from "November 2026". */
function monthName(month: CalendarMonth): string {
  return monthTitle(month).split(' ')[0];
}

/** A charge in kobo: Naira as it is, dollars at the rate, or null for dollars with no rate set. */
function koboOf(subscription: Subscription, rateKoboPerDollar: number | null): number | null {
  if (subscription.currency === 'NGN') {
    return subscription.amount;
  }
  return rateKoboPerDollar === null ? null : usdToKobo(subscription.amount, rateKoboPerDollar);
}

function paymentsIn(data: SavedData, month: CalendarMonth): Payment[] {
  const entries = calendarEntries(data, month);
  return Object.keys(entries)
    .sort()
    .flatMap((day) =>
      entries[day]
        // A ₦0 / $0 charge isn't a payment: it doesn't count, and a free "trial" that ends at ₦0 has no bill.
        .filter(({ subscription }) => subscription.amount > 0)
        .map(({ subscription, kind }) => ({
          day,
          subscription,
          trialEnd: kind === 'trialEnd',
          kobo: koboOf(subscription, data.rateKoboPerDollar),
        })),
    );
}

/** The most payments that fall within any 7 days in a row. */
function busiestWeek(payments: readonly Payment[]): number {
  let most = 0;
  for (let i = 0; i < payments.length; i++) {
    let count = 0;
    for (let j = i; j < payments.length && daysBetween(payments[i].day, payments[j].day) <= 6; j++) {
      count++;
    }
    most = Math.max(most, count);
  }
  return most;
}

/**
 * Candidate funny lines for a month, each only when it's true. Rotated by month so the same one
 * doesn't come every time.
 */
function funnyLines(payments: readonly Payment[], totalKobo: number, dollarKobo: number): string[] {
  const lines: string[] = [];
  // "X alone was…" compares each subscription's total for the month (a weekly one counts every
  // payment), and only makes sense when more than one subscription was paid.
  const perSubscription = new Map<string, { name: string; kobo: number }>();
  for (const payment of payments) {
    if (payment.kobo !== null) {
      const sofar = perSubscription.get(payment.subscription.id)?.kobo ?? 0;
      perSubscription.set(payment.subscription.id, { name: payment.subscription.name, kobo: sofar + payment.kobo });
    }
  }
  const subscriptions = new Set(payments.map((payment) => payment.subscription.id));
  let biggest: { name: string; kobo: number } | null = null;
  for (const total of perSubscription.values()) {
    if (biggest === null || total.kobo > biggest.kobo) {
      biggest = total;
    }
  }
  if (subscriptions.size >= 2 && biggest !== null) {
    lines.push(`${biggest.name} alone was ${displayNaira(biggest.kobo)} of it. Hope it was worth it 🍿`);
  }
  if (totalKobo > 0 && dollarKobo * 2 >= totalKobo) {
    const percent = Math.round((dollarKobo / totalKobo) * 100);
    lines.push(`${percent}% of it was in dollars. The exchange rate sends its regards 📉`);
  }
  const week = busiestWeek(payments);
  if (week >= 3) {
    lines.push(`${week} payments landed within one week. Brace yourself 😅`);
  }
  return lines;
}

/**
 * The roundup for a month: what was paid in total, plus one line that's true and (hopefully) funny.
 * Dollar charges are counted in Naira at the saved exchange rate; without a rate they're shown in dollars.
 *
 * @param data - The saved data.
 * @param month - The month to sum up.
 * @returns The title and body, or null if nothing was paid that month.
 * @throws RangeError if the month is out of range.
 */
export function monthRoundup(data: SavedData, month: CalendarMonth): RoundupText | null {
  const payments = paymentsIn(data, month);
  if (payments.length === 0) {
    return null;
  }
  let totalKobo = 0;
  let dollarKobo = 0;
  let unconvertedCents = 0;
  for (const payment of payments) {
    if (payment.kobo === null) {
      unconvertedCents += payment.subscription.amount;
    } else {
      totalKobo += payment.kobo;
      if (payment.subscription.currency === 'USD') {
        dollarKobo += payment.kobo;
      }
    }
  }

  const parts: string[] = [];
  if (totalKobo > 0 || unconvertedCents === 0) {
    parts.push(displayNaira(totalKobo));
  }
  if (unconvertedCents > 0) {
    parts.push(displayUsd(unconvertedCents));
  }
  const title = `${monthName(month)}: ${parts.join(' + ')} on subscriptions 💸`;

  // A trial that turned into a bill is the most useful thing to mention, so it always wins.
  const trial = payments.find((payment) => payment.trialEnd);
  if (trial !== undefined) {
    return {
      title,
      body: `Your ${trial.subscription.name} free trial ended and the first bill came in 👀`,
    };
  }

  const lines = funnyLines(payments, totalKobo, dollarKobo);
  if (lines.length > 0) {
    return { title, body: lines[month.month % lines.length] };
  }
  if (payments.length === 1) {
    const only = payments[0].subscription;
    return { title, body: `Just one payment: ${only.name}, ${displayAmount(only.amount, only.currency)}. Very disciplined 👏` };
  }
  return { title, body: `${payments.length} payments in total. Your wallet felt every one 😮‍💨` };
}

/** Every roundup's notification name starts with this. */
const ROUNDUP_PREFIX = 'roundup:';

/** The name a month's roundup is scheduled under: "roundup:2026-11". */
export function roundupIdentifier({ year, month }: CalendarMonth): string {
  return `${ROUNDUP_PREFIX}${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

/**
 * Whether a scheduled notification is a monthly roundup, judged by its name.
 *
 * @param identifier - The notification's identifier.
 * @returns True for a name made by `roundupIdentifier`.
 */
export function isRoundupIdentifier(identifier: string): boolean {
  return identifier.startsWith(ROUNDUP_PREFIX);
}

/** The last day of a month, "YYYY-MM-DD". */
function lastDay(month: CalendarMonth): IsoDate {
  const days = monthGrid(month)
    .flat()
    .filter((day): day is IsoDate => day !== null);
  return days[days.length - 1];
}

/**
 * The roundups the app should schedule now: one on the last day of this month and each of the next
 * months (`count` in all), at `hour`:00 phone time. Months with nothing paid, and moments already
 * passed, are left out.
 *
 * @param data - The saved data.
 * @param today - Today's date, "YYYY-MM-DD".
 * @param now - The current moment.
 * @param hour - Hour of the day, a whole number from 0 to 23.
 * @param count - How many months to cover, starting with this one.
 * @returns The roundups to schedule, soonest first.
 * @throws RangeError if `today`, `now`, `hour` or `count` is invalid.
 */
export function roundupSchedule(
  data: SavedData,
  today: IsoDate,
  now: Date,
  hour: number,
  count: number = ROUNDUPS_AHEAD,
): ScheduledRoundup[] {
  if (Number.isNaN(now.getTime())) {
    throw new RangeError('now must be a valid date');
  }
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new RangeError('hour must be a whole number from 0 to 23');
  }
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError('count must be a whole number, 1 or more');
  }
  const start = monthOf(today);
  const roundups: ScheduledRoundup[] = [];
  for (let i = 0; i < count; i++) {
    const month = shiftMonth(start, i);
    const text = monthRoundup(data, month);
    if (text === null) {
      continue;
    }
    const [year, monthNumber, day] = lastDay(month).split('-').map(Number);
    const at = new Date(0);
    // Local time on purpose: roundups follow the phone's clock. setFullYear so years are never 19xx.
    at.setFullYear(year, monthNumber - 1, day);
    at.setHours(hour, 0, 0, 0);
    if (at.getTime() > now.getTime()) {
      roundups.push({ ...text, identifier: roundupIdentifier(month), month, at });
    }
  }
  return roundups;
}