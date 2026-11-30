import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseSettings, serializeSettings, type Settings } from '../lib/settings';

/** Where settings are saved: a key of their own, apart from the subscription data. */
export const SETTINGS_KEY = 'subnaira/settings';

/**
 * Loads the saved settings, or the defaults if none have been saved.
 *
 * @returns Checked settings.
 * @throws RangeError if what's saved isn't valid settings (it is left untouched).
 */
export async function loadSettings(): Promise<Settings> {
  return parseSettings(await AsyncStorage.getItem(SETTINGS_KEY));
}

/**
 * Saves settings, after checking them; nothing is written if they're invalid.
 *
 * @param settings - The settings to save.
 * @throws RangeError if a value is out of range.
 */
export async function saveSettings(settings: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, serializeSettings(settings));
}