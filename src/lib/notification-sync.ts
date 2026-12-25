import { ScheduleError } from './notification-kinds';

/** One notification to schedule, whatever its kind. */
export interface PlannedNotification {
  identifier: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  at: Date;
}

/** The three things needed from the phone; replaced in tests. */
export interface NotificationPhone<Scheduled extends { identifier: string }> {
  list: () => Promise<readonly Scheduled[]>;
  cancel: (identifier: string) => Promise<void>;
  schedule: (planned: PlannedNotification) => Promise<void>;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Runs `action` on every item, so one failure doesn't stop the rest. Returns what went wrong. */
async function tryEach<T>(items: readonly T[], action: (item: T) => Promise<void>) {
  const failures: { item: T; error: unknown }[] = [];
  for (const item of items) {
    try {
      await action(item);
    } catch (error) {
      failures.push({ item, error });
    }
  }
  return failures;
}

/**
 * Cancels the scheduled notifications that `isOld` picks, then schedules `planned`. Every step is
 * tried even when another fails: a warning about money must not be lost because an unrelated old
 * notification couldn't be cancelled.
 *
 * @param phone - Lists, cancels and schedules notifications.
 * @param isOld - Picks the scheduled notifications to cancel; the rest are left alone.
 * @param planned - The notifications to schedule.
 * @param what - What they are called in error messages, e.g. "reminders".
 * @throws ScheduleError after trying everything. `failed` holds only the identifiers that couldn't be
 * scheduled, so it is empty when the only problem was cancelling.
 */
export async function replaceNotifications<Scheduled extends { identifier: string }>(
  phone: NotificationPhone<Scheduled>,
  isOld: (scheduled: Scheduled) => boolean,
  planned: readonly PlannedNotification[],
  what: string,
): Promise<void> {
  const problems: string[] = [];

  try {
    const old = (await phone.list()).filter(isOld);
    const notCancelled = await tryEach(old, (item) => phone.cancel(item.identifier));
    if (notCancelled.length > 0) {
      const first = errorText(notCancelled[0].error);
      problems.push(`${notCancelled.length} of ${old.length} old ${what} couldn't be cancelled: ${first}`);
    }
  } catch (error) {
    problems.push(`old ${what} couldn't be checked: ${errorText(error)}`);
  }

  const notScheduled = await tryEach(planned, phone.schedule);
  if (notScheduled.length > 0) {
    const first = errorText(notScheduled[0].error);
    problems.push(`${notScheduled.length} of ${planned.length} ${what} couldn't be scheduled: ${first}`);
  }

  if (problems.length > 0) {
    throw new ScheduleError(
      problems.join('; '),
      notScheduled.map(({ item }) => item.identifier),
    );
  }
}
