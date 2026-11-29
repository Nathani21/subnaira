import {
  parseAmount,
  parseRate,
  removeSubscription,
  type SubscriptionDraft,
  upsertSubscription,
  validateDraft,
} from '../src/lib/forms';
import { emptySavedData, MAX_NAME_LENGTH, type Subscription } from '../src/lib/subscriptions';

describe('parseAmount', () => {
  it.each([
    ['1550', 155_000],
    ['1,550.50', 155_050],
    ['1550.5', 155_050],
    ['₦1,550.50', 155_050],
    ['$15.49', 1549],
    [' 15.49 ', 1549],
    ['0.99', 99],
    ['.5', 50],
    ['20.', 2000],
    ['0', 0],
  ])('reads %p as %i', (text, expected) => {
    expect(parseAmount(text)).toEqual({ ok: true, value: expected });
  });

  it.each([
    ['', 'Enter an amount, like 1,550.50'],
    ['   ', 'Enter an amount, like 1,550.50'],
    ['abc', 'Use numbers only, like 1,550.50'],
    ['.', 'Use numbers only, like 1,550.50'],
    ['-5', 'Use numbers only, like 1,550.50'],
    ['1.2.3', 'Use numbers only, like 1,550.50'],
    ['15.499', 'Use at most 2 digits after the decimal point'],
    ['99999999999999999', 'That amount is too large'],
  ])('rejects %p', (text, error) => {
    expect(parseAmount(text)).toEqual({ ok: false, error });
  });
});

describe('parseRate', () => {
  it('reads a rate as kobo per dollar', () => {
    expect(parseRate('1,550.50')).toEqual({ ok: true, value: 155_050 });
  });

  it('rejects a zero rate', () => {
    expect(parseRate('0')).toEqual({ ok: false, error: 'The rate must be more than 0' });
  });

  it('accepts the highest allowed rate, ₦1,000,000 per dollar', () => {
    expect(parseRate('1,000,000')).toEqual({ ok: true, value: 100_000_000 });
  });

  it('rejects a rate with extra zeros', () => {
    expect(parseRate('1,000,000.01')).toEqual({
      ok: false,
      error: 'That rate looks too high. Enter Naira for one dollar, like 1,550.50',
    });
  });

  it('passes on amount errors', () => {
    expect(parseRate('abc')).toEqual({ ok: false, error: 'Use numbers only, like 1,550.50' });
  });
});

const draft: SubscriptionDraft = {
  name: '  Netflix ',
  amountText: '15.49',
  currency: 'USD',
  cycle: 'monthly',
  firstCharge: '2026-01-31',
};

describe('validateDraft', () => {
  it('turns a valid form into a subscription, trimming the name', () => {
    expect(validateDraft(draft, 'sub-1')).toEqual({
      ok: true,
      subscription: {
        id: 'sub-1',
        name: 'Netflix',
        amount: 1549,
        currency: 'USD',
        cycle: 'monthly',
        firstCharge: '2026-01-31',
      },
    });
  });

  it('accepts a free subscription', () => {
    const result = validateDraft({ ...draft, amountText: '0' }, 'sub-1');
    expect(result.ok && result.subscription.amount).toBe(0);
  });

  it('reports every field that needs fixing at once', () => {
    expect(validateDraft({ ...draft, name: ' ', amountText: 'abc', firstCharge: '2026-02-30' }, 'sub-1')).toEqual({
      ok: false,
      errors: {
        name: 'Enter a name, like Netflix',
        amountText: 'Use numbers only, like 1,550.50',
        firstCharge: 'Enter a real date as YYYY-MM-DD, like 2026-01-31',
      },
    });
  });

  it('rejects a name that is too long', () => {
    const result = validateDraft({ ...draft, name: 'x'.repeat(MAX_NAME_LENGTH + 1) }, 'sub-1');
    expect(result).toEqual({ ok: false, errors: { name: `Use at most ${MAX_NAME_LENGTH} characters` } });
  });
});

const netflix: Subscription = {
  id: 'sub-1',
  name: 'Netflix',
  amount: 1549,
  currency: 'USD',
  cycle: 'monthly',
  firstCharge: '2026-01-31',
};

describe('upsertSubscription and removeSubscription', () => {
  it('adds a new subscription at the end', () => {
    const data = upsertSubscription(emptySavedData(), netflix);
    expect(data.subscriptions).toEqual([netflix]);
  });

  it('replaces a subscription with the same id', () => {
    const data = upsertSubscription(emptySavedData(), netflix);
    const edited = upsertSubscription(data, { ...netflix, amount: 1999 });
    expect(edited.subscriptions).toEqual([{ ...netflix, amount: 1999 }]);
  });

  it('removes by id and ignores unknown ids', () => {
    const data = upsertSubscription(emptySavedData(), netflix);
    expect(removeSubscription(data, 'sub-1').subscriptions).toEqual([]);
    expect(removeSubscription(data, 'nope').subscriptions).toEqual([netflix]);
  });

  it('never changes the data it was given', () => {
    const data = upsertSubscription(emptySavedData(), netflix);
    upsertSubscription(data, { ...netflix, amount: 1999 });
    removeSubscription(data, 'sub-1');
    expect(data.subscriptions).toEqual([netflix]);
  });
});