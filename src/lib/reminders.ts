import { toKobo } from './currency';
import { type IsoDate, isIsoDate, nextChargeDate } from './dates';
import { displayAmount, displayNaira } from './display';
import type { SavedData, Subscription } from './subscriptions';

/** One reminder to show on a given day. The app picks the time of day when it schedules it. */
export interface Reminder {
  subscriptionId: string;
  /** The day to show the reminder, "YYYY-MM-DD". */
  date: IsoDate;
  /** The charge it warns about, "YYYY-MM-DD". */
  chargeDate: IsoDate;
  title: string;
  body: string;
}

/** Most reminders planned at once. iPhones keep at most 64 scheduled notifications per app. */
export const MAX_REMINDERS = 60;

/**
 * Upcoming charges reminded per subscription, so reminders keep coming even if the app isn't
 * opened for a while (5 weeks for weekly, 5 months for monthly). The app re-plans when it opens.
 */
export const REMINDERS_PER_SUBSCRIPTION = 5;

/** Most days of warning allowed. A week keeps every reminder before the charge it is about. */
export const MAX_DAYS_BEFORE = 7;

/** Moves a valid "YYYY-MM-DD" date by whole days (negative goes back). */
function addDays(date: IsoDate, days: number): IsoDate {
  const [year, month, day] = date.split('-').map(Number);
  const moved = new Date(0);
  // setUTCFullYear, not Date.UTC, so years are never treated as 19xx.
  moved.setUTCFullYear(year, month - 1, day + days);
  const y = String(moved.getUTCFullYear()).padStart(4, '0');
  const m = String(moved.getUTCMonth() + 1).padStart(2, '0');
  const d = String(moved.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "today", "tomorrow" or "in 3 days". */
function whenText(daysBefore: number): string {
  if (daysBefore === 0) {
    return 'today';
  }
  if (daysBefore === 1) {
    return 'tomorrow';
  }
  return `in ${daysBefore} days`;
}

/** The amount, with roughly what a dollar amount comes to in Naira when a rate is set. */
function priceText(subscription: Subscription, rateKoboPerDollar: number | null): string {
  const amount = displayAmount(subscription.amount, subscription.currency);
  if (subscription.currency === 'USD' && rateKoboPerDollar !== null) {
    const naira = displayNaira(toKobo(subscription.amount, 'USD', rateKoboPerDollar));
    return `${amount} (about ${naira})`;
  }
  return amount;
}

/**
 * The words of one reminder. The charge that ends a free trial gets its own wording, since that is
 * the last chance to cancel before paying; every later charge is a normal renewal.
 */
export function reminderText(
  subscription: Subscription,
  chargeDate: IsoDate,
  daysBefore: number,
  rateKoboPerDollar: number | null,
): { title: string; body: string } {
  const when = whenText(daysBefore);
  const price = priceText(subscription, rateKoboPerDollar);
  if (subscription.freeTrial === true && chargeDate === subscription.firstCharge) {
    return {
      title: `Your ${subscription.name} free trial ends ${when}`,
      body: `Cancel now if you don't want to pay ${price}.`,
    };
  }
  return { title: `${subscription.name} renews ${when}`, body: price };
}

/** Plain character-by-character order; right for "YYYY-MM-DD" dates and for ids. */
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Works out the upcoming reminders for each subscription: `daysBefore` days ahead of each of its next
 * `REMINDERS_PER_SUBSCRIPTION` charges. A charge whose reminder day has already passed is skipped.
 *
 * @param data - The saved data.
 * @param today - Today's date, "YYYY-MM-DD".
 * @param daysBefore - Days of warning, a whole number from 0 (on the day) to `MAX_DAYS_BEFORE`.
 * @returns Reminders from today onwards, soonest first (ties by name, then id), at most `MAX_REMINDERS`.
 * @throws RangeError if `today` is not a valid date or `daysBefore` is out of range.
 */
export function planReminders(data: SavedData, today: IsoDate, daysBefore: number): Reminder[] {
  return planAll(data, today, daysBefore).slice(0, MAX_REMINDERS);
}

/** `planReminders` without the cap: every planned reminder, soonest first. */
function planAll(data: SavedData, today: IsoDate, daysBefore: number): Reminder[] {
  if (!isIsoDate(today)) {
    throw new RangeError('today must be a real date as YYYY-MM-DD');
  }
  if (!Number.isInteger(daysBefore) || daysBefore < 0 || daysBefore > MAX_DAYS_BEFORE) {
    throw new RangeError(`daysBefore must be a whole number from 0 to ${MAX_DAYS_BEFORE}`);
  }
  const planned = data.subscriptions.flatMap((subscription) => {
    const next = (after: IsoDate) => nextChargeDate(subscription.firstCharge, subscription.cycle, after);
    let chargeDate = next(today);
    // Charges are at least 7 days apart, so one step is always enough.
    if (addDays(chargeDate, -daysBefore) < today) {
      chargeDate = next(addDays(chargeDate, 1));
    }
    const items: { reminder: Reminder; name: string }[] = [];
    for (let i = 0; i < REMINDERS_PER_SUBSCRIPTION; i++) {
      const reminder: Reminder = {
        subscriptionId: subscription.id,
        date: addDays(chargeDate, -daysBefore),
        chargeDate,
        ...reminderText(subscription, chargeDate, daysBefore, data.rateKoboPerDollar),
      };
      items.push({ reminder, name: subscription.name });
      chargeDate = next(addDays(chargeDate, 1));
    }
    return items;
  });
  // Ties are broken by the subscription's own name (not the title, where "renews…" or "Your … free
  // trial" would change the order), then by id so the order is always the same.
  planned.sort(
    (a, b) =>
      compareText(a.reminder.date, b.reminder.date) ||
      a.name.localeCompare(b.name) ||
      compareText(a.reminder.subscriptionId, b.reminder.subscriptionId),
  );
  return planned.map((item) => item.reminder);
}

/** A planned reminder with the exact moment to show it. */
export interface ScheduledReminder extends Reminder {
  at: Date;
}

/** How many days ahead of a charge the app reminds (for now; a setting later). */
export const REMINDER_DAYS_BEFORE = 1;

/** The hour of the day reminders appear, phone's local time (9 = 9:00 am). */
export const REMINDER_HOUR = 9;

/**
 * Gives each reminder its exact moment (its day at `hour`:00, phone's local time) and drops any
 * whose moment has already passed.
 *
 * @param reminders - Reminders from `planReminders`.
 * @param now - The current moment.
 * @param hour - Hour of the day, a whole number from 0 to 23.
 * @returns The reminders still to come, in the same order, each with `at`.
 * @throws RangeError if `now` is not a valid date or `hour` is out of range.
 */
export function atHour(reminders: readonly Reminder[], now: Date, hour: number): ScheduledReminder[] {
  if (Number.isNaN(now.getTime())) {
    throw new RangeError('now must be a valid date');
  }
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new RangeError('hour must be a whole number from 0 to 23');
  }
  return reminders.flatMap((reminder) => {
    const [year, month, day] = reminder.date.split('-').map(Number);
    const at = new Date(0);
    // Local time on purpose: reminders follow the phone's clock. setFullYear so years are never 19xx.
    at.setFullYear(year, month - 1, day);
    at.setHours(hour, 0, 0, 0);
    return at.getTime() > now.getTime() ? [{ ...reminder, at }] : [];
  });
}

/** When reminders come: days before each charge (0 to `MAX_DAYS_BEFORE`) and hour of the day (0 to 23). */
export interface ReminderTiming {
  daysBefore: number;
  hour: number;
}

/**
 * Everything the app should schedule right now: the reminder plan at `timing.daysBefore` days,
 * shown at `timing.hour`, without any whose moment has passed. The `MAX_REMINDERS` cap is applied
 * after removing past ones, so they never take up places that later reminders could use.
 *
 * @param data - The saved data.
 * @param today - Today's date, "YYYY-MM-DD".
 * @param now - The current moment.
 * @param timing - Days before and hour; defaults to the day before at 9:00.
 * @returns At most `MAX_REMINDERS` reminders to schedule, soonest first.
 * @throws RangeError if `timing` is out of range (see `planReminders` and `atHour`).
 */
export function reminderSchedule(
  data: SavedData,
  today: IsoDate,
  now: Date,
  timing: ReminderTiming = { daysBefore: REMINDER_DAYS_BEFORE, hour: REMINDER_HOUR },
): ScheduledReminder[] {
  return atHour(planAll(data, today, timing.daysBefore), now, timing.hour).slice(0, MAX_REMINDERS);
}