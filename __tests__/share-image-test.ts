import { prepareBubbleChart } from '../src/lib/bubble-chart';
import { demoData } from '../src/lib/demo';
import { biggestRow } from '../src/lib/insights';
import { prepareShareImage } from '../src/lib/share-image';
import type { SavedData, Subscription } from '../src/lib/subscriptions';

const TODAY = '2026-12-25';

const sub = (id: string, overrides: Partial<Subscription> = {}): Subscription => ({
  id,
  name: id,
  amount: 500_000,
  currency: 'NGN',
  cycle: 'monthly',
  firstCharge: '2026-01-15',
  ...overrides,
});

const withSubs = (...subscriptions: Subscription[]): SavedData => ({ ...demoData(), subscriptions });
const imageOf = (data: SavedData) => prepareShareImage(data, TODAY, 340, 340);

describe('prepareShareImage', () => {
  it('shows the biggest subscription and a share in each bubble with room', () => {
    const image = imageOf(demoData());
    expect(image?.headline).toBe('47% is ChatGPT Plus');
    const shares = Object.fromEntries((image?.bubbles ?? []).map(({ id, share }) => [id, share]));
    expect(shares).toEqual({
      'demo-chatgpt': '47%',
      'demo-data': '24%',
      'demo-dstv': '17%',
      'demo-netflix': '10%',
      'demo-spotify': null, // too small for a second line
    });
  });

  it('never contains a money amount', () => {
    const text = JSON.stringify(imageOf(demoData()));
    expect(/[₦$]|kobo|amount/i.test(text)).toBe(false);
  });

  it('puts the bubbles where the chart does, in their currency', () => {
    const { bubbles } = prepareBubbleChart(demoData(), TODAY, 340, 340);
    expect(imageOf(demoData())?.bubbles.map(({ id, currency, x, y, r }) => ({ id, currency, x, y, r }))).toEqual(
      bubbles.map(({ row, bubble }) => ({
        id: row.subscription.id,
        currency: row.subscription.currency,
        x: bubble.x,
        y: bubble.y,
        r: bubble.r,
      })),
    );
  });

  it('gives a single subscription everything', () => {
    const image = imageOf(withSubs(sub('Netflix')));
    expect(image?.headline).toBe('100% is Netflix');
    expect(image?.bubbles.map(({ share }) => share)).toEqual(['100%']);
  });

  it('gives a tie to the name that comes first', () => {
    expect(imageOf(withSubs(sub('Spotify'), sub('Netflix')))?.headline).toBe('50% is Netflix');
  });

  it('does not round a nearly full share up to 100%', () => {
    const image = imageOf(withSubs(sub('Gym', { amount: 100_000_000 }), sub('Data', { amount: 1_000 })));
    expect(image?.headline).toBe('More than 99% is Gym');
  });

  it.each([
    ['one enormous subscription', ['Rocket'], '100% is Rocket'],
    ['two enormous subscriptions', ['Rocket', 'Yacht'], '50% is Rocket'],
  ])('works out the share of %s', (_name, names, headline) => {
    const enormous = names.map((name) => sub(name, { amount: 100_000_000_000_000 })); // ₦1 trillion each
    expect(imageOf(withSubs(...enormous))?.headline).toBe(headline);
  });

  it.each([
    ['just under a half', 99_000_000_000_001, '50% is Rocket'],
    ['exactly a half', 99_000_000_000_000, '51% is Rocket'],
  ])('rounds an enormous share that is %s correctly', (_name, amount, headline) => {
    const data = withSubs(sub('Rocket', { amount: 101_000_000_000_000 }), sub('Yacht', { amount }));
    expect(imageOf(data)?.headline).toBe(headline);
  });

  it('leaves out a subscription that costs nothing', () => {
    const image = imageOf(withSubs(sub('Netflix'), sub('Free plan', { amount: 0 })));
    expect(image?.bubbles.map(({ id }) => id)).toEqual(['Netflix']);
  });

  it('is not available while a dollar subscription has no exchange rate', () => {
    expect(imageOf({ ...demoData(), rateKoboPerDollar: null })).toBe(null);
  });

  it.each([
    ['there are no subscriptions', withSubs()],
    ['nothing costs anything', withSubs(sub('Free plan', { amount: 0 }))],
  ])('is not available when %s', (_name, data) => {
    expect(imageOf(data)).toBe(null);
  });
});

describe('biggestRow', () => {
  it('rejects an empty list', () => {
    expect(() => biggestRow([])).toThrow(RangeError);
  });
});
