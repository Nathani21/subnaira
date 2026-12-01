import { draftFromSubscription } from '../src/lib/drafts';
import { type SubscriptionDraft, upsertSubscription, validateDraft } from '../src/lib/forms';
import { emptySavedData, parseSavedData, serializeSavedData, type Subscription } from '../src/lib/subscriptions';
import { freeTrialLabel, isInFreeTrial } from '../src/lib/trials';

const draft: SubscriptionDraft = {
  name: 'Spotify',
  amountText: '11.99',
  currency: 'USD',
  cycle: 'monthly',
  firstCharge: '2026-12-15',
};

const trial: Subscription = {
  id: 'sub-1',
  name: 'Spotify',
  amount: 1199,
  currency: 'USD',
  cycle: 'monthly',
  firstCharge: '2026-12-15',
  freeTrial: true,
};

const { freeTrial: _unused, ...paid } = trial;

describe('free trials in the form', () => {
  it('saves a free trial when the switch is on', () => {
    expect(validateDraft({ ...draft, freeTrial: true }, 'sub-1')).toEqual({ ok: true, subscription: trial });
  });

  it.each([
    ['off', { ...draft, freeTrial: false }],
    ['never touched', draft],
  ])('saves a paid subscription when the switch is %s', (_name, input) => {
    const result = validateDraft(input, 'sub-1');
    expect(result).toEqual({ ok: true, subscription: paid });
    expect(result.ok && 'freeTrial' in result.subscription).toBe(false);
  });

  it('keeps a free trial when editing and saving it unchanged', () => {
    expect(validateDraft(draftFromSubscription(trial), trial.id)).toEqual({ ok: true, subscription: trial });
  });

  it('keeps a paid subscription paid when editing it', () => {
    const edited = draftFromSubscription(paid);
    expect(edited.freeTrial).toBeUndefined();
    expect(validateDraft(edited, paid.id)).toEqual({ ok: true, subscription: paid });
  });

  it('turns a trial into a paid subscription when the switch is turned off', () => {
    const edited = { ...draftFromSubscription(trial), freeTrial: false };
    expect(validateDraft(edited, trial.id)).toEqual({ ok: true, subscription: paid });
  });

  it('survives saving and loading', () => {
    const data = upsertSubscription(emptySavedData(), trial);
    expect(parseSavedData(serializeSavedData(data)).subscriptions).toEqual([trial]);
  });
});

describe('isInFreeTrial', () => {
  it.each([
    ['before the trial ends', '2026-12-01', true],
    ['on the day it ends', '2026-12-15', true],
    ['after it ended', '2026-12-16', false],
  ])('is %p: %p → %p', (_name, today, expected) => {
    expect(isInFreeTrial(trial, today)).toBe(expected);
  });

  it('is never true for a paid subscription', () => {
    expect(isInFreeTrial(paid, '2026-12-01')).toBe(false);
  });
});

describe('freeTrialLabel', () => {
  it.each([
    ['2026-12-15', 'Free trial · ends today'],
    ['2026-12-14', 'Free trial · ends tomorrow'],
    ['2026-12-01', 'Free trial · ends Tue 15 Dec'],
  ])('on %p says %p', (today, expected) => {
    expect(freeTrialLabel(trial, today)).toBe(expected);
  });

  it('adds the year when the trial ends next year', () => {
    expect(freeTrialLabel({ ...trial, firstCharge: '2027-01-04' }, '2026-12-01')).toBe('Free trial · ends Mon 4 Jan 2027');
  });

  it('is null once the trial has ended', () => {
    expect(freeTrialLabel(trial, '2026-12-16')).toBeNull();
  });

  it('is null for a paid subscription', () => {
    expect(freeTrialLabel(paid, '2026-12-01')).toBeNull();
  });
});