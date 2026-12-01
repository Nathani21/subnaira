import { type IsoDate, daysBetween } from './dates';
import { friendlyDate } from './display';
import type { Subscription } from './subscriptions';

/**
 * Whether a subscription is still in its free trial today. The trial runs up to and including the
 * day it ends (`firstCharge`, when the first payment is taken); after that it's a normal subscription.
 *
 * @param subscription - The subscription.
 * @param today - Today's date, "YYYY-MM-DD".
 * @returns True while the free trial hasn't ended.
 */
export function isInFreeTrial(subscription: Subscription, today: IsoDate): boolean {
  return subscription.freeTrial === true && daysBetween(today, subscription.firstCharge) >= 0;
}

/**
 * The line shown under a subscription that is still in its free trial: "Free trial · ends today",
 * "… ends tomorrow", or "… ends Fri 4 Dec".
 *
 * @param subscription - The subscription.
 * @param today - Today's date, "YYYY-MM-DD".
 * @returns The label, or null if the subscription isn't in a free trial today.
 */
export function freeTrialLabel(subscription: Subscription, today: IsoDate): string | null {
  if (!isInFreeTrial(subscription, today)) {
    return null;
  }
  const days = daysBetween(today, subscription.firstCharge);
  let when = friendlyDate(subscription.firstCharge, today);
  if (days === 0) {
    when = 'today';
  } else if (days === 1) {
    when = 'tomorrow';
  }
  return `Free trial · ends ${when}`;
}