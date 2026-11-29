import { validateDraft } from '../src/lib/forms';
import { emptyDraft, newIdFor, newSubscriptionId } from '../src/lib/new-subscription';
import { emptySavedData, type Subscription } from '../src/lib/subscriptions';

describe('emptyDraft', () => {
  it('starts in Naira, monthly, first charge today', () => {
    expect(emptyDraft('2026-11-29')).toEqual({
      name: '',
      amountText: '',
      currency: 'NGN',
      cycle: 'monthly',
      firstCharge: '2026-11-29',
    });
  });

  it('needs a name and an amount before it is valid', () => {
    const result = validateDraft(emptyDraft('2026-11-29'), 'sub-1');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(['amountText', 'name']);
    }
  });
});

describe('newSubscriptionId', () => {
  const NOW = 1_764_400_000_000;

  it('builds the id from the time and a random part', () => {
    expect(newSubscriptionId([], NOW, () => 0)).toBe(`sub-${NOW.toString(36)}-000000`);
  });

  it('pads the random part to six characters', () => {
    expect(newSubscriptionId([], 0, () => 0.5)).toBe('sub-0-' + Math.floor(0.5 * 36 ** 6).toString(36).padStart(6, '0'));
    expect(newSubscriptionId([], 0, () => 0.0000001)).toHaveLength('sub-0-'.length + 6);
  });

  it('handles the largest random value', () => {
    expect(newSubscriptionId([], 0, () => 0.9999999999)).toBe('sub-0-zzzzzz');
  });

  it('tries again when the id is already taken', () => {
    const values = [0, 0, 0.5];
    const taken = [newSubscriptionId([], NOW, () => 0)];
    const id = newSubscriptionId(taken, NOW, () => values.shift() ?? 0);
    expect(id === taken[0]).toBe(false);
    expect(values).toHaveLength(0);
  });

  it('gives up when every try is taken', () => {
    const taken = [newSubscriptionId([], NOW, () => 0)];
    expect(() => newSubscriptionId(taken, NOW, () => 0)).toThrow(RangeError);
  });

  it.each([
    ['negative', -1],
    ['fractional', 1.5],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['unsafe', Number.MAX_SAFE_INTEGER + 2],
  ])('rejects a %s time', (_name, now) => {
    expect(() => newSubscriptionId([], now, () => 0)).toThrow(RangeError);
  });

  it.each([
    ['1', 1],
    ['negative', -0.1],
    ['NaN', Number.NaN],
    ['above 1', 2],
  ])('rejects a random value of %s', (_name, value) => {
    expect(() => newSubscriptionId([], NOW, () => value)).toThrow(RangeError);
  });

  it('makes different ids with real randomness', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      ids.add(newSubscriptionId([...ids], NOW, Math.random));
    }
    expect(ids.size).toBe(1000);
  });
});

describe('newIdFor', () => {
  const NOW = 1_764_400_000_000;
  const existing = (id: string): Subscription => ({
    id,
    name: 'Netflix',
    amount: 1549,
    currency: 'USD',
    cycle: 'monthly',
    firstCharge: '2026-01-31',
  });

  it('makes an id when nothing is saved yet', () => {
    expect(newIdFor(emptySavedData(), NOW, () => 0)).toBe(`sub-${NOW.toString(36)}-000000`);
  });

  it('skips an id that is already saved', () => {
    const takenId = `sub-${NOW.toString(36)}-000000`;
    const data = { ...emptySavedData(), subscriptions: [existing(takenId)] };
    const values = [0, 0.5];
    const id = newIdFor(data, NOW, () => values.shift() ?? 0);
    expect(id === takenId).toBe(false);
    expect(values).toHaveLength(0);
  });

  it('does not change the saved data', () => {
    const data = { ...emptySavedData(), subscriptions: [existing('a')] };
    const before = JSON.stringify(data);
    newIdFor(data, NOW, () => 0);
    expect(JSON.stringify(data)).toBe(before);
  });
});