import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { loadSettings, saveSettings } from '@/data/settings-storage';
import type { Settings } from '@/lib/settings';

/** What a screen should show for the settings. */
export type SettingsState =
  | { status: 'loading' }
  | { status: 'ready'; settings: Settings }
  | { status: 'error'; message: string };

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}

/**
 * Loads the settings every time the screen comes into view, and saves changes.
 *
 * @returns The current state, and `save`, which resolves to `true` when the settings were written
 * or `false` when it failed (the state then holds the error message). Saves run in the order made.
 */
export function useSettings() {
  const [state, setState] = useState<SettingsState>({ status: 'loading' });
  // Saves run one after another, so a slow earlier save can never finish last and overwrite a newer one.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  useFocusEffect(
    useCallback(() => {
      // Ignore a result that arrives after the screen has lost focus.
      let active = true;
      loadSettings().then(
        (settings) => {
          if (active) {
            setState({ status: 'ready', settings });
          }
        },
        (error: unknown) => {
          if (active) {
            setState({ status: 'error', message: `Your settings couldn't be read (${errorText(error)}).` });
          }
        },
      );
      return () => {
        active = false;
      };
    }, []),
  );

  const save = useCallback((settings: Settings): Promise<boolean> => {
    const run = queue.current.then(async () => {
      try {
        await saveSettings(settings);
        setState({ status: 'ready', settings });
        return true;
      } catch (error) {
        setState({ status: 'error', message: `Couldn't save your settings (${errorText(error)}).` });
        return false;
      }
    });
    queue.current = run;
    return run;
  }, []);

  return { state, save };
}