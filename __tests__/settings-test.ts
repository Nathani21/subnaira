import { MAX_DAYS_BEFORE } from '../src/lib/reminders';
import {
  daysBeforeLabel,
  defaultSettings,
  hourLabel,
  parseSettings,
  REMINDER_DAY_OPTIONS,
  REMINDER_HOUR_OPTIONS,
  reminderTimingText,
  serializeSettings,
  type Settings,
} from '../src/lib/settings';

const settings = (overrides: Partial<Settings>): Settings => ({ ...defaultSettings(), ...overrides });

describe('defaultSettings', () => {
  it('reminds the day before at 9:00, with the monthly roundup on and Classic bubbles', () => {
    expect(defaultSettings()).toEqual({
      version: 1,
      reminderDaysBefore: 1,
      reminderHour: 9,
      monthlyRoundup: true,
      bubbleTheme: 'classic',
    });
  });
});

describe('parseSettings', () => {
  it('gives the defaults when nothing is saved', () => {
    expect(parseSettings(null)).toEqual(defaultSettings());
  });

  it('reads saved settings', () => {
    expect(
      parseSettings('{"version":1,"reminderDaysBefore":3,"reminderHour":18,"monthlyRoundup":false,"bubbleTheme":"christmas"}'),
    ).toEqual({
      version: 1,
      reminderDaysBefore: 3,
      reminderHour: 18,
      monthlyRoundup: false,
      bubbleTheme: 'christmas',
    });
  });

  it('fills in missing settings with their defaults', () => {
    expect(parseSettings('{"version":1}')).toEqual(defaultSettings());
    expect(parseSettings('{"version":1,"reminderHour":7}')).toEqual(settings({ reminderHour: 7 }));
  });

  it('turns the roundup on for settings saved before it existed', () => {
    expect(parseSettings('{"version":1,"reminderDaysBefore":3,"reminderHour":18}')).toEqual({
      version: 1,
      reminderDaysBefore: 3,
      reminderHour: 18,
      monthlyRoundup: true,
      bubbleTheme: 'classic',
    });
  });

  it('uses Classic for a bubble theme the app no longer has', () => {
    expect(parseSettings('{"version":1,"bubbleTheme":"easter"}').bubbleTheme).toBe('classic');
  });

  it('accepts the edges of each range', () => {
    expect(parseSettings(`{"version":1,"reminderDaysBefore":0,"reminderHour":0}`).reminderHour).toBe(0);
    expect(parseSettings(`{"version":1,"reminderDaysBefore":${MAX_DAYS_BEFORE},"reminderHour":23}`).reminderDaysBefore).toBe(
      MAX_DAYS_BEFORE,
    );
  });

  it.each([
    ['not JSON', '{oops'],
    ['not an object', '[1,2]'],
    ['null', 'null'],
    ['no version', '{"reminderHour":9}'],
    ['an unknown version', '{"version":2}'],
    ['an object as version', '{"version":{"a":1}}'],
    ['negative days', '{"version":1,"reminderDaysBefore":-1}'],
    ['too many days', `{"version":1,"reminderDaysBefore":${MAX_DAYS_BEFORE + 1}}`],
    ['fractional days', '{"version":1,"reminderDaysBefore":1.5}'],
    ['days as text', '{"version":1,"reminderDaysBefore":"1"}'],
    ['days as null', '{"version":1,"reminderDaysBefore":null}'],
    ['hour 24', '{"version":1,"reminderHour":24}'],
    ['a negative hour', '{"version":1,"reminderHour":-1}'],
    ['a fractional hour', '{"version":1,"reminderHour":9.5}'],
    ['the roundup as text', '{"version":1,"monthlyRoundup":"true"}'],
    ['the roundup as a number', '{"version":1,"monthlyRoundup":1}'],
    ['the roundup as null', '{"version":1,"monthlyRoundup":null}'],
    ['the theme as a number', '{"version":1,"bubbleTheme":3}'],
    ['the theme as null', '{"version":1,"bubbleTheme":null}'],
  ])('rejects %s', (_name, json) => {
    expect(() => parseSettings(json)).toThrow(RangeError);
  });

  it('names the unknown version when it is a number', () => {
    expect(() => parseSettings('{"version":2}')).toThrow('unknown version 2');
  });
});

describe('serializeSettings', () => {
  it.each([
    ['with the roundup on', settings({ reminderDaysBefore: 2, reminderHour: 20 })],
    ['with the roundup off', settings({ reminderDaysBefore: 0, reminderHour: 7, monthlyRoundup: false })],
    ['with a seasonal theme', settings({ bubbleTheme: 'halloween' })],
  ])('round-trips through parseSettings %s', (_name, value) => {
    expect(parseSettings(serializeSettings(value))).toEqual(value);
  });

  it.each([
    ['NaN days', settings({ reminderDaysBefore: Number.NaN })],
    ['an Infinity hour', settings({ reminderHour: Number.POSITIVE_INFINITY })],
    ['hour 24', settings({ reminderHour: 24 })],
    ['a roundup that is not true or false', { ...defaultSettings(), monthlyRoundup: 'yes' as unknown as boolean }],
    ['a theme the app does not have', { ...defaultSettings(), bubbleTheme: 'easter' as unknown as 'classic' }],
  ])('refuses to save %s', (_name, value) => {
    expect(() => serializeSettings(value)).toThrow(RangeError);
  });
});

describe('reminderTimingText', () => {
  it.each([
    [0, 7, 'on the day of each charge, at 7:00'],
    [1, 9, 'the day before each charge, at 9:00'],
    [3, 18, '3 days before each charge, at 18:00'],
  ])('describes %i days at %i:00', (reminderDaysBefore, reminderHour, expected) => {
    expect(reminderTimingText(settings({ reminderDaysBefore, reminderHour }))).toBe(expected);
  });
});

describe('choices on the Settings screen', () => {
  it('only offers values that settings accept', () => {
    for (const reminderDaysBefore of REMINDER_DAY_OPTIONS) {
      for (const reminderHour of REMINDER_HOUR_OPTIONS) {
        expect(() => serializeSettings(settings({ reminderDaysBefore, reminderHour }))).not.toThrow();
      }
    }
  });

  it('includes the defaults', () => {
    expect(REMINDER_DAY_OPTIONS).toContain(defaultSettings().reminderDaysBefore);
    expect(REMINDER_HOUR_OPTIONS).toContain(defaultSettings().reminderHour);
  });

  it.each([
    [0, 'On the day'],
    [1, '1 day before'],
    [3, '3 days before'],
  ])('labels %i days as %p', (days, expected) => {
    expect(daysBeforeLabel(days)).toBe(expected);
  });

  it.each([
    [7, '7:00'],
    [18, '18:00'],
  ])('labels hour %i as %p', (hour, expected) => {
    expect(hourLabel(hour)).toBe(expected);
  });
});
