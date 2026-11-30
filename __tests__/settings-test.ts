import { MAX_DAYS_BEFORE } from '../src/lib/reminders';
import { defaultSettings, parseSettings, reminderTimingText, serializeSettings } from '../src/lib/settings';

describe('defaultSettings', () => {
  it('reminds the day before at 9:00', () => {
    expect(defaultSettings()).toEqual({ version: 1, reminderDaysBefore: 1, reminderHour: 9 });
  });
});

describe('parseSettings', () => {
  it('gives the defaults when nothing is saved', () => {
    expect(parseSettings(null)).toEqual(defaultSettings());
  });

  it('reads saved settings', () => {
    expect(parseSettings('{"version":1,"reminderDaysBefore":3,"reminderHour":18}')).toEqual({
      version: 1,
      reminderDaysBefore: 3,
      reminderHour: 18,
    });
  });

  it('fills in missing settings with their defaults', () => {
    expect(parseSettings('{"version":1}')).toEqual(defaultSettings());
    expect(parseSettings('{"version":1,"reminderHour":7}')).toEqual({ version: 1, reminderDaysBefore: 1, reminderHour: 7 });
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
  ])('rejects %s', (_name, json) => {
    expect(() => parseSettings(json)).toThrow(RangeError);
  });

  it('names the unknown version when it is a number', () => {
    expect(() => parseSettings('{"version":2}')).toThrow('unknown version 2');
  });
});

describe('serializeSettings', () => {
  it('round-trips through parseSettings', () => {
    const settings = { version: 1 as const, reminderDaysBefore: 2, reminderHour: 20 };
    expect(parseSettings(serializeSettings(settings))).toEqual(settings);
  });

  it.each([
    ['NaN days', { version: 1 as const, reminderDaysBefore: Number.NaN, reminderHour: 9 }],
    ['an Infinity hour', { version: 1 as const, reminderDaysBefore: 1, reminderHour: Number.POSITIVE_INFINITY }],
    ['hour 24', { version: 1 as const, reminderDaysBefore: 1, reminderHour: 24 }],
  ])('refuses to save %s', (_name, settings) => {
    expect(() => serializeSettings(settings)).toThrow(RangeError);
  });
});

describe('reminderTimingText', () => {
  it.each([
    [0, 7, 'on the day of each charge, at 7:00'],
    [1, 9, 'the day before each charge, at 9:00'],
    [3, 18, '3 days before each charge, at 18:00'],
  ])('describes %i days at %i:00', (reminderDaysBefore, reminderHour, expected) => {
    expect(reminderTimingText({ version: 1, reminderDaysBefore, reminderHour })).toBe(expected);
  });
});