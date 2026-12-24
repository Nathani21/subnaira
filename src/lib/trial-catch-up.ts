import { daysBetween, toIsoDate } from './dates';
import { reminderSchedule, reminderText, type ReminderTiming } from './reminders';
import type { SavedData, Subscription } from './subscriptions';

/** How long after a late trial is saved its catch-up reminder comes. */
export const CATCH_UP_DELAY_MS = 60 * 60 * 1000;

const PREFIX = 'trial-catch-up:';

/** One catch-up reminder: the name it is scheduled under, its words, and the moment to show it. */
export interface TrialCatchUp {
  identifier: string;
  title: string;
  body: string;
  at: Date;
}

/**
 * The name a trial's catch-up reminder is scheduled under: one per subscription per trial end, so
 * scheduling it again replaces it. Example: "trial-catch-up:sub-1:2026-12-23".
 */
function catchUpIdentifier(subscription: Subscription): string {
  return `${PREFIX}${subscription.id}:${subscription.firstCharge}`;
}

/** Whether a scheduled notification is a trial catch-up, judged by its name. */
export function isCatchUpIdentifier(identifier: string): boolean {
  return identifier.startsWith(PREFIX);
}

/**
 * The names of every catch-up that may stay scheduled: one for each free trial in the data. Any
 * other belongs to a trial that was deleted, moved to another date or turned into a paid
 * subscription, and should be cancelled.
 *
 * @param data - The saved data.
 * @returns Identifiers, whether or not a catch-up was ever scheduled under them.
 */
export function catchUpIdentifiers(data: SavedData): string[] {
  return data.subscriptions.filter((subscription) => subscription.freeTrial === true).map(catchUpIdentifier);
}

/**
 * Catch-up reminders for free trials entered too late for their normal reminder. For example, with
 * reminders the day before at 9:00, a trial added at 14:00 that ends tomorrow would otherwise get
 * no warning before it charges.
 *
 * Trials whose name (see `catchUpIdentifiers`) is in `handled` are left out: they were there when the
 * app opened, or have already been dealt with, and must not be reminded twice. A trial moved to
 * another date has a new name, so it is looked at again.
 *
 * @param handled - The names of trials already dealt with.
 * @param data - The saved data.
 * @param now - The current moment.
 * @param timing - When normal reminders come.
 * @returns One reminder per late trial, `CATCH_UP_DELAY_MS` from now. None if the trial will be over by then.
 * @throws RangeError if `now` or `timing` is invalid (see `reminderSchedule`).
 */
export function trialCatchUps(
  handled: ReadonlySet<string>,
  data: SavedData,
  now: Date,
  timing: ReminderTiming,
): TrialCatchUp[] {
  const today = toIsoDate(now);
  const at = new Date(now.getTime() + CATCH_UP_DELAY_MS);
  return data.subscriptions.flatMap((subscription) => {
    if (subscription.freeTrial !== true || handled.has(catchUpIdentifier(subscription))) {
      return [];
    }
    // Counted from the day it is shown, so one that arrives after midnight still says the right day.
    const daysLeft = daysBetween(toIsoDate(at), subscription.firstCharge);
    if (daysLeft < 0) {
      return [];
    }
    const hasNormalReminder = reminderSchedule({ ...data, subscriptions: [subscription] }, today, now, timing).some(
      (reminder) => reminder.chargeDate === subscription.firstCharge,
    );
    if (hasNormalReminder) {
      return [];
    }
    return [
      {
        identifier: catchUpIdentifier(subscription),
        ...reminderText(subscription, subscription.firstCharge, daysLeft, data.rateKoboPerDollar),
        at,
      },
    ];
  });
}
