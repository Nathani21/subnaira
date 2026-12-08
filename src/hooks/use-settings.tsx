import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { loadSettings, saveSettings } from '@/data/settings-storage';
import type { Settings } from '@/lib/settings';

/** What a screen should show for the settings. */
export type SettingsState =
  | { status: 'loading' }
  | { status: 'ready'; settings: Settings }
  | { status: 'error'; message: string };

interface SettingsValue {
  state: SettingsState;
  /**
   * Saves the settings; every screen sees them straight away. Resolves to `true` when they were
   * written, `false` when it failed (`saveError` then holds the message). Saves run in the order made.
   */
  save: (settings: Settings) => Promise<boolean>;
  /** The last save's problem, or null. The last saved settings stay in use meanwhile. */
  saveError: string | null;
}

const SettingsContext = createContext<SettingsValue | null>(null);

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}

/**
 * Loads the settings once and shares them with every screen, so a change made in Settings applies
 * everywhere (including the scheduled notifications) straight away.
 */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SettingsState>({ status: 'loading' });
  const [saveError, setSaveError] = useState<string | null>(null);
  // Saves run one after another, so a slow earlier save can never finish last and overwrite a newer one.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // Set by the first save that works, so a slow first load can never overwrite newer settings with older.
  const changed = useRef(false);

  useEffect(() => {
    let active = true;
    loadSettings().then(
      (settings) => {
        if (active && !changed.current) {
          setState({ status: 'ready', settings });
        }
      },
      (error: unknown) => {
        if (active && !changed.current) {
          setState({ status: 'error', message: `Your settings couldn't be read (${errorText(error)}).` });
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const save = useCallback((settings: Settings): Promise<boolean> => {
    const run = queue.current.then(async () => {
      try {
        await saveSettings(settings);
      } catch (error) {
        // The last saved settings stay in place, so reminders keep being planned with them.
        setSaveError(`Couldn't save your settings (${errorText(error)}).`);
        return false;
      }
      changed.current = true;
      setState({ status: 'ready', settings });
      setSaveError(null);
      return true;
    });
    queue.current = run;
    return run;
  }, []);

  const value = useMemo(() => ({ state, save, saveError }), [state, save, saveError]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/**
 * The settings, shared by every screen.
 *
 * @returns The current state, `save`, and the last save's problem.
 * @throws Error if used outside `SettingsProvider`.
 */
export function useSettings(): SettingsValue {
  const value = useContext(SettingsContext);
  if (value === null) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return value;
}