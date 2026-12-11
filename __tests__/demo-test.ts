import { demoData } from '../src/lib/demo';
import { parseSavedData, serializeSavedData } from '../src/lib/subscriptions';
import { summarize } from '../src/lib/summary';

describe('demoData', () => {
  it('passes the same checks as real saved data', () => {
    const data = demoData();
    expect(parseSavedData(serializeSavedData(data))).toEqual(data);
  });

  it('can be summarised with every dollar subscription converted', () => {
    const summary = summarize(demoData(), '2026-11-26');
    expect(summary.rows).toHaveLength(5);
    expect(summary.missingRate).toBe(false);
    expect(summary.totalMonthlyKobo).toBeGreaterThan(0);
  });

  it('never repeats a name or an id', () => {
    const { subscriptions } = demoData();
    expect(new Set(subscriptions.map((s) => s.name)).size).toBe(subscriptions.length);
    expect(new Set(subscriptions.map((s) => s.id)).size).toBe(subscriptions.length);
  });

  it('mixes Naira and dollar subscriptions, so the conversion shows', () => {
    const currencies = demoData().subscriptions.map((s) => s.currency);
    expect(currencies.filter((c) => c === 'NGN')).toHaveLength(4);
    expect(currencies.filter((c) => c === 'USD')).toHaveLength(1);
  });
});