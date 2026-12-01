import type { BillingCycle } from './billing';
import type { Currency } from './currency';
import { isIsoDate } from './dates';
import { MAX_NAME_LENGTH, type SavedData, type Subscription } from './subscriptions';

/** The outcome of checking something the user typed: the value, or a message to show them. */
export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Turns a typed amount into whole minor units (kobo or cents), without ever using decimals.
 * Accepts "1550", "1,550.50", "₦1,550.5", "$15.49" and spaces; at most two digits after the point.
 *
 * @param text - What the user typed.
 * @returns The amount in minor units (₦1,550.50 → 155050), or a message saying what to fix.
 */
export function parseAmount(text: string): Parsed<number> {
  const cleaned = text.replace(/[\s,₦$]/g, '');
  if (cleaned === '') {
    return { ok: false, error: 'Enter an amount, like 1,550.50' };
  }
  const match = /^(\d*)(?:\.(\d*))?$/.exec(cleaned);
  if (!match || (match[1] === '' && (match[2] ?? '') === '')) {
    return { ok: false, error: 'Use numbers only, like 1,550.50' };
  }
  const fraction = match[2] ?? '';
  if (fraction.length > 2) {
    return { ok: false, error: 'Use at most 2 digits after the decimal point' };
  }
  // Built from the digits as text, so 1550.50 becomes exactly 155050.
  const value = Number(`${match[1] || '0'}${fraction.padEnd(2, '0')}`);
  if (!Number.isSafeInteger(value)) {
    return { ok: false, error: 'That amount is too large' };
  }
  return { ok: true, value };
}

/** Highest rate accepted: ₦1,000,000 per dollar. Anything above is almost certainly a typo (extra zeros). */
export const MAX_RATE_KOBO_PER_DOLLAR = 100_000_000;

/**
 * Turns a typed exchange rate (Naira per dollar) into kobo per dollar.
 *
 * @param text - What the user typed, e.g. "1,550.50".
 * @returns Kobo per dollar (155050), or a message saying what to fix. Zero and rates above
 * `MAX_RATE_KOBO_PER_DOLLAR` are rejected.
 */
export function parseRate(text: string): Parsed<number> {
  const amount = parseAmount(text);
  if (amount.ok && amount.value === 0) {
    return { ok: false, error: 'The rate must be more than 0' };
  }
  if (amount.ok && amount.value > MAX_RATE_KOBO_PER_DOLLAR) {
    return { ok: false, error: 'That rate looks too high. Enter Naira for one dollar, like 1,550.50' };
  }
  return amount;
}

/** What the add/edit form holds while the user is typing. */
export interface SubscriptionDraft {
  name: string;
  amountText: string;
  currency: Currency;
  cycle: BillingCycle;
  firstCharge: string;
  /** True when the subscription is a free trial; `firstCharge` is then the day the trial ends. */
  freeTrial?: boolean;
}

/** Form fields that can have an error message. */
export type DraftField = 'name' | 'amountText' | 'firstCharge';

/**
 * Checks a filled-in form and turns it into a subscription.
 *
 * @param draft - The form's current values.
 * @param id - The id to give the subscription (a new one when adding, the existing one when editing).
 * @returns The subscription, or one message per field that needs fixing.
 */
export function validateDraft(
  draft: SubscriptionDraft,
  id: string,
): { ok: true; subscription: Subscription } | { ok: false; errors: Partial<Record<DraftField, string>> } {
  const errors: Partial<Record<DraftField, string>> = {};
  const name = draft.name.trim();
  if (name.length === 0) {
    errors.name = 'Enter a name, like Netflix';
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.name = `Use at most ${MAX_NAME_LENGTH} characters`;
  }
  const amount = parseAmount(draft.amountText);
  if (!amount.ok) {
    errors.amountText = amount.error;
  }
  if (!isIsoDate(draft.firstCharge)) {
    errors.firstCharge = 'Enter a real date as YYYY-MM-DD, like 2026-01-31';
  }
  if (!amount.ok || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  const subscription: Subscription = {
    id,
    name,
    amount: amount.value,
    currency: draft.currency,
    cycle: draft.cycle,
    firstCharge: draft.firstCharge,
  };
  // Stored only when true, as the saved-data format expects.
  if (draft.freeTrial === true) {
    subscription.freeTrial = true;
  }
  return { ok: true, subscription };
}

/**
 * Adds a subscription, or replaces the one with the same id. Never changes `data` itself.
 *
 * @param data - The current saved data.
 * @param subscription - The subscription to add or replace.
 * @returns New saved data.
 */
export function upsertSubscription(data: SavedData, subscription: Subscription): SavedData {
  const exists = data.subscriptions.some((item) => item.id === subscription.id);
  const subscriptions = exists
    ? data.subscriptions.map((item) => (item.id === subscription.id ? subscription : item))
    : [...data.subscriptions, subscription];
  return { ...data, subscriptions };
}

/**
 * Removes the subscription with the given id (nothing happens if there isn't one). Never changes `data` itself.
 *
 * @param data - The current saved data.
 * @param id - The id to remove.
 * @returns New saved data.
 */
export function removeSubscription(data: SavedData, id: string): SavedData {
  return { ...data, subscriptions: data.subscriptions.filter((item) => item.id !== id) };
}


/**
 * Sets the ₦/$ exchange rate used for dollar subscriptions. Never changes `data` itself.
 *
 * @param data - The current saved data.
 * @param rateKoboPerDollar - Kobo per dollar (from `parseRate`), or null to clear it.
 * @returns New saved data.
 */
export function setExchangeRate(data: SavedData, rateKoboPerDollar: number | null): SavedData {
  return { ...data, rateKoboPerDollar };
}