import { amountToText, draftFromSubscription, findSubscription } from '../src/lib/drafts';
import { parseAmount, validateDraft } from '../src/lib/forms';
import { emptySavedData, type Subscription } from '../src/lib/subscriptions';

const netflix: Subscription = {
  id: 'sub-1',
  name: 'Netflix',
  amount: 1549,
  currency: 'USD',
  cycle: 'monthly',
  firstCharge: '2026-01-31',
};
const dstv: Subscription = {
  id: 'sub-2',
  name: 'DStv Compact',
  amount: 1_900_000,
  currency: 'NGN',
  cycle: 'monthly',
  firstCharge: '2026-02-15',
};

describe('amountToText', () => {
  it.each([
    [0, '0'],
    [5, '0.05'],
    [50, '0.50'],
    [99, '0.99'],
    [100, '1'],
    [1549, '15.49'],
    [155_050, '1550.50'],
    [500_000, '5000'],
    [Number.MAX_SAFE_INTEGER, '90071992547409.91'],
  ])('writes %i as %p', (amount, expected) => {
    expect(amountToText(amount)).toBe(expected);
  });

  it.each([
    ['negative', -1],
    ['fractional', 1.5],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['unsafe', Number.MAX_SAFE_INTEGER + 2],
  ])('rejects a %s amount', (_name, amount) => {
    expect(() => amountToText(amount)).toThrow(RangeError);
  });

  it('is read back exactly by parseAmount', () => {
    const samples = [0, 1, 9, 10, 99, 100, 101, 1549, 155_050, 999_999_999, Number.MAX_SAFE_INTEGER];
    for (let i = 0; i < 1000; i++) {
      samples.push(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER));
    }
    for (const amount of samples) {
      expect(parseAmount(amountToText(amount))).toEqual({ ok: true, value: amount });
    }
  });
});

describe('draftFromSubscription', () => {
  it('fills every field', () => {
    expect(draftFromSubscription(netflix)).toEqual({
      name: 'Netflix',
      amountText: '15.49',
      currency: 'USD',
      cycle: 'monthly',
      firstCharge: '2026-01-31',
    });
  });

  it.each([
    ['dollar', netflix],
    ['naira', dstv],
  ])('turns a %s subscription back into the same subscription', (_name, subscription) => {
    expect(validateDraft(draftFromSubscription(subscription), subscription.id)).toEqual({ ok: true, subscription });
  });
});

describe('findSubscription', () => {
  const data = { ...emptySavedData(), subscriptions: [netflix, dstv] };

  it('finds a subscription by id', () => {
    expect(findSubscription(data, 'sub-2')).toEqual(dstv);
  });

  it.each([
    ['an unknown id', 'sub-9'],
    ['an empty id', ''],
    ['a missing id', undefined],
    ['a list of ids', ['sub-1']],
    ['a number', 1],
  ])('finds nothing for %s', (_name, id) => {
    expect(findSubscription(data, id)).toBeNull();
  });

  it('finds nothing when nothing is saved', () => {
    expect(findSubscription(emptySavedData(), 'sub-1')).toBeNull();
  });
});