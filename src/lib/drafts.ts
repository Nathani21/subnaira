import type { SubscriptionDraft } from './forms';
import type { SavedData, Subscription } from './subscriptions';

/**
 * Writes an amount in minor units (kobo or cents) the way a user would type it, with no symbol
 * or commas, so `parseAmount` reads it back exactly: 155050 → "1550.50", 500000 → "5000".
 *
 * @param amount - Whole minor units, 0 or more.
 * @returns The amount as text.
 * @throws RangeError if `amount` is not a safe whole number of 0 or more.
 */
export function amountToText(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError('amount must be a whole number of minor units, 0 or more');
  }
  const whole = Math.floor(amount / 100);
  const fraction = amount % 100;
  return fraction === 0 ? `${whole}` : `${whole}.${String(fraction).padStart(2, '0')}`;
}

/**
 * Fills the form with an existing subscription, for editing.
 *
 * @param subscription - The subscription to edit.
 * @returns A draft that `validateDraft` turns back into the same subscription (a free trial stays one).
 */
export function draftFromSubscription(subscription: Subscription): SubscriptionDraft {
  const draft: SubscriptionDraft = {
    name: subscription.name,
    amountText: amountToText(subscription.amount),
    currency: subscription.currency,
    cycle: subscription.cycle,
    firstCharge: subscription.firstCharge,
  };
  if (subscription.freeTrial === true) {
    draft.freeTrial = true;
  }
  return draft;
}

/**
 * Finds a subscription by id, e.g. from a screen's URL parameter.
 *
 * @param data - The saved data.
 * @param id - The id to look for. Anything other than a non-empty string (missing, a list) finds nothing.
 * @returns The subscription, or null if there isn't one with that id.
 */
export function findSubscription(data: SavedData, id: unknown): Subscription | null {
  if (typeof id !== 'string' || id.length === 0) {
    return null;
  }
  return data.subscriptions.find((item) => item.id === id) ?? null;
}