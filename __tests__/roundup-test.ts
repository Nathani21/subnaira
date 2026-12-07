import { reminderIdentifier } from '../src/lib/notification-kinds';
import { isRoundupIdentifier, monthRoundup, roundupIdentifier, ROUNDUPS_AHEAD, roundupSchedule } from '../src/lib/roundup';
import { emptySavedData, type SavedData, type Subscription } from '../src/lib/subscriptions';

const sub = (overrides: Partial<Subscription>): Subscription => ({
  id: 'sub-1',
  name: 'DStv Compact',
  amount: 1_900_000,
  currency: 'NGN',
  cycle: 'monthly',
  firstCharge: '2026-01-05',
  ...overrides,
});

const dstv = sub({});
const netflix = sub({ id: 'sub-2', name: 'Netflix', amount: 1549, currency: 'USD', firstCharge: '2026-01-15' });

const withSubs = (subscriptions: Subscription[], rateKoboPerDollar: number | null = 150_000): SavedData => ({
  ...emptySavedData(),
  rateKoboPerDollar,
  subscriptions,
});

const november = { year: 2026, month: 11 };
const december = { year: 2026, month: 12 };

describe('monthRoundup', () => {
  it('is null with no subscriptions', () => {
    expect(monthRoundup(emptySavedData(), november)).toBeNull();
  });

  it('is null for a month before anything was charged', () => {
    expect(monthRoundup(withSubs([sub({ firstCharge: '2027-03-05' })]), november)).toBeNull();
  });

  it('adds up the month in Naira, with dollar charges at the saved rate', () => {
    expect(monthRoundup(withSubs([dstv, netflix]), november)?.title).toBe('November: ₦42,235 on subscriptions 💸');
  });

  it('points out when most of it was in dollars', () => {
    expect(monthRoundup(withSubs([dstv, netflix]), november)?.body).toBe(
      '55% of it was in dollars. The exchange rate sends its regards 📉',
    );
  });

  it('picks a different true line in another month', () => {
    expect(monthRoundup(withSubs([dstv, netflix]), december)?.body).toBe(
      'Netflix alone was ₦23,235 of it. Hope it was worth it 🍿',
    );
  });

  it('shows dollar charges in dollars when no rate is set', () => {
    expect(monthRoundup(withSubs([dstv, netflix], null), november)?.title).toBe(
      'November: ₦19,000 + $15.49 on subscriptions 💸',
    );
  });

  it('shows only dollars when everything was in dollars and no rate is set', () => {
    expect(monthRoundup(withSubs([netflix], null), november)).toEqual({
      title: 'November: $15.49 on subscriptions 💸',
      body: 'Just one payment: Netflix, $15.49. Very disciplined 👏',
    });
  });

  it('praises a single Naira payment', () => {
    expect(monthRoundup(withSubs([dstv]), november)).toEqual({
      title: 'November: ₦19,000 on subscriptions 💸',
      body: 'Just one payment: DStv Compact, ₦19,000. Very disciplined 👏',
    });
  });

  it('always mentions a free trial that turned into a bill', () => {
    const spotify = sub({ id: 'sub-3', name: 'Spotify', amount: 1199, currency: 'USD', firstCharge: '2026-11-20', freeTrial: true });
    const data = withSubs([dstv, netflix, spotify]);
    expect(monthRoundup(data, november)?.body).toBe('Your Spotify free trial ended and the first bill came in 👀');
    expect(monthRoundup(data, december)?.body.includes('free trial')).toBe(false);
  });

  it('counts the trial-ending payment in the total', () => {
    const spotify = sub({ id: 'sub-3', name: 'Spotify', amount: 500_000, firstCharge: '2026-11-20', freeTrial: true });
    expect(monthRoundup(withSubs([dstv, spotify]), november)?.title).toBe('November: ₦24,000 on subscriptions 💸');
  });

  it('notices three payments within one week', () => {
    const data = withSubs([
      sub({ id: 'a', name: 'Gym', amount: 1_000_000, firstCharge: '2026-01-03' }),
      sub({ id: 'b', name: 'GOtv', amount: 1_000_000, firstCharge: '2026-01-05' }),
      sub({ id: 'c', name: 'Data', amount: 1_000_000, firstCharge: '2026-01-09' }),
    ]);
    expect(monthRoundup(data, november)?.body).toBe('3 payments landed within one week. Brace yourself 😅');
  });

  it('counts every weekly payment, and skips "alone" lines for a single subscription', () => {
    const gym = sub({ name: 'Gym', amount: 500_000, cycle: 'weekly', firstCharge: '2026-11-02' });
    expect(monthRoundup(withSubs([gym]), november)).toEqual({
      title: 'November: ₦25,000 on subscriptions 💸',
      body: '5 payments in total. Your wallet felt every one 😮‍💨',
    });
  });
  
  it('converts each dollar charge to the nearest kobo before adding them up', () => {
    // At ₦1,500.50/$, one cent is 1,500.5 kobo, which rounds to 1,501. Two charges make ₦30.02, not ₦30.01.
    const a = sub({ id: 'a', name: 'Tiny A', amount: 1, currency: 'USD', firstCharge: '2026-01-05' });
    const b = sub({ id: 'b', name: 'Tiny B', amount: 1, currency: 'USD', firstCharge: '2026-01-06' });
    expect(monthRoundup(withSubs([a, b], 150_050), november)?.title).toBe('November: ₦30.02 on subscriptions 💸');
  });

  it("compares each subscription's total for the month, not single payments", () => {
    const gym = sub({ id: 'gym', name: 'Gym', amount: 1_000_000, cycle: 'weekly', firstCharge: '2026-11-02' });
    const showmax = sub({ id: 'show', name: 'Showmax', amount: 500_000, firstCharge: '2026-01-20' });
    expect(monthRoundup(withSubs([gym, showmax]), november)).toEqual({
      title: 'November: ₦55,000 on subscriptions 💸',
      body: 'Gym alone was ₦50,000 of it. Hope it was worth it 🍿',
    });
  });

  it('is null for a month with only ₦0 charges', () => {
    expect(monthRoundup(withSubs([sub({ amount: 0 })]), november)).toBeNull();
  });

  it('ignores a free trial that ends at ₦0 (there is no bill)', () => {
    const freeApp = sub({ id: 'free', name: 'Free app', amount: 0, firstCharge: '2026-11-20', freeTrial: true });
    expect(monthRoundup(withSubs([dstv, freeApp]), november)).toEqual({
      title: 'November: ₦19,000 on subscriptions 💸',
      body: 'Just one payment: DStv Compact, ₦19,000. Very disciplined 👏',
    });
  });
});

describe('roundupIdentifier', () => {
  it('names a roundup by its month', () => {
    expect(roundupIdentifier({ year: 2027, month: 1 })).toBe('roundup:2027-01');
  });
});

describe('isRoundupIdentifier', () => {
  it('recognises a roundup by its name', () => {
    expect(isRoundupIdentifier(roundupIdentifier({ year: 2026, month: 12 }))).toBe(true);
  });

  it.each([
    ['a reminder', reminderIdentifier({ subscriptionId: 'sub-1', chargeDate: '2026-12-15' })],
    ['an unnamed notification', '0f8fad5b-d9cb-469f-a165-70867728950e'],
    ['an empty name', ''],
  ])('is false for %s', (_name, identifier) => {
    expect(isRoundupIdentifier(identifier)).toBe(false);
  });
});

describe('roundupSchedule', () => {
  const now = new Date(2026, 11, 5, 0, 30);

  it(`plans the last day of this month and the next ones, ${ROUNDUPS_AHEAD} in all, at the hour`, () => {
    const plan = roundupSchedule(withSubs([dstv]), '2026-12-05', now, 18);
    expect(plan.map((r) => r.identifier)).toEqual(['roundup:2026-12', 'roundup:2027-01', 'roundup:2027-02']);
    expect(plan.map((r) => [r.at.getFullYear(), r.at.getMonth() + 1, r.at.getDate(), r.at.getHours()])).toEqual([
      [2026, 12, 31, 18],
      [2027, 1, 31, 18],
      [2027, 2, 28, 18],
    ]);
    expect(plan[0].title).toBe('December: ₦19,000 on subscriptions 💸');
  });

  it('uses 29 February in a leap year', () => {
    const plan = roundupSchedule(withSubs([dstv]), '2028-02-10', new Date(2028, 1, 10, 9), 9, 1);
    expect(plan[0].at.getDate()).toBe(29);
  });

  it("skips this month's roundup once its moment has passed", () => {
    const late = new Date(2026, 11, 31, 19, 0);
    expect(roundupSchedule(withSubs([dstv]), '2026-12-31', late, 18)[0].identifier).toBe('roundup:2027-01');
  });

  it('keeps a roundup due later today', () => {
    const morning = new Date(2026, 11, 31, 8, 0);
    expect(roundupSchedule(withSubs([dstv]), '2026-12-31', morning, 18)[0].identifier).toBe('roundup:2026-12');
  });

  it('leaves out months with nothing paid', () => {
    const yearly = sub({ cycle: 'yearly', firstCharge: '2027-01-10' });
    expect(roundupSchedule(withSubs([yearly]), '2026-12-05', now, 18).map((r) => r.identifier)).toEqual([
      'roundup:2027-01',
    ]);
  });

  it('plans nothing with no subscriptions', () => {
    expect(roundupSchedule(emptySavedData(), '2026-12-05', now, 18)).toEqual([]);
  });

  it.each([
    ['an hour out of range', 24, 3],
    ['a fractional hour', 9.5, 3],
    ['no months', 9, 0],
  ])('rejects %s', (_name, hour, count) => {
    expect(() => roundupSchedule(emptySavedData(), '2026-12-05', now, hour, count)).toThrow(RangeError);
  });

  it('rejects an invalid moment', () => {
    expect(() => roundupSchedule(emptySavedData(), '2026-12-05', new Date(Number.NaN), 9)).toThrow(RangeError);
  });
});