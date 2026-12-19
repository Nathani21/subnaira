import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { loadSettings, saveSettings } from '@/data/settings-storage';
import { defaultSettings, type Settings } from '@/lib/settings';

/** What a screen should show for the settings. */
export type SettingsState =
  | { status: 'loading' }
  | { status: 'ready'; settings: Settings }
  | { status: 'error'; message: string };

interface SettingsValue {
  state: SettingsState;
  /**
   * Saves a change to some settings, e.g. `{ reminderHour: 9 }`; every screen sees it straight away.
   * The change is added to the newest saved settings when its turn comes, so two screens can never
   * undo each other's changes. Resolves to `true` when written, `false` when it failed (`saveError`
   * then holds the message). Changes are saved in the order made.
   */
  update: (change: Partial<Settings>) => Promise<boolean>;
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
  // The newest settings on the phone: loaded, then replaced by each save that works. Null until loaded
  // (or if they couldn't be read): a change is then added to the defaults, saving fresh settings.
  const latest = useRef<Settings | null>(null);

  useEffect(() => {
    let active = true;
    loadSettings().then(
      (settings) => {
        if (active && !changed.current) {
          latest.current = settings;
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

  const update = useCallback((change: Partial<Settings>): Promise<boolean> => {
    const run = queue.current.then(async () => {
      // Built here, not when the change was made, so it includes every change saved before it.
      const settings: Settings = { ...(latest.current ?? defaultSettings()), ...change };
      try {
        await saveSettings(settings);
      } catch (error) {
        // The last saved settings stay in place, so reminders keep being planned with them.
        setSaveError(`Couldn't save your settings (${errorText(error)}).`);
        return false;
      }
      changed.current = true;
      latest.current = settings;
      setState({ status: 'ready', settings });
      setSaveError(null);
      return true;
    });
    queue.current = run;
    return run;
  }, []);

  const value = useMemo(() => ({ state, update, saveError }), [state, update, saveError]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/**
 * The settings, shared by every screen.
 *
 * @returns The current state, `update`, and the last save's problem.
 * @throws Error if used outside `SettingsProvider`.
 */
export function useSettings(): SettingsValue {
  const value = useContext(SettingsContext);
  if (value === null) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return value;
}