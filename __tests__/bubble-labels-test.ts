import {
    BIG_MONOGRAM_SIZE,
    bubbleLabel,
    MIN_AMOUNT_RADIUS,
    MIN_LABEL_RADIUS,
    MIN_MONOGRAM_RADIUS,
    monogram,
    NAME_SIZE,
    SMALL_MONOGRAM_SIZE,
} from '../src/lib/bubble-labels';

describe('monogram', () => {
  it.each([
    ['Netflix', 'N'],
    ['iCloud+', 'iC'],
    ['DStv Compact', 'DS'],
    ['GOtv Max', 'GO'],
    ['ChatGPT Plus', 'CG'],
    ['YouTube Premium', 'YT'],
    ['Mobile data', 'MD'],
    ['Apple Music', 'AM'],
    ['netflix', 'N'],
    ['3Mobile', '3M'],
    ['  Spotify  ', 'S'],
    ['Ünlü TV', 'ÜT'],
  ])('turns %p into %p', (name, expected) => {
    expect(monogram(name)).toBe(expected);
  });

  it('skips symbols and emoji', () => {
    expect(monogram('🎵 Music')).toBe('M');
    expect(monogram('+Gym')).toBe('G');
    expect(monogram('₦ Savings')).toBe('S');
    expect(monogram('© Box ⭐')).toBe('B');
  });

  it.each([
    ['中文 Music', '中M'],
    ['日本', '日'],
    ['نتفليكس', 'ن'],
    ['Music 中文', 'M中'],
  ])('keeps letters from scripts without capitals: %p → %p', (name, expected) => {
    expect(monogram(name)).toBe(expected);
  });

  it('falls back to the first character when there are no letters or digits', () => {
    expect(monogram('💪')).toBe('💪');
  });

  it('gives "?" for an empty name', () => {
    expect(monogram('   ')).toBe('?');
  });
});

describe('bubbleLabel', () => {
  it('shows the name and short amount in a big bubble', () => {
    expect(bubbleLabel('DStv', 1_900_000, 80)).toEqual({ title: 'DStv', titleSize: NAME_SIZE, amount: '₦19K' });
  });

  it('shows only the name in a medium bubble', () => {
    expect(bubbleLabel('DStv', 1_900_000, MIN_LABEL_RADIUS)).toEqual({ title: 'DStv', titleSize: NAME_SIZE, amount: null });
  });

  it('adds the amount from the amount threshold upwards', () => {
    expect(bubbleLabel('DStv', 1_900_000, MIN_AMOUNT_RADIUS).amount).toBe('₦19K');
  });

  it('shows the monogram instead of a cut-short name', () => {
    // Radius 41 fits (82 - 12) / 7 = 10 characters; "Mobile data" has 11.
    expect(bubbleLabel('Mobile data', 1_516_700, 41)).toEqual({
      title: 'MD',
      titleSize: BIG_MONOGRAM_SIZE,
      amount: '₦15.17K',
    });
  });

  it('keeps a name that exactly fits', () => {
    // Radius 30 fits (60 - 12) / 7 = 6 characters.
    expect(bubbleLabel('Netfli', 100_000, 30).title).toBe('Netfli');
    expect(bubbleLabel('Netflix', 100_000, 30).title).toBe('N');
  });

  it('shows the monogram, smaller, in a small bubble', () => {
    expect(bubbleLabel('iCloud+', 149_391, MIN_LABEL_RADIUS - 1)).toEqual({
      title: 'iC',
      titleSize: SMALL_MONOGRAM_SIZE,
      amount: null,
    });
    expect(bubbleLabel('iCloud+', 149_391, MIN_MONOGRAM_RADIUS).title).toBe('iC');
  });

  it('shows nothing in a tiny bubble', () => {
    expect(bubbleLabel('DStv', 1_900_000, MIN_MONOGRAM_RADIUS - 1)).toEqual({
      title: null,
      titleSize: NAME_SIZE,
      amount: null,
    });
  });

  it('shows nothing in a zero-size bubble', () => {
    expect(bubbleLabel('DStv', 1_900_000, 0).title).toBeNull();
  });

  it('labels a free subscription with a zero amount', () => {
    expect(bubbleLabel('Free trial', 0, 80)).toEqual({ title: 'Free trial', titleSize: NAME_SIZE, amount: '₦0.00' });
  });

  it('rounds the short amount half up', () => {
    // ₦1,005 is 1.005 thousand → ₦1.01K.
    expect(bubbleLabel('DStv', 100_500, 80).amount).toBe('₦1.01K');
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('rejects the radius %p', (radius) => {
    expect(() => bubbleLabel('DStv', 1_900_000, radius)).toThrow(RangeError);
  });

  it('rejects a fraction of a kobo', () => {
    expect(() => bubbleLabel('DStv', 1.5, 80)).toThrow(RangeError);
  });
});