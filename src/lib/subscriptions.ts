import type { BillingCycle } from './billing';
import type { Currency } from './currency';
import { type IsoDate, isIsoDate } from './dates';

/** One subscription, as the app stores it. */
export interface Subscription {
  /** Unique within the saved data. */
  id: string;
  /** What the user calls it, e.g. "Netflix". */
  name: string;
  /** The charge in the currency's smallest unit: kobo for NGN, cents for USD. */
  amount: number;
  currency: Currency;
  cycle: BillingCycle;
  /**
   * The date of the first charge, "YYYY-MM-DD". For a free trial, this is the day the trial ends
   * and the first payment is taken.
   */
  firstCharge: IsoDate;
  /** Present (and true) only for a free trial: nothing is paid until `firstCharge`. */
  freeTrial?: true;
}

/**
 * The saved-data format this version of the app writes.
 * - 1: the original format.
 * - 2: subscriptions may be marked as a free trial (`freeTrial: true`).
 */
export const DATA_VERSION = 2;

/** Everything the app saves on the phone. */
export interface SavedData {
  /** Format version, so a future app version can upgrade old data instead of misreading it. */
  version: typeof DATA_VERSION;
  /** Naira per dollar in kobo (₦1,550.50 = 155050), or null until the user enters one. */
  rateKoboPerDollar: number | null;
  subscriptions: Subscription[];
}

/** Longest subscription name accepted. */
export const MAX_NAME_LENGTH = 60;

const CURRENCIES: readonly Currency[] = ['NGN', 'USD'];
const CYCLES: readonly BillingCycle[] = ['weekly', 'monthly', 'quarterly', 'yearly'];

/** What a fresh install starts with. */
export function emptySavedData(): SavedData {
  return { version: DATA_VERSION, rateKoboPerDollar: null, subscriptions: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSubscription(value: unknown, position: number, version: 1 | 2): Subscription {
  const where = `Subscription ${position + 1}`;
  if (!isRecord(value)) {
    throw new RangeError(`${where} is not an object`);
  }
  const { id, name, amount, currency, cycle, firstCharge, freeTrial } = value;
  if (typeof id !== 'string' || id.length === 0) {
    throw new RangeError(`${where} has no id`);
  }
  if (typeof name !== 'string' || name.trim().length === 0 || name.length > MAX_NAME_LENGTH) {
    throw new RangeError(`${where} needs a name of 1 to ${MAX_NAME_LENGTH} characters`);
  }
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`${where} has an invalid amount`);
  }
  if (!CURRENCIES.includes(currency as Currency)) {
    throw new RangeError(`${where} has an unknown currency`);
  }
  if (!CYCLES.includes(cycle as BillingCycle)) {
    throw new RangeError(`${where} has an unknown billing cycle`);
  }
  if (!isIsoDate(firstCharge)) {
    throw new RangeError(`${where} has an invalid first charge date`);
  }
  // Version 1 had no trials: any `freeTrial` there is an unexpected extra field, dropped like the rest,
  // so every version 1 subscription stays paid.
  const trialFlag = version === 1 ? undefined : freeTrial;
  if (trialFlag !== undefined && typeof trialFlag !== 'boolean') {
    throw new RangeError(`${where} has an invalid free-trial flag`);
  }
  // Rebuild the object so unexpected extra fields are dropped. `freeTrial` is only kept when true,
  // so a paid subscription looks the same whether it was saved with `false` or without the flag.
  const subscription: Subscription = {
    id,
    name,
    amount,
    currency: currency as Currency,
    cycle: cycle as BillingCycle,
    firstCharge,
  };
  if (trialFlag === true) {
    subscription.freeTrial = true;
  }
  return subscription;
}

/**
 * Reads saved data back from storage, checking every field, and upgrades older formats.
 *
 * Bad data is reported, never silently replaced, so a bug can't wipe the user's subscriptions.
 * Version 1 data is upgraded to version 2: it has no free trials, so every subscription stays a paid
 * one and only the version number changes. The upgraded data is written the next time the app saves.
 *
 * @param json - The stored text, or null if nothing has been saved yet.
 * @returns The saved data in the current format (`DATA_VERSION`), or empty data when nothing was saved.
 * @throws RangeError with a message saying what is wrong if the text is not valid saved data
 * (not JSON, unknown version, bad rate, a bad subscription, or two subscriptions with the same id).
 */
export function parseSavedData(json: string | null): SavedData {
  if (json === null) {
    return emptySavedData();
  }
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new RangeError('Saved data is not valid JSON');
  }
  if (!isRecord(raw)) {
    throw new RangeError('Saved data is not an object');
  }
  // Every version this app knows how to read. A newer version (from a newer app) is refused rather
  // than misread.
  const version = raw.version;
  if (version !== 1 && version !== DATA_VERSION) {
    // Only numbers are shown: String() on an object from JSON can itself throw a TypeError.
    const shown = typeof version === 'number' ? ` ${version}` : '';
    throw new RangeError(`Saved data has an unknown version${shown}`);
  }
  const rate = raw.rateKoboPerDollar;
  if (rate !== null && (typeof rate !== 'number' || !Number.isSafeInteger(rate) || rate <= 0)) {
    throw new RangeError('Saved exchange rate must be null or a whole, positive number of kobo');
  }
  if (!Array.isArray(raw.subscriptions)) {
    throw new RangeError('Saved subscriptions are not a list');
  }
  const subscriptions = raw.subscriptions.map((item, position) => parseSubscription(item, position, version));
  const seen = new Set<string>();
  for (const subscription of subscriptions) {
    if (seen.has(subscription.id)) {
      throw new RangeError(`Two subscriptions share the id "${subscription.id}"`);
    }
    seen.add(subscription.id);
  }
  return { version: DATA_VERSION, rateKoboPerDollar: rate, subscriptions };
}

/**
 * Turns saved data into text for storage, always in the current format. `parseSavedData` reads it back.
 *
 * @param data - The data to save.
 * @returns JSON text.
 */
export function serializeSavedData(data: SavedData): string {
  return JSON.stringify({ ...data, version: DATA_VERSION });
}