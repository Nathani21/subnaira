import AsyncStorage from '@react-native-async-storage/async-storage';

import { loadSettings, saveSettings, SETTINGS_KEY } from '../src/data/settings-storage';
import { defaultSettings } from '../src/lib/settings';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('settings storage', () => {
  it('loads the defaults when nothing is saved', async () => {
    await expect(loadSettings()).resolves.toEqual(defaultSettings());
  });

  it('loads what was saved', async () => {
    const settings = { ...defaultSettings(), reminderDaysBefore: 3, reminderHour: 18, monthlyRoundup: false };
    await saveSettings(settings);
    await expect(loadSettings()).resolves.toEqual(settings);
  });

  it('saves under its own key, apart from the subscription data', async () => {
    await AsyncStorage.setItem('subnaira/data', 'untouched');
    await saveSettings(defaultSettings());
    await expect(AsyncStorage.getItem('subnaira/data')).resolves.toBe('untouched');
    await expect(AsyncStorage.getItem(SETTINGS_KEY)).resolves.not.toBeNull();
  });

  it('writes nothing when the settings are invalid', async () => {
    await expect(saveSettings({ ...defaultSettings(), reminderDaysBefore: 99 })).rejects.toThrow(RangeError);
    await expect(AsyncStorage.getItem(SETTINGS_KEY)).resolves.toBeNull();
  });

  it('reports bad saved settings and leaves them as they are', async () => {
    await AsyncStorage.setItem(SETTINGS_KEY, '{oops');
    await expect(loadSettings()).rejects.toThrow(RangeError);
    await expect(AsyncStorage.getItem(SETTINGS_KEY)).resolves.toBe('{oops');
  });
});