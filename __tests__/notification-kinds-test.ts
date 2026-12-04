import { isReminderData, reminderIdentifier } from '../src/lib/notification-kinds';

describe('reminderIdentifier', () => {
  it('names a reminder by subscription and charge date', () => {
    expect(reminderIdentifier({ subscriptionId: 'sub-1', chargeDate: '2026-12-15' })).toBe('reminder:sub-1:2026-12-15');
  });

  it('gives each charge of a subscription its own name', () => {
    const first = reminderIdentifier({ subscriptionId: 'sub-1', chargeDate: '2026-12-15' });
    const next = reminderIdentifier({ subscriptionId: 'sub-1', chargeDate: '2027-01-15' });
    expect(first === next).toBe(false);
  });

  it('gives different subscriptions on the same day different names', () => {
    const a = reminderIdentifier({ subscriptionId: 'sub-1', chargeDate: '2026-12-15' });
    const b = reminderIdentifier({ subscriptionId: 'sub-2', chargeDate: '2026-12-15' });
    expect(a === b).toBe(false);
  });
});

describe('isReminderData', () => {
  it('recognises a reminder by its subscription id', () => {
    expect(isReminderData({ subscriptionId: 'sub-1' })).toBe(true);
  });

  it('ignores other data on a reminder', () => {
    expect(isReminderData({ subscriptionId: 'sub-1', extra: 1 })).toBe(true);
  });

  it.each([
    ['no data', undefined],
    ['null', null],
    ['empty data', {}],
    ['a different kind of notification', { kind: 'roundup' }],
    ['a subscription id that is not text', { subscriptionId: 1 }],
    ['a plain string', 'sub-1'],
  ])('is false for %s', (_name, data) => {
    expect(isReminderData(data)).toBe(false);
  });
});