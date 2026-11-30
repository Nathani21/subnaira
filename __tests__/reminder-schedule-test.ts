import { atHour, MAX_REMINDERS, type Reminder, REMINDER_HOUR, reminderSchedule } from '../src/lib/reminders';
import { emptySavedData, type Subscription } from '../src/lib/subscriptions';

const reminder = (date: string, subscriptionId = 'sub-1'): Reminder => ({
  subscriptionId,
  date,
  chargeDate: date,
  title: 'Netflix renews tomorrow',
  body: '$15.49',
});

describe('atHour', () => {
  it('sets the time on the reminder day, local time', () => {
    const [scheduled] = atHour([reminder('2026-12-14')], new Date(2026, 10, 29, 8), 9);
    expect(scheduled.at.getTime()).toBe(new Date(2026, 11, 14, 9, 0, 0, 0).getTime());
  });

  it('keeps the reminder details', () => {
    const [scheduled] = atHour([reminder('2026-12-14')], new Date(2026, 10, 29), 9);
    expect(scheduled.title).toBe('Netflix renews tomorrow');
    expect(scheduled.subscriptionId).toBe('sub-1');
  });

  it('keeps a reminder later today', () => {
    expect(atHour([reminder('2026-11-29')], new Date(2026, 10, 29, 8, 59), 9)).toHaveLength(1);
  });

  it('drops a reminder whose moment has passed', () => {
    expect(atHour([reminder('2026-11-29')], new Date(2026, 10, 29, 9, 0), 9)).toHaveLength(0);
    expect(atHour([reminder('2026-11-29')], new Date(2026, 10, 29, 15), 9)).toHaveLength(0);
  });

  it('keeps the order and drops only past ones', () => {
    const list = [reminder('2026-11-29', 'a'), reminder('2026-11-30', 'b'), reminder('2026-12-01', 'c')];
    expect(atHour(list, new Date(2026, 10, 29, 12), 9).map((r) => r.subscriptionId)).toEqual(['b', 'c']);
  });

  it.each([[0], [23]])('accepts hour %i', (hour) => {
    const [scheduled] = atHour([reminder('2026-12-14')], new Date(2026, 10, 29), hour);
    expect(scheduled.at.getHours()).toBe(hour);
  });

  it.each([
    ['negative', -1],
    ['24', 24],
    ['fractional', 9.5],
    ['NaN', Number.NaN],
  ])('rejects a %s hour', (_name, hour) => {
    expect(() => atHour([], new Date(2026, 10, 29), hour)).toThrow(RangeError);
  });

  it('rejects an invalid now', () => {
    expect(() => atHour([], new Date(Number.NaN), 9)).toThrow(RangeError);
  });
});

describe('reminderSchedule', () => {
  const dstv: Subscription = {
    id: 'sub-1',
    name: 'DStv Compact',
    amount: 1_900_000,
    currency: 'NGN',
    cycle: 'monthly',
    firstCharge: '2026-01-15',
  };

  it(`reminds the day before at ${REMINDER_HOUR}:00`, () => {
    const data = { ...emptySavedData(), subscriptions: [dstv] };
    const [scheduled] = reminderSchedule(data, '2026-11-29', new Date(2026, 10, 29, 12));
    expect(scheduled.title).toBe('DStv Compact renews tomorrow');
    expect(scheduled.at.getTime()).toBe(new Date(2026, 11, 14, REMINDER_HOUR).getTime());
  });

  it('skips a reminder due earlier today and moves on to the next charge', () => {
    const data = { ...emptySavedData(), subscriptions: [dstv] };
    const [first] = reminderSchedule(data, '2026-12-14', new Date(2026, 11, 14, REMINDER_HOUR + 1));
    expect(first.chargeDate).toBe('2027-01-15');
  });

  it('applies the cap after removing reminders whose time has passed', () => {
    // 12 weekly subscriptions × 5 = 60 reminders; the first 12 are today at 9:00, already past at 10:00.
    const weekly = Array.from({ length: 12 }, (_, i) => ({
      ...dstv,
      id: `w${String(i).padStart(2, '0')}`,
      name: `Weekly ${String(i).padStart(2, '0')}`,
      cycle: 'weekly' as const,
      firstCharge: '2026-11-30',
    }));
    const yearly = { ...dstv, id: 'yearly', name: 'Yearly', cycle: 'yearly' as const, firstCharge: '2027-01-15' };
    const data = { ...emptySavedData(), subscriptions: [...weekly, yearly] };
    const schedule = reminderSchedule(data, '2026-11-29', new Date(2026, 10, 29, 10));
    expect(schedule).toHaveLength(48 + 5);
    expect(schedule.some((r) => r.subscriptionId === 'yearly')).toBe(true);
  });

  it(`never schedules more than ${MAX_REMINDERS}`, () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ ...dstv, id: `s${i}`, name: `Sub ${i}` }));
    const data = { ...emptySavedData(), subscriptions: many };
    expect(reminderSchedule(data, '2026-11-29', new Date(2026, 10, 29, 10))).toHaveLength(MAX_REMINDERS);
  });

  it('schedules nothing when there are no subscriptions', () => {
    expect(reminderSchedule(emptySavedData(), '2026-11-29', new Date(2026, 10, 29))).toEqual([]);
  });
    it('uses the given days before and hour', () => {
    const data = { ...emptySavedData(), subscriptions: [dstv] };
    const [scheduled] = reminderSchedule(data, '2026-11-29', new Date(2026, 10, 29, 12), { daysBefore: 3, hour: 18 });
    expect(scheduled.title).toBe('DStv Compact renews in 3 days');
    expect(scheduled.at.getTime()).toBe(new Date(2026, 11, 12, 18).getTime());
  });

  it('reminds on the day itself with 0 days before', () => {
    const data = { ...emptySavedData(), subscriptions: [dstv] };
    const [scheduled] = reminderSchedule(data, '2026-11-29', new Date(2026, 10, 29, 12), { daysBefore: 0, hour: 7 });
    expect(scheduled.title).toBe('DStv Compact renews today');
    expect(scheduled.at.getTime()).toBe(new Date(2026, 11, 15, 7).getTime());
  });

  it.each([
    ['too many days', { daysBefore: 8, hour: 9 }],
    ['hour 24', { daysBefore: 1, hour: 24 }],
  ])('rejects %s', (_name, timing) => {
    const data = { ...emptySavedData(), subscriptions: [dstv] };
    expect(() => reminderSchedule(data, '2026-11-29', new Date(2026, 10, 29, 12), timing)).toThrow(RangeError);
  });
});