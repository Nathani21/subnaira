import { prepareBubbleChart } from './bubble-chart';
import type { Currency } from './currency';
import type { IsoDate } from './dates';
import { biggestRow, percentText } from './insights';
import type { SavedData } from './subscriptions';

/** One bubble in the shared picture. */
export interface ShareBubble {
  id: string;
  /** Decides the colour. */
  currency: Currency;
  /** Centre and radius, measured from the top-left of the bubble area. */
  x: number;
  y: number;
  r: number;
  /** The name, its monogram, or null in a tiny bubble. */
  title: string | null;
  titleSize: number;
  /** This subscription's part of the monthly total, like "47%"; null when the bubble is too small for it. */
  share: string | null;
}

/**
 * Everything drawn in the shared picture. It has no money amounts anywhere, on purpose: people can
 * show where their money goes without showing how much they spend.
 */
export interface ShareImage {
  /** The biggest subscription, like "47% is ChatGPT Plus". */
  headline: string;
  bubbles: ShareBubble[];
}

/**
 * Prepares the picture people can share from the Bubbles screen.
 *
 * @param data - The saved data.
 * @param today - Today's date, "YYYY-MM-DD".
 * @param width - Width of the bubble area.
 * @param height - Height of the bubble area.
 * @returns The picture, or null when it can't be drawn honestly: nothing costs anything, or a dollar
 * subscription has no exchange rate yet, which would make every percentage wrong.
 * @throws RangeError for invalid data or an area too small to draw in (see `prepareBubbleChart`).
 */
export function prepareShareImage(data: SavedData, today: IsoDate, width: number, height: number): ShareImage | null {
  // Something that costs nothing has no part of the total to show.
  const subscriptions = data.subscriptions.filter(({ amount }) => amount !== 0);
  const chart = prepareBubbleChart({ ...data, subscriptions }, today, width, height);
  const total = chart.bubbles.reduce((sum, { row }) => sum + row.monthlyKobo, 0);
  if (chart.excludedCount > 0 || total === 0) {
    return null;
  }
  const biggest = biggestRow(chart.bubbles.map(({ row }) => row));
  const share = percentText(biggest.monthlyKobo, total);
  return {
    // The capital is for "More than 99% is …"; a digit stays as it is.
    headline: `${share[0].toUpperCase()}${share.slice(1)} is ${biggest.subscription.name.trim()}`,
    bubbles: chart.bubbles.map(({ row, bubble, label }) => ({
      id: row.subscription.id,
      currency: row.subscription.currency,
      x: bubble.x,
      y: bubble.y,
      r: bubble.r,
      title: label.title,
      titleSize: label.titleSize,
      // Shown wherever the app's own chart has room for an amount.
      share: label.amount === null ? null : percentText(row.monthlyKobo, total),
    })),
  };
}
