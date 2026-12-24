import { isReminderData } from '../src/lib/notification-kinds';
import { isRoundupIdentifier } from '../src/lib/roundup';
import { emptySavedData, type SavedData, type Subscription } from '../src/lib/subscriptions';
import { catchUpIdentifiers, isCatchUpIdentifier, trialCatchUps } from '../src/lib/trial-catch-up';

const trial = (overrides: Partial<Subscription> = {}): Subscription => ({
  id: 'sub-1',
  name: 'Netflix',
  amount: 650_000,
  currency: 'NGN',
  cycle: 'monthly',
  firstCharge: '2026-12-23',
  freeTrial: true,
  ...overrides,
});

const paid = (overrides: Partial<Subscription> = {}): Subscription => {
  const { freeTrial: _unused, ...rest } = trial(overrides);
  return rest;
};

const withSubs = (subscriptions: Subscription[], rateKoboPerDollar: number | null = null): SavedData => ({
  ...emptySavedData(),
  rateKoboPerDollar,
  subscriptions,
});

/** The names of these trials, as already dealt with. */
const handled = (...subscriptions: Subscription[]) => new Set(catchUpIdentifiers(withSubs(subscriptions)));
const none = handled();
const timing = { daysBefore: 1, hour: 9 };
/** 22 December 2026 at the given time: the day before the trial ends. */
const dec22 = (hour: number, minute = 0) => new Date(2026, 11, 22, hour, minute);

describe('trialCatchUps', () => {
  it('warns an hour later about a trial added after its reminder time', () => {
    expect(trialCatchUps(none, withSubs([trial()]), dec22(14), timing)).toEqual([
      {
        identifier: 'trial-catch-up:sub-1:2026-12-23',
        title: 'Your Netflix free trial ends tomorrow',
        body: "Cancel now if you don't want to pay ₦6,500.",
        at: dec22(15),
      },
    ]);
  });

  it('leaves a trial alone when its normal reminder is still to come', () => {
    expect(trialCatchUps(none, withSubs([trial()]), dec22(8, 59), timing)).toEqual([]);
  });

  it('catches up from the exact reminder time on', () => {
    expect(trialCatchUps(none, withSubs([trial()]), dec22(9), timing)).toHaveLength(1);
  });

  it('catches up when the reminder day was days ago', () => {
    const [catchUp] = trialCatchUps(none, withSubs([trial({ firstCharge: '2026-12-25' })]), dec22(14), {
      daysBefore: 7,
      hour: 9,
    });
    expect(catchUp.title).toBe('Your Netflix free trial ends in 3 days');
  });

  it('says "today" for a trial that ends today', () => {
    const [catchUp] = trialCatchUps(none, withSubs([trial({ firstCharge: '2026-12-22' })]), dec22(14), timing);
    expect(catchUp.title).toBe('Your Netflix free trial ends today');
  });

  it('counts the days from when it is shown, not when it was saved', () => {
    const [catchUp] = trialCatchUps(none, withSubs([trial()]), dec22(23, 30), timing);
    expect(catchUp.title).toBe('Your Netflix free trial ends today');
    expect(catchUp.at).toEqual(new Date(2026, 11, 23, 0, 30));
  });

  it('sends nothing when the trial will be over an hour from now', () => {
    expect(trialCatchUps(none, withSubs([trial({ firstCharge: '2026-12-22' })]), dec22(23, 30), timing)).toEqual([]);
  });

  it('sends nothing for a trial that has already ended', () => {
    expect(trialCatchUps(none, withSubs([trial({ firstCharge: '2026-12-10' })]), dec22(14), timing)).toEqual([]);
  });

  it('sends nothing for a paid subscription', () => {
    expect(trialCatchUps(none, withSubs([paid()]), dec22(14), timing)).toEqual([]);
  });

  it('does not repeat itself for a trial that was already there', () => {
    expect(trialCatchUps(handled(trial()), withSubs([trial()]), dec22(14), timing)).toEqual([]);
  });

  it('does not repeat itself when only the name or price changes', () => {
    const after = withSubs([trial({ name: 'Netflix Premium', amount: 850_000 })]);
    expect(trialCatchUps(handled(trial()), after, dec22(14), timing)).toEqual([]);
  });

  it('tries again only the one that failed', () => {
    const [scheduled, failed] = [trial({ id: 'scheduled' }), trial({ id: 'failed' })];
    const catchUps = trialCatchUps(handled(scheduled), withSubs([scheduled, failed]), dec22(16), timing);
    expect(catchUps.map((c) => c.identifier)).toEqual(['trial-catch-up:failed:2026-12-23']);
  });

  it('catches up when the end date is moved closer', () => {
    const before = handled(trial({ firstCharge: '2026-12-30' }));
    expect(trialCatchUps(before, withSubs([trial()]), dec22(14), timing)).toHaveLength(1);
  });

  it('catches up when a subscription is changed into a free trial', () => {
    expect(trialCatchUps(handled(paid()), withSubs([trial()]), dec22(14), timing)).toHaveLength(1);
  });

  it('only covers the late trials among several', () => {
    const after = withSubs([
      trial({ id: 'old' }),
      trial({ id: 'late' }),
      trial({ id: 'early', firstCharge: '2026-12-30' }),
      paid({ id: 'paid' }),
    ]);
    const catchUps = trialCatchUps(handled(trial({ id: 'old' })), after, dec22(14), timing);
    expect(catchUps.map((c) => c.identifier)).toEqual(['trial-catch-up:late:2026-12-23']);
  });

  it('shows a dollar price in Naira too when a rate is set', () => {
    const chatgpt = trial({ name: 'ChatGPT Plus', amount: 2000, currency: 'USD' });
    const [catchUp] = trialCatchUps(none, withSubs([chatgpt], 150_000), dec22(14), timing);
    expect(catchUp.body).toBe("Cancel now if you don't want to pay $20 (about ₦30,000).");
  });

  it('rejects an invalid moment', () => {
    expect(() => trialCatchUps(none, withSubs([trial()]), new Date(Number.NaN), timing)).toThrow(RangeError);
  });
});

describe('catch-up names', () => {
  it('lists one name per free trial', () => {
    const data = withSubs([trial(), paid({ id: 'paid' }), trial({ id: 'sub-2', firstCharge: '2027-01-05' })]);
    expect(catchUpIdentifiers(data)).toEqual(['trial-catch-up:sub-1:2026-12-23', 'trial-catch-up:sub-2:2027-01-05']);
  });

  it('are never mistaken for reminders or roundups', () => {
    const [name] = catchUpIdentifiers(withSubs([trial()]));
    expect(isCatchUpIdentifier(name)).toBe(true);
    expect(isRoundupIdentifier(name)).toBe(false);
    expect(isReminderData({ kind: 'trial-catch-up' })).toBe(false);
  });

  it.each([['reminder:sub-1:2026-12-23'], ['roundup:2026-12'], ['']])('does not claim %p', (identifier) => {
    expect(isCatchUpIdentifier(identifier)).toBe(false);
  });
});
