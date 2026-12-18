import {
  activeTheme,
  availableThemes,
  BUBBLE_THEMES,
  contrastRatio,
  DEFAULT_BUBBLE_THEME,
  isBubbleThemeId,
} from '../src/lib/bubble-themes';

const ids = (themes: readonly { id: string }[]) => themes.map((theme) => theme.id);

describe('BUBBLE_THEMES', () => {
  it('has the four themes, Classic first', () => {
    expect(ids(BUBBLE_THEMES)).toEqual(['classic', 'lagos-sunset', 'christmas', 'halloween']);
    expect(DEFAULT_BUBBLE_THEME).toBe('classic');
  });

  it('keeps Classic exactly as the app looked before themes', () => {
    expect(BUBBLE_THEMES[0].colors).toEqual({ NGN: '#15803d', USD: '#1d4ed8' });
  });

  it.each(BUBBLE_THEMES.map((theme) => [theme.name, theme] as const))(
    '%s: white text is readable on both bubble colours (contrast 4.5 or more)',
    (_name, theme) => {
      expect(contrastRatio('#ffffff', theme.colors.NGN)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#ffffff', theme.colors.USD)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(BUBBLE_THEMES.map((theme) => [theme.name, theme] as const))(
    '%s: Naira and dollar bubbles look different',
    (_name, theme) => {
      expect(theme.colors.NGN.toLowerCase() === theme.colors.USD.toLowerCase()).toBe(false);
    },
  );
});

describe('availableThemes', () => {
  it.each([
    ['in December, with Christmas', '2026-12-18', ['classic', 'lagos-sunset', 'christmas']],
    ['in October, with Halloween', '2026-10-31', ['classic', 'lagos-sunset', 'halloween']],
    ['in any other month, without seasonal ones', '2027-01-01', ['classic', 'lagos-sunset']],
    ['on the first of the season', '2026-12-01', ['classic', 'lagos-sunset', 'christmas']],
    ['the day after the season', '2026-11-01', ['classic', 'lagos-sunset']],
  ])('%s', (_name, today, expected) => {
    expect(ids(availableThemes(today))).toEqual(expected);
  });

  it('rejects a date that is not real', () => {
    expect(() => availableThemes('2026-13-01')).toThrow(RangeError);
  });
});

describe('activeTheme', () => {
  it('uses the chosen theme when it is available', () => {
    expect(activeTheme('lagos-sunset', '2027-03-10').id).toBe('lagos-sunset');
    expect(activeTheme('christmas', '2026-12-25').id).toBe('christmas');
  });

  it('falls back to Classic when a seasonal choice is out of season', () => {
    expect(activeTheme('christmas', '2027-01-01').id).toBe('classic');
    expect(activeTheme('halloween', '2026-12-18').id).toBe('classic');
  });

  it('brings the seasonal theme back next season', () => {
    expect(activeTheme('halloween', '2027-10-01').id).toBe('halloween');
  });
});

describe('isBubbleThemeId', () => {
  it.each(['classic', 'lagos-sunset', 'christmas', 'halloween'])('accepts %p', (id) => {
    expect(isBubbleThemeId(id)).toBe(true);
  });

  it.each([['easter'], [''], ['Classic'], [null], [1]])('rejects %p', (value) => {
    expect(isBubbleThemeId(value)).toBe(false);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for a colour on itself', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#15803d', '#15803d')).toBeCloseTo(1, 5);
  });

  it('gives the same answer either way round', () => {
    expect(contrastRatio('#ffffff', '#1d4ed8')).toBeCloseTo(contrastRatio('#1d4ed8', '#ffffff'), 10);
  });

  it.each([['green'], ['#fff'], ['15803d']])('rejects %p', (colour) => {
    expect(() => contrastRatio(colour, '#ffffff')).toThrow(RangeError);
  });
});
