import { clockTime, displayAmount, displayNaira, displayUsd, friendlyDate } from '../src/lib/display';
import { formatNaira } from '../src/lib/money';

describe('displayNaira', () => {
  it.each([
    [0, '₦0'],
    [1, '₦0.01'],
    [50, '₦0.50'],
    [100, '₦1'],
    [1_000_000, '₦10,000'],
    [1_900_000, '₦19,000'],
    [155_050, '₦1,550.50'],
    [8_815_167, '₦88,151.67'],
    [-1_000_000, '-₦10,000'],
    [-155_050, '-₦1,550.50'],
  ])('shows %i as %p', (kobo, expected) => {
    expect(displayNaira(kobo)).toBe(expected);
  });

  it('only ever drops ".00" from formatNaira', () => {
    for (let i = 0; i < 2000; i++) {
      const kobo = Math.floor(Math.random() * 1e12) * (i % 2 === 0 ? 1 : -1);
      const exact = formatNaira(kobo);
      expect(displayNaira(kobo)).toBe(exact.endsWith('.00') ? exact.slice(0, -3) : exact);
    }
  });

  it('rejects a fractional amount', () => {
    expect(() => displayNaira(1.5)).toThrow(RangeError);
  });
});

describe('displayUsd', () => {
  it.each([
    [0, '$0'],
    [99, '$0.99'],
    [2000, '$20'],
    [1549, '$15.49'],
    [123_456_700, '$1,234,567'],
  ])('shows %i as %p', (cents, expected) => {
    expect(displayUsd(cents)).toBe(expected);
  });

  it('rejects a fractional amount', () => {
    expect(() => displayUsd(0.5)).toThrow(RangeError);
  });
});

describe('displayAmount', () => {
  it('uses Naira for NGN and dollars for USD', () => {
    expect(displayAmount(1_000_000, 'NGN')).toBe('₦10,000');
    expect(displayAmount(2000, 'USD')).toBe('$20');
  });
});

describe('friendlyDate', () => {
  it.each([
    ['2026-12-04', 'Fri 4 Dec'],
    ['2026-11-29', 'Sun 29 Nov'],
    ['2026-01-01', 'Thu 1 Jan'],
    ['2026-02-28', 'Sat 28 Feb'],
  ])('shows %p as %p in the same year', (date, expected) => {
    expect(friendlyDate(date, '2026-11-29')).toBe(expected);
  });

  it('adds the year when it is a different year', () => {
    expect(friendlyDate('2027-01-04', '2026-11-29')).toBe('Mon 4 Jan 2027');
    expect(friendlyDate('2025-12-31', '2026-11-29')).toBe('Wed 31 Dec 2025');
  });

  it('handles a leap day', () => {
    expect(friendlyDate('2028-02-29', '2028-01-01')).toBe('Tue 29 Feb');
  });

  it.each([
    ['an impossible date', '2026-02-30', '2026-11-29'],
    ['a wrong format', '04/12/2026', '2026-11-29'],
    ['an invalid today', '2026-12-04', 'today'],
  ])('rejects %s', (_name, date, today) => {
    expect(() => friendlyDate(date, today)).toThrow(RangeError);
  });
});


describe('clockTime', () => {
  it.each([
    [9, 0, '9:00'],
    [18, 0, '18:00'],
    [18, 5, '18:05'],
    [0, 0, '0:00'],
    [23, 59, '23:59'],
  ])('shows %i:%i as %p', (hours, minutes, expected) => {
    expect(clockTime(new Date(2026, 10, 30, hours, minutes))).toBe(expected);
  });

  it('rejects an invalid Date', () => {
    expect(() => clockTime(new Date(Number.NaN))).toThrow(RangeError);
  });
});