import { calendarEntries, monthGrid, monthOf, monthTitle, shiftMonth, WEEKDAY_LETTERS } from '../src/lib/calendar';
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

const withSubs = (subscriptions: Subscription[]): SavedData => ({ ...emptySavedData(), subscriptions });

/** The days with something due, and what, as "name:kind". */
const summary = (entries: ReturnType<typeof calendarEntries>) =>
  Object.fromEntries(
    Object.keys(entries)
      .sort()
      .map((day) => [day, entries[day].map((e) => `${e.subscription.name}:${e.kind}`)]),
  );

describe('monthOf, shiftMonth and monthTitle', () => {
  it('finds the month of a date', () => {
    expect(monthOf('2026-12-03')).toEqual({ year: 2026, month: 12 });
  });

  it.each([
    [{ year: 2026, month: 12 }, 1, { year: 2027, month: 1 }],
    [{ year: 2027, month: 1 }, -1, { year: 2026, month: 12 }],
    [{ year: 2026, month: 3 }, 0, { year: 2026, month: 3 }],
    [{ year: 2026, month: 12 }, 14, { year: 2028, month: 2 }],
    [{ year: 2026, month: 2 }, -14, { year: 2024, month: 12 }],
  ])('moves %p by %p to %p', (from, months, expected) => {
    expect(shiftMonth(from, months)).toEqual(expected);
  });

  it.each([
    [{ year: 2026, month: 12 }, 'December 2026'],
    [{ year: 2027, month: 1 }, 'January 2027'],
  ])('titles %p as %p', (month, expected) => {
    expect(monthTitle(month)).toBe(expected);
  });

  it.each([
    ['month 0', { year: 2026, month: 0 }],
    ['month 13', { year: 2026, month: 13 }],
    ['a fractional month', { year: 2026, month: 1.5 }],
    ['a year before 1900', { year: 1899, month: 12 }],
  ])('rejects %s', (_name, month) => {
    expect(() => monthTitle(month)).toThrow(RangeError);
  });

  it('rejects moving before 1900 or by a fraction', () => {
    expect(() => shiftMonth({ year: 1900, month: 1 }, -1)).toThrow(RangeError);
    expect(() => shiftMonth({ year: 2026, month: 1 }, 0.5)).toThrow(RangeError);
  });

  it('rejects a date that is not real', () => {
    expect(() => monthOf('2026-02-30')).toThrow(RangeError);
  });
});

describe('monthGrid', () => {
  it('starts weeks on Monday', () => {
    expect(WEEKDAY_LETTERS).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });

  it('lays out December 2026, which starts on a Tuesday', () => {
    const grid = monthGrid({ year: 2026, month: 12 });
    expect(grid).toHaveLength(5);
    expect(grid[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(grid[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
  });

  it('fits February 2027 in exactly 4 weeks (starts on a Monday, 28 days)', () => {
    const grid = monthGrid({ year: 2027, month: 2 });
    expect(grid).toHaveLength(4);
    expect(grid[0][0]).toBe('2027-02-01');
    expect(grid[3][6]).toBe('2027-02-28');
  });

  it('uses 6 weeks when the month needs them (August 2026 starts on a Saturday)', () => {
    const grid = monthGrid({ year: 2026, month: 8 });
    expect(grid).toHaveLength(6);
    expect(grid[0]).toEqual([null, null, null, null, null, '2026-08-01', '2026-08-02']);
    expect(grid[5]).toEqual(['2026-08-31', null, null, null, null, null, null]);
  });

  it('includes 29 February in a leap year', () => {
    const days = monthGrid({ year: 2028, month: 2 }).flat().filter((d) => d !== null);
    expect(days).toHaveLength(29);
    expect(days[28]).toBe('2028-02-29');
  });

  it('has 7 cells in every week', () => {
    for (let month = 1; month <= 12; month++) {
      expect(monthGrid({ year: 2026, month }).every((week) => week.length === 7)).toBe(true);
    }
  });
});

describe('calendarEntries', () => {
  it('is empty with no subscriptions', () => {
    expect(calendarEntries(emptySavedData(), { year: 2026, month: 12 })).toEqual({});
  });

  it('puts a monthly charge on its day', () => {
    expect(summary(calendarEntries(withSubs([sub({})]), { year: 2026, month: 12 }))).toEqual({
      '2026-12-15': ['DStv Compact:charge'],
    });
  });

  it('puts every weekly charge in the month', () => {
    const gym = sub({ name: 'Gym', cycle: 'weekly', firstCharge: '2026-11-30' });
    expect(Object.keys(calendarEntries(withSubs([gym]), { year: 2026, month: 12 })).sort()).toEqual([
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ]);
  });

  it('keeps a 31st charge on the last day of a short month', () => {
    const icloud = sub({ name: 'iCloud', firstCharge: '2026-01-31' });
    expect(Object.keys(calendarEntries(withSubs([icloud]), { year: 2027, month: 2 }))).toEqual(['2027-02-28']);
  });

  it('shows yearly and quarterly charges only in their months', () => {
    const yearly = sub({ name: 'Domain', cycle: 'yearly', firstCharge: '2025-12-10' });
    const quarterly = sub({ id: 'q', name: 'Insurance', cycle: 'quarterly', firstCharge: '2026-03-05' });
    const data = withSubs([yearly, quarterly]);
    expect(summary(calendarEntries(data, { year: 2026, month: 12 }))).toEqual({
      '2026-12-05': ['Insurance:charge'],
      '2026-12-10': ['Domain:charge'],
    });
    expect(calendarEntries(data, { year: 2027, month: 1 })).toEqual({});
  });

  it('shows nothing before the first charge', () => {
    const later = sub({ firstCharge: '2027-03-15' });
    expect(calendarEntries(withSubs([later]), { year: 2026, month: 12 })).toEqual({});
    expect(Object.keys(calendarEntries(withSubs([later]), { year: 2027, month: 3 }))).toEqual(['2027-03-15']);
  });

  it('shows past charges too', () => {
    expect(Object.keys(calendarEntries(withSubs([sub({})]), { year: 2026, month: 2 }))).toEqual(['2026-02-15']);
  });

  it('marks the end of a free trial, then normal charges after it', () => {
    const trial = sub({ name: 'Netflix', firstCharge: '2026-12-15', freeTrial: true });
    expect(summary(calendarEntries(withSubs([trial]), { year: 2026, month: 12 }))).toEqual({
      '2026-12-15': ['Netflix:trialEnd'],
    });
    expect(summary(calendarEntries(withSubs([trial]), { year: 2027, month: 1 }))).toEqual({
      '2027-01-15': ['Netflix:charge'],
    });
  });

  it('marks a weekly trial only on its first charge', () => {
    const trial = sub({ name: 'App', cycle: 'weekly', firstCharge: '2026-12-02', freeTrial: true });
    const entries = summary(calendarEntries(withSubs([trial]), { year: 2026, month: 12 }));
    expect(entries['2026-12-02']).toEqual(['App:trialEnd']);
    expect(entries['2026-12-09']).toEqual(['App:charge']);
  });

  it('lists same-day entries by name, then id', () => {
    const data = withSubs([
      sub({ id: 'c', name: 'Spotify' }),
      sub({ id: 'b', name: 'Apple' }),
      sub({ id: 'a', name: 'Apple' }),
    ]);
    const day = calendarEntries(data, { year: 2026, month: 12 })['2026-12-15'];
    expect(day.map((e) => e.subscription.id)).toEqual(['a', 'b', 'c']);
  });

  it('hands back the subscription itself', () => {
    const netflix = sub({ name: 'Netflix', amount: 1549, currency: 'USD' });
    expect(calendarEntries(withSubs([netflix]), { year: 2026, month: 12 })['2026-12-15'][0].subscription).toEqual(netflix);
  });

  it('rejects a month out of range', () => {
    expect(() => calendarEntries(emptySavedData(), { year: 2026, month: 13 })).toThrow(RangeError);
  });
});