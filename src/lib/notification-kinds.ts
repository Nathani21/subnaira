/** What a renewal reminder needs for its notification name: which subscription, which charge. */
export interface ReminderKey {
  subscriptionId: string;
  chargeDate: string;
}

/**
 * The name a renewal reminder is scheduled under: one per subscription per charge, so it can be
 * found and cancelled later. Example: "reminder:sub-1:2026-12-15".
 *
 * @param reminder - The reminder's subscription and charge date.
 * @returns The notification identifier.
 */
export function reminderIdentifier({ subscriptionId, chargeDate }: ReminderKey): string {
  return `reminder:${subscriptionId}:${chargeDate}`;
}

/**
 * Whether a scheduled notification is a renewal reminder, judged by the data attached to it. Every
 * reminder carries its `subscriptionId`, including those scheduled before reminders had names, so
 * this also finds those. Other kinds of notification never carry one.
 *
 * @param data - The notification's `content.data`, whatever it is.
 * @returns True for a renewal reminder.
 */
export function isReminderData(data: unknown): boolean {
  return (
    typeof data === 'object' &&
    data !== null &&
    typeof (data as { subscriptionId?: unknown }).subscriptionId === 'string'
  );
}

/** Some notifications couldn't be scheduled; `failed` holds their identifiers. The rest were. */
export class ScheduleError extends Error {
  readonly failed: readonly string[];

  constructor(message: string, failed: readonly string[]) {
    super(message);
    this.name = 'ScheduleError';
    this.failed = failed;
  }
}
