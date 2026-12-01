import {
  DATA_VERSION,
  emptySavedData,
  MAX_NAME_LENGTH,
  parseSavedData,
  type SavedData,
  serializeSavedData,
} from '../src/lib/subscriptions';

const netflix = {
  id: 'sub-1',
  name: 'Netflix',
  amount: 1549, // $15.49
  currency: 'USD',
  cycle: 'monthly',
  firstCharge: '2026-01-31',
};

/** Saved data as text (current format), with one subscription changed or extra fields set. */
function saved(overrides: Record<string, unknown> = {}, subscription: Record<string, unknown> = {}): string {
  return JSON.stringify({
    version: DATA_VERSION,
    rateKoboPerDollar: 155_050,
    subscriptions: [{ ...netflix, ...subscription }],
    ...overrides,
  });
}

describe('parseSavedData', () => {
  it('starts empty when nothing has been saved', () => {
    expect(parseSavedData(null)).toEqual(emptySavedData());
  });

  it('starts in the current format', () => {
    expect(emptySavedData().version).toBe(2);
    expect(DATA_VERSION).toBe(2);
  });

  it('reads back exactly what was saved', () => {
    const data: SavedData = {
      version: DATA_VERSION,
      rateKoboPerDollar: 155_050,
      subscriptions: [
        { id: 'sub-1', name: 'Netflix', amount: 1549, currency: 'USD', cycle: 'monthly', firstCharge: '2026-01-31' },
        { id: 'sub-2', name: 'DStv', amount: 1_570_000, currency: 'NGN', cycle: 'monthly', firstCharge: '2026-02-01' },
        {
          id: 'sub-3',
          name: 'Spotify',
          amount: 1199,
          currency: 'USD',
          cycle: 'monthly',
          firstCharge: '2026-12-15',
          freeTrial: true,
        },
      ],
    };
    expect(parseSavedData(serializeSavedData(data))).toEqual(data);
  });

  it('accepts a missing exchange rate (null)', () => {
    expect(parseSavedData(saved({ rateKoboPerDollar: null })).rateKoboPerDollar).toBeNull();
  });

  it('drops unexpected extra fields', () => {
    const [subscription] = parseSavedData(saved({}, { colour: 'red' })).subscriptions;
    expect(subscription).toEqual(netflix);
  });

  it('keeps a free trial', () => {
    const [subscription] = parseSavedData(saved({}, { freeTrial: true })).subscriptions;
    expect(subscription).toEqual({ ...netflix, freeTrial: true });
  });

  it('treats freeTrial: false as a paid subscription, without the flag', () => {
    const [subscription] = parseSavedData(saved({}, { freeTrial: false })).subscriptions;
    expect(subscription).toEqual(netflix);
  });

  it.each([
    ['not JSON', 'oops'],
    ['not an object', '[]'],
    ['unknown version', saved({ version: 3 })],
    ['version 0', saved({ version: 0 })],
    ['version that is an object', saved({ version: { toString: null } })],
    ['zero exchange rate', saved({ rateKoboPerDollar: 0 })],
    ['fractional exchange rate', saved({ rateKoboPerDollar: 1550.5 })],
    ['subscriptions not a list', saved({ subscriptions: {} })],
    ['subscription not an object', saved({ subscriptions: ['Netflix'] })],
    ['empty id', saved({}, { id: '' })],
    ['blank name', saved({}, { name: '   ' })],
    ['name too long', saved({}, { name: 'x'.repeat(MAX_NAME_LENGTH + 1) })],
    ['negative amount', saved({}, { amount: -1 })],
    ['fractional amount', saved({}, { amount: 15.49 })],
    ['amount as text', saved({}, { amount: '1549' })],
    ['unknown currency', saved({}, { currency: 'EUR' })],
    ['unknown cycle', saved({}, { cycle: 'daily' })],
    ['impossible date', saved({}, { firstCharge: '2026-02-30' })],
    ['free-trial flag as text', saved({}, { freeTrial: 'yes' })],
    ['free-trial flag as a number', saved({}, { freeTrial: 1 })],
    ['duplicate ids', saved({ subscriptions: [netflix, { ...netflix, name: 'Netflix again' }] })],
  ])('rejects %s', (_reason, json) => {
    expect(() => parseSavedData(json)).toThrow(RangeError);
  });

  it('names a newer version it does not know', () => {
    expect(() => parseSavedData(saved({ version: 3 }))).toThrow('unknown version 3');
  });
});

describe('upgrading version 1 data', () => {
  const versionOne = JSON.stringify({
    version: 1,
    rateKoboPerDollar: 155_050,
    subscriptions: [netflix, { ...netflix, id: 'sub-2', name: 'DStv', currency: 'NGN', amount: 1_570_000 }],
  });

  it('reads version 1 data as the current version', () => {
    expect(parseSavedData(versionOne).version).toBe(DATA_VERSION);
  });

  it('keeps every subscription and the rate unchanged, all paid', () => {
    const upgraded = parseSavedData(versionOne);
    expect(upgraded.rateKoboPerDollar).toBe(155_050);
    expect(upgraded.subscriptions).toEqual([
      netflix,
      { ...netflix, id: 'sub-2', name: 'DStv', currency: 'NGN', amount: 1_570_000 },
    ]);
    expect(upgraded.subscriptions.every((subscription) => subscription.freeTrial === undefined)).toBe(true);
  });

  it('reads empty version 1 data', () => {
    expect(parseSavedData('{"version":1,"rateKoboPerDollar":null,"subscriptions":[]}')).toEqual(emptySavedData());
  });

  it('saves upgraded data in the current format', () => {
    const json = serializeSavedData(parseSavedData(versionOne));
    expect(JSON.parse(json).version).toBe(DATA_VERSION);
    expect(parseSavedData(json)).toEqual(parseSavedData(versionOne));
  });

    it('keeps version 1 subscriptions paid even if they carry a freeTrial field', () => {
    const odd = JSON.stringify({ version: 1, rateKoboPerDollar: null, subscriptions: [{ ...netflix, freeTrial: true }] });
    expect(parseSavedData(odd).subscriptions).toEqual([netflix]);
  });

  it('drops any freeTrial field from version 1 data instead of rejecting it', () => {
    const odd = JSON.stringify({ version: 1, rateKoboPerDollar: null, subscriptions: [{ ...netflix, freeTrial: 'yes' }] });
    expect(parseSavedData(odd).subscriptions).toEqual([netflix]);
  });
  
  it('still rejects bad version 1 data', () => {
    const bad = JSON.stringify({ version: 1, rateKoboPerDollar: 0, subscriptions: [] });
    expect(() => parseSavedData(bad)).toThrow(RangeError);
  });
});

describe('serializeSavedData', () => {
  it('always writes the current version', () => {
    expect(JSON.parse(serializeSavedData(emptySavedData())).version).toBe(DATA_VERSION);
  });
});