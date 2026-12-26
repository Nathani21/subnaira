import { displayNaira } from './display';
import type { SubscriptionRow, Summary } from './summary';

/**
 * A share as a whole percentage for people to read. Never says "0%" for something that isn't zero,
 * or "100%" for something that isn't everything.
 *
 * @param part - Kobo, 0 or more, at most `whole`.
 * @param whole - Kobo, more than 0.
 * @returns For example "34%", "less than 1%" or "more than 99%".
 */
export function percentText(part: number, whole: number): string {
  // BigInt has no size limit, so every amount the app accepts is exact. Halves round up:
  // 100 × part / whole + ½, with everything doubled to stay in whole numbers.
  const [bigPart, bigWhole] = [BigInt(part), BigInt(whole)];
  const percent = Number((BigInt(200) * bigPart + bigWhole) / (BigInt(2) * bigWhole));
  if (percent === 0 && part > 0) {
    return 'less than 1%';
  }
  if (percent === 100 && part < whole) {
    return 'more than 99%';
  }
  return `${percent}%`;
}

/**
 * The row with the biggest monthly cost; a tie goes to the name that comes first.
 *
 * @param rows - At least one row. An unknown cost counts as zero.
 * @returns The biggest row.
 * @throws RangeError if there are no rows.
 */
export function biggestRow<Row extends SubscriptionRow>(rows: readonly Row[]): Row {
  if (rows.length === 0) {
    throw new RangeError('There must be at least one row');
  }
  return rows.reduce((biggest, row) => {
    const cost = row.monthlyKobo ?? 0;
    const best = biggest.monthlyKobo ?? 0;
    const winsTie = cost === best && row.subscription.name.localeCompare(biggest.subscription.name) < 0;
    return cost > best || winsTie ? row : biggest;
  });
}

/**
 * Short facts about the monthly spending, for the Bubbles screen: how much is in dollars, the
 * biggest subscription, and the yearly total. Only subscriptions with a known monthly cost count
 * (dollar ones need an exchange rate).
 *
 * @param summary - From `summarize`.
 * @returns Up to three sentences; none when nothing has a known cost.
 * @throws RangeError if the yearly total is too large to calculate exactly.
 */
export function spendingInsights(summary: Summary): string[] {
  const priced = summary.rows.filter((row) => row.monthlyKobo !== null && row.monthlyKobo > 0);
  const total = summary.totalMonthlyKobo;
  if (priced.length === 0 || total === 0) {
    return [];
  }
  const insights: string[] = [];

  let dollars = 0;
  for (const row of priced) {
    if (row.subscription.currency === 'USD') {
      dollars += row.monthlyKobo ?? 0;
    }
  }
  // With dollar subscriptions that can't be priced yet (no rate), the split isn't known: say nothing.
  const splitKnown = !(dollars === 0 && summary.excludedCount > 0);
  if (splitKnown && dollars === 0) {
    insights.push('Everything is billed in Naira, so exchange-rate changes won’t move your total.');
  } else if (splitKnown && dollars === total) {
    insights.push('Everything is billed in dollars, so your total moves with the exchange rate.');
  } else if (splitKnown) {
    insights.push(
      `Dollar subscriptions are ${percentText(dollars, total)} of your monthly spending (${displayNaira(dollars)}).`,
    );
  }

  if (priced.length > 1) {
    const biggest = biggestRow(priced);
    const cost = biggest.monthlyKobo ?? 0;
    insights.push(
      `Biggest: ${biggest.subscription.name}, ${displayNaira(cost)} a month (${percentText(cost, total)}).`,
    );
  }

  const yearly = total * 12;
  if (!Number.isSafeInteger(yearly)) {
    throw new RangeError('The yearly total is too large to calculate exactly');
  }
  insights.push(`That’s about ${displayNaira(yearly)} a year.`);
  return insights;
}