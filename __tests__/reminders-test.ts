import { MAX_DAYS_BEFORE, MAX_REMINDERS, planReminders, REMINDERS_PER_SUBSCRIPTION } from '../src/lib/reminders';
import { emptySavedData, type SavedData, type Subscription } from '../src/lib/subscriptions';

const sub = (overrides: Partial<Subscription>): Subscription => ({
  id: 'sub-1',
  name: 'DStv Compact',
  amount: 1_900_000,
  currency: 'NGN',
  cycle: 'monthly',
  firstCharge: '2026-01-15',
  ...overrides,
});

const withSubs = (subscriptions: Subscription[], rateKoboPerDollar: number | null = null): SavedData => ({
  ...emptySavedData(),
  rateKoboPerDollar,
  subscriptions,
});

describe('planReminders', () => {
  it('plans nothing when there are no subscriptions', () => {
    expect(planReminders(emptySavedData(), '2026-11-29', 1)).toEqual([]);
  });

  it('reminds the day before the next charge', () => {
    expect(planReminders(withSubs([sub({})]), '2026-11-29', 1)[0]).toEqual({
      subscriptionId: 'sub-1',
      date: '2026-12-14',
      chargeDate: '2026-12-15',
      title: 'DStv Compact renews tomorrow',
      body: '₦19,000',
    });
  });

  it(`plans the next ${REMINDERS_PER_SUBSCRIPTION} charges of each subscription`, () => {
    const plan = planReminders(withSubs([sub({})]), '2026-11-29', 1);
    expect(plan.map((r) => r.chargeDate)).toEqual(['2026-12-15', '2027-01-15', '2027-02-15', '2027-03-15', '2027-04-15']);
    expect(plan.map((r) => r.date)).toEqual(['2026-12-14', '2027-01-14', '2027-02-14', '2027-03-14', '2027-04-14']);
  });

  it('keeps reminding a weekly subscription for weeks ahead', () => {
    const weekly = sub({ cycle: 'weekly', firstCharge: '2026-12-01' });
    expect(planReminders(withSubs([weekly]), '2026-11-29', 1).map((r) => r.date)).toEqual([
      '2026-11-30',
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ]);
  });

  it('keeps month-end charges on the right days', () => {
    const plan = planReminders(withSubs([sub({ firstCharge: '2026-01-31' })]), '2026-12-01', 0);
    expect(plan.map((r) => r.chargeDate)).toEqual(['2026-12-31', '2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  });

  it('skips past the charge that is too close, then continues', () => {
    const plan = planReminders(withSubs([sub({})]), '2026-12-15', 1);
    expect(plan.map((r) => r.chargeDate)).toEqual(['2027-01-15', '2027-02-15', '2027-03-15', '2027-04-15', '2027-05-15']);
  });

  it.each([
    [0, 'renews today', '2026-12-15'],
    [1, 'renews tomorrow', '2026-12-14'],
    [3, 'renews in 3 days', '2026-12-12'],
    [7, 'renews in 7 days', '2026-12-08'],
  ])('with %i days of warning says "%s" on %s', (daysBefore, phrase, date) => {
    const [reminder] = planReminders(withSubs([sub({})]), '2026-11-29', daysBefore);
    expect(reminder.title).toBe(`DStv Compact ${phrase}`);
    expect(reminder.date).toBe(date);
  });

  it('keeps a reminder that falls today', () => {
    const [reminder] = planReminders(withSubs([sub({})]), '2026-12-14', 1);
    expect(reminder.date).toBe('2026-12-14');
    expect(reminder.chargeDate).toBe('2026-12-15');
  });

  it('moves to the following charge when this one is too close', () => {
    const [reminder] = planReminders(withSubs([sub({})]), '2026-12-15', 1);
    expect(reminder.chargeDate).toBe('2027-01-15');
    expect(reminder.date).toBe('2027-01-14');
  });

  it('handles a weekly charge with a full week of warning', () => {
    const weekly = sub({ cycle: 'weekly', firstCharge: '2026-11-30' });
    const [reminder] = planReminders(withSubs([weekly]), '2026-11-29', 7);
    expect(reminder.chargeDate).toBe('2026-12-07');
    expect(reminder.date).toBe('2026-11-30');
  });

  it('crosses month and year ends', () => {
    const [reminder] = planReminders(withSubs([sub({ firstCharge: '2026-01-01' })]), '2026-12-02', 3);
    expect(reminder.chargeDate).toBe('2027-01-01');
    expect(reminder.date).toBe('2026-12-29');
  });

  it('handles a leap day', () => {
    const [reminder] = planReminders(withSubs([sub({ firstCharge: '2028-03-01', cycle: 'yearly' })]), '2028-02-01', 1);
    expect(reminder.date).toBe('2028-02-29');
  });

  it('shows the Naira amount for a dollar subscription when a rate is set', () => {
    const netflix = sub({ name: 'Netflix', amount: 1549, currency: 'USD' });
    expect(planReminders(withSubs([netflix], 150_000), '2026-11-29', 1)[0].body).toBe('$15.49 (about ₦23,235)');
  });

  it('shows only the dollar amount when no rate is set', () => {
    const netflix = sub({ name: 'Netflix', amount: 1549, currency: 'USD' });
    expect(planReminders(withSubs([netflix]), '2026-11-29', 1)[0].body).toBe('$15.49');
  });

  it('sorts soonest first, then by name', () => {
    const data = withSubs([
      sub({ id: 'c', name: 'Spotify', firstCharge: '2026-01-20' }),
      sub({ id: 'b', name: 'Netflix', firstCharge: '2026-01-15' }),
      sub({ id: 'a', name: 'Apple', firstCharge: '2026-01-15' }),
    ]);
    expect(planReminders(data, '2026-11-29', 1).slice(0, 3).map((r) => r.subscriptionId)).toEqual(['a', 'b', 'c']);
  });

  it('puts "Netflix" before "Netflix Premium" on the same day', () => {
    const data = withSubs([
      sub({ id: 'premium', name: 'Netflix Premium' }),
      sub({ id: 'basic', name: 'Netflix' }),
    ]);
    expect(planReminders(data, '2026-11-29', 1).slice(0, 2).map((r) => r.subscriptionId)).toEqual(['basic', 'premium']);
  });

  it('orders same-day reminders with the same name by id', () => {
    const data = withSubs([sub({ id: 'b' }), sub({ id: 'a' })]);
    expect(planReminders(data, '2026-11-29', 1).slice(0, 2).map((r) => r.subscriptionId)).toEqual(['a', 'b']);
  });

  it('keeps "Netflix" over "Netflix Premium" when the cap cuts between them', () => {
    const fillers = Array.from({ length: MAX_REMINDERS - 1 }, (_, i) =>
      sub({ id: `f${i}`, name: `Early ${String(i).padStart(3, '0')}`, firstCharge: '2026-01-10' }),
    );
    const data = withSubs([...fillers, sub({ id: 'premium', name: 'Netflix Premium' }), sub({ id: 'basic', name: 'Netflix' })]);
    const ids = planReminders(data, '2026-11-29', 1).map((r) => r.subscriptionId);
    expect(ids.includes('basic')).toBe(true);
    expect(ids.includes('premium')).toBe(false);
  });

  it(`keeps only the soonest ${MAX_REMINDERS}`, () => {
    const many = Array.from({ length: MAX_REMINDERS + 5 }, (_, i) =>
      sub({ id: `s${i}`, name: `Sub ${String(i).padStart(3, '0')}`, firstCharge: `2026-01-${String((i % 28) + 1).padStart(2, '0')}` }),
    );
    const plan = planReminders(withSubs(many), '2026-11-29', 0);
    expect(plan).toHaveLength(MAX_REMINDERS);
    expect(plan.every((r, i) => i === 0 || plan[i - 1].date <= r.date)).toBe(true);
  });

  it('does not change the saved data', () => {
    const data = withSubs([sub({})]);
    const before = JSON.stringify(data);
    planReminders(data, '2026-11-29', 1);
    expect(JSON.stringify(data)).toBe(before);
  });

  it.each([
    ['negative', -1],
    ['fractional', 1.5],
    ['too many', MAX_DAYS_BEFORE + 1],
    ['NaN', Number.NaN],
  ])('rejects a %s number of days', (_name, daysBefore) => {
    expect(() => planReminders(emptySavedData(), '2026-11-29', daysBefore)).toThrow(RangeError);
  });

  it.each([['2026-02-30'], ['29/11/2026'], ['']])('rejects today as %p', (today) => {
    expect(() => planReminders(emptySavedData(), today, 1)).toThrow(RangeError);
  });
});


describe('free-trial reminders', () => {
  const trial = sub({ name: 'Netflix', amount: 1549, currency: 'USD', firstCharge: '2026-12-15', freeTrial: true });

  it('warns that the trial is ending, with the price in Naira when a rate is set', () => {
    expect(planReminders(withSubs([trial], 150_000), '2026-11-29', 1)[0]).toEqual({
      subscriptionId: 'sub-1',
      date: '2026-12-14',
      chargeDate: '2026-12-15',
      title: 'Your Netflix free trial ends tomorrow',
      body: "Cancel now if you don't want to pay $15.49 (about ₦23,235).",
    });
  });

  it('shows only the dollar price when no rate is set', () => {
    expect(planReminders(withSubs([trial]), '2026-11-29', 1)[0].body).toBe("Cancel now if you don't want to pay $15.49.");
  });

  it('shows a Naira trial in Naira', () => {
    const showmax = sub({ name: 'Showmax', amount: 290_000, firstCharge: '2026-12-15', freeTrial: true });
    expect(planReminders(withSubs([showmax]), '2026-11-29', 1)[0].body).toBe("Cancel now if you don't want to pay ₦2,900.");
  });

  it.each([
    [0, 'ends today', '2026-12-15'],
    [1, 'ends tomorrow', '2026-12-14'],
    [3, 'ends in 3 days', '2026-12-12'],
    [7, 'ends in 7 days', '2026-12-08'],
  ])('with %i days of warning says "%s" on %s', (daysBefore, phrase, date) => {
    const [reminder] = planReminders(withSubs([trial]), '2026-11-29', daysBefore);
    expect(reminder.title).toBe(`Your Netflix free trial ${phrase}`);
    expect(reminder.date).toBe(date);
  });

  it('uses the normal wording for the charges after the trial', () => {
    const plan = planReminders(withSubs([trial], 150_000), '2026-11-29', 1);
    expect(plan.map((r) => r.title)).toEqual([
      'Your Netflix free trial ends tomorrow',
      'Netflix renews tomorrow',
      'Netflix renews tomorrow',
      'Netflix renews tomorrow',
      'Netflix renews tomorrow',
    ]);
    expect(plan[1].body).toBe('$15.49 (about ₦23,235)');
  });

  it('uses the normal wording once the trial has ended', () => {
    const [reminder] = planReminders(withSubs([trial]), '2026-12-20', 1);
    expect(reminder.chargeDate).toBe('2027-01-15');
    expect(reminder.title).toBe('Netflix renews tomorrow');
  });

  it('moves on to the first paid charge when the trial reminder day has passed', () => {
    const [reminder] = planReminders(withSubs([trial]), '2026-12-15', 1);
    expect(reminder.chargeDate).toBe('2027-01-15');
    expect(reminder.title).toBe('Netflix renews tomorrow');
  });

  it('keeps the normal wording for a paid subscription on the same day', () => {
    const { freeTrial: _unused, ...paid } = trial;
    expect(planReminders(withSubs([paid]), '2026-11-29', 1)[0].title).toBe('Netflix renews tomorrow');
  });

  it('sorts a trial among same-day reminders by name, not by its title', () => {
    const data = withSubs([
      sub({ id: 'paid', name: 'Netflix' }),
      { ...trial, id: 'trial', name: 'Apple Music' },
    ]);
    // By title, "Netflix renews…" would come before "Your Apple Music…".
    expect(planReminders(data, '2026-11-29', 1).slice(0, 2).map((r) => r.subscriptionId)).toEqual(['trial', 'paid']);
  });
});