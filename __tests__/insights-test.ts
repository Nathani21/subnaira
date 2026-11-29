import { spendingInsights } from '../src/lib/insights';
import { emptySavedData, type Subscription } from '../src/lib/subscriptions';
import { summarize } from '../src/lib/summary';

const sub = (overrides: Partial<Subscription>): Subscription => ({
  id: overrides.name ?? 'sub',
  name: 'DStv',
  amount: 1_900_000,
  currency: 'NGN',
  cycle: 'monthly',
  firstCharge: '2026-01-15',
  ...overrides,
});

const insightsFor = (subscriptions: Subscription[], rateKoboPerDollar: number | null = 150_000) =>
  spendingInsights(summarize({ ...emptySavedData(), rateKoboPerDollar, subscriptions }, '2026-11-29'));

describe('spendingInsights', () => {
  it('says nothing when there are no subscriptions', () => {
    expect(insightsFor([])).toEqual([]);
  });

  it('says nothing when only unpriced dollar subscriptions exist', () => {
    expect(insightsFor([sub({ name: 'Netflix', currency: 'USD', amount: 1549 })], null)).toEqual([]);
  });

  it('says nothing when everything costs nothing', () => {
    expect(insightsFor([sub({ amount: 0 })])).toEqual([]);
  });

  it('describes a mix of Naira and dollars', () => {
    const result = insightsFor([
      sub({ name: 'DStv', amount: 1_900_000 }),
      sub({ name: 'ChatGPT Plus', currency: 'USD', amount: 2000 }),
    ]);
    // ChatGPT: $20 × ₦1,500 = ₦30,000; total ₦49,000; 30,000 / 49,000 = 61.2% → 61%.
    expect(result).toEqual([
      'Dollar subscriptions are 61% of your monthly spending (₦30,000).',
      'Biggest: ChatGPT Plus, ₦30,000 a month (61%).',
      'That’s about ₦588,000 a year.',
    ]);
  });

  it('notes when everything is in Naira', () => {
    expect(insightsFor([sub({ name: 'DStv' }), sub({ name: 'Gym', amount: 15_000_000, cycle: 'yearly' })])[0]).toBe(
      'Everything is billed in Naira, so exchange-rate changes won’t move your total.',
    );
  });

  it('notes when everything is in dollars', () => {
    expect(insightsFor([sub({ name: 'Netflix', currency: 'USD', amount: 1549 })])[0]).toBe(
      'Everything is billed in dollars, so your total moves with the exchange rate.',
    );
  });

  it('skips "Biggest" when there is only one subscription', () => {
    expect(insightsFor([sub({})])).toEqual([
      'Everything is billed in Naira, so exchange-rate changes won’t move your total.',
      'That’s about ₦228,000 a year.',
    ]);
  });

  it('uses the monthly cost, not the charge, to find the biggest', () => {
    // Gym ₦150,000 a year = ₦12,500 a month, smaller than DStv's ₦19,000.
    const result = insightsFor([sub({ name: 'Gym', amount: 15_000_000, cycle: 'yearly' }), sub({ name: 'DStv' })]);
    expect(result[1]).toBe('Biggest: DStv, ₦19,000 a month (60%).');
  });

  it('breaks a tie for biggest by name', () => {
    const result = insightsFor([sub({ name: 'Showmax' }), sub({ name: 'DStv' })]);
    expect(result[1]).toBe('Biggest: DStv, ₦19,000 a month (50%).');
  });

  it('never rounds a small dollar share down to 0%', () => {
    const result = insightsFor([
      sub({ name: 'Rent', amount: 100_000_000_00 }),
      sub({ name: 'Tiny', currency: 'USD', amount: 1 }),
    ]);
    expect(result[0]).toBe('Dollar subscriptions are less than 1% of your monthly spending (₦15).');
  });

  it('never rounds a nearly-all dollar share up to 100%', () => {
    const result = insightsFor([
      sub({ name: 'Tiny', amount: 100 }),
      sub({ name: 'Big', currency: 'USD', amount: 100_000_00 }),
    ]);
    expect(result[0]).toBe('Dollar subscriptions are more than 99% of your monthly spending (₦150,000,000).');
  });

  it('skips the currency split when dollar subscriptions have no rate yet', () => {
    const result = insightsFor([sub({ name: 'DStv' }), sub({ name: 'Netflix', currency: 'USD', amount: 1549 })], null);
    expect(result).toEqual(['That’s about ₦228,000 a year.']);
  });

  it('rejects a yearly total too large to calculate exactly', () => {
    // One row, so no percentage is worked out first: this reaches the yearly-total check.
    const huge = sub({ name: 'Huge', amount: Math.floor(Number.MAX_SAFE_INTEGER / 12) + 1 });
    expect(() => insightsFor([huge])).toThrow('The yearly total is too large to calculate exactly');
  });
});