import type { IsoDate } from './dates';
import type { SubscriptionDraft } from './forms';
import type { SavedData } from './subscriptions';

/**
 * A blank add form: Naira, monthly, first charge today.
 *
 * @param today - Today's date, "YYYY-MM-DD".
 * @returns A draft with an empty name and amount.
 */
export function emptyDraft(today: IsoDate): SubscriptionDraft {
  return { name: '', amountText: '', currency: 'NGN', cycle: 'monthly', firstCharge: today };
}

/** How many random ids to try before giving up (a clash is already about 1 in 2 billion). */
const MAX_ATTEMPTS = 20;
/** Six base-36 characters of randomness. */
const RANDOM_RANGE = 36 ** 6;

/**
 * Makes an id that no existing subscription uses, like "sub-mi2k3x1a-0f9zq2".
 *
 * Time and randomness are passed in so tests can control them.
 *
 * @param taken - Ids already in use.
 * @param now - The current time in milliseconds (`Date.now()`); a whole number, 0 or more.
 * @param random - Returns a number from 0 up to (not including) 1 (`Math.random`).
 * @returns A new id.
 * @throws RangeError if `now` or a value from `random` is out of range, or if no unused id is found.
 */
export function newSubscriptionId(taken: readonly string[], now: number, random: () => number): string {
  if (!Number.isSafeInteger(now) || now < 0) {
    throw new RangeError('now must be a whole number of milliseconds, 0 or more');
  }
  const used = new Set(taken);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const r = random();
    if (!(r >= 0 && r < 1)) {
      throw new RangeError('random must return a number from 0 up to (not including) 1');
    }
    const suffix = Math.floor(r * RANDOM_RANGE).toString(36).padStart(6, '0');
    const id = `sub-${now.toString(36)}-${suffix}`;
    if (!used.has(id)) {
      return id;
    }
  }
  throw new RangeError('Could not make an unused id');
}

/**
 * Makes an id for a new subscription in `data`, avoiding every id already saved there.
 *
 * @param data - The current saved data.
 * @param now - The current time in milliseconds (`Date.now()`).
 * @param random - Returns a number from 0 up to (not including) 1 (`Math.random`).
 * @returns A new id.
 * @throws RangeError in the same cases as `newSubscriptionId`.
 */
export function newIdFor(data: SavedData, now: number, random: () => number): string {
  return newSubscriptionId(
    data.subscriptions.map((item) => item.id),
    now,
    random,
  );
}