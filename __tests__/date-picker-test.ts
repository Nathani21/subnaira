import { fromPickerDate, pickerMinimumDate, toPickerDate } from '../src/lib/date-picker';

describe('toPickerDate', () => {
  it('gives noon on that local day', () => {
    const picked = toPickerDate('2026-12-04');
    expect([picked.getFullYear(), picked.getMonth(), picked.getDate(), picked.getHours()]).toEqual([2026, 11, 4, 12]);
  });

  it('keeps early years as they are', () => {
    expect(toPickerDate('1900-01-01').getFullYear()).toBe(1900);
  });

  it.each([['2026-02-30'], ['2026-13-01'], ['4/12/2026'], ['']])('rejects %p', (date) => {
    expect(() => toPickerDate(date)).toThrow(RangeError);
  });
});

describe('fromPickerDate', () => {
  it('reads the local day', () => {
    expect(fromPickerDate(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04');
    expect(fromPickerDate(new Date(2026, 11, 4, 0, 0))).toBe('2026-12-04');
  });

  it('rejects an invalid Date', () => {
    expect(() => fromPickerDate(new Date(Number.NaN))).toThrow(RangeError);
  });
});

describe('round trip', () => {
  it.each([['2026-01-31'], ['2028-02-29'], ['2026-12-31'], ['1900-01-01'], ['2099-06-15']])(
    'keeps %p unchanged',
    (date) => {
      expect(fromPickerDate(toPickerDate(date))).toBe(date);
    },
  );

  it('keeps every day of several years unchanged', () => {
    const day = new Date(0);
    day.setFullYear(2024, 0, 1);
    day.setHours(12, 0, 0, 0);
    for (let i = 0; i < 365 * 4 + 1; i++) {
      const iso = fromPickerDate(day);
      expect(fromPickerDate(toPickerDate(iso))).toBe(iso);
      day.setDate(day.getDate() + 1);
    }
  });
});

describe('pickerMinimumDate', () => {
  it('is 1 January 1900', () => {
    expect(fromPickerDate(pickerMinimumDate())).toBe('1900-01-01');
  });
});