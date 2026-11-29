import { setExchangeRate } from '../src/lib/forms';
import { emptySavedData } from '../src/lib/subscriptions';

describe('setExchangeRate', () => {
  it('sets the rate', () => {
    expect(setExchangeRate(emptySavedData(), 155_050).rateKoboPerDollar).toBe(155_050);
  });

  it('clears the rate with null', () => {
    const data = setExchangeRate(emptySavedData(), 155_050);
    expect(setExchangeRate(data, null).rateKoboPerDollar).toBeNull();
  });

  it('never changes the data it was given', () => {
    const data = emptySavedData();
    setExchangeRate(data, 155_050);
    expect(data.rateKoboPerDollar).toBeNull();
  });
});