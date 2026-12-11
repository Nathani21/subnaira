import type { SavedData } from './subscriptions';

/**
 * Sample subscriptions so anyone can try the app before adding their own: five of the most common
 * in Nigeria, at roughly their December 2026 prices (these change often, so treat them as examples).
 * Four are billed in Naira and one in dollars, to show the conversion; one is weekly.
 *
 * @returns Saved data with five example subscriptions and an example exchange rate.
 */
export function demoData(): SavedData {
  return {
    version: 2,
    rateKoboPerDollar: 150_000, // ₦1,500 per dollar, an example rate
    subscriptions: [
      { id: 'demo-data', name: 'Mobile data', amount: 350_000, currency: 'NGN', cycle: 'weekly', firstCharge: '2026-01-03' },
      { id: 'demo-netflix', name: 'Netflix', amount: 650_000, currency: 'NGN', cycle: 'monthly', firstCharge: '2026-01-05' },
      { id: 'demo-spotify', name: 'Spotify', amount: 160_000, currency: 'NGN', cycle: 'monthly', firstCharge: '2026-01-12' },
      { id: 'demo-dstv', name: 'DStv Select', amount: 1_100_000, currency: 'NGN', cycle: 'monthly', firstCharge: '2026-01-28' },
      { id: 'demo-chatgpt', name: 'ChatGPT Plus', amount: 2000, currency: 'USD', cycle: 'monthly', firstCharge: '2026-02-14' },
    ],
  };
}