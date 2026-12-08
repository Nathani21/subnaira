import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { loadData, saveData } from '@/data/storage';
import type { SavedData } from '@/lib/subscriptions';

/** What a screen should show for the app's saved data. */
export type SavedDataState =
  | { status: 'loading' }
  | { status: 'ready'; data: SavedData }
  | { status: 'error'; message: string };

interface SavedDataValue {
  state: SavedDataState;
  /**
   * Replaces the saved data; every screen sees the change straight away. Resolves to null when it was
   * written, or to a message when it failed (the data then stays as it was).
   */
  save: (data: SavedData) => Promise<string | null>;
  /** The last save's problem, or null. Cleared by the next save that works. */
  saveError: string | null;
}

const SavedDataContext = createContext<SavedDataValue | null>(null);

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}

/**
 * Loads the app's saved data once and shares it with every screen, so a change made on one screen
 * (or in the add/edit form) shows on all of them, and in the scheduled notifications, straight away.
 */
export function SavedDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SavedDataState>({ status: 'loading' });
  const [saveError, setSaveError] = useState<string | null>(null);
  // Set by the first save that works, so a slow first load can never overwrite newer data with older.
  const changed = useRef(false);

  useEffect(() => {
    let active = true;
    loadData().then(
      (data) => {
        if (active && !changed.current) {
          setState({ status: 'ready', data });
        }
      },
      (error: unknown) => {
        if (active && !changed.current) {
          setState({
            status: 'error',
            message: `Your saved data couldn't be read (${errorText(error)}). Nothing has been changed or deleted.`,
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const save = useCallback(async (data: SavedData): Promise<string | null> => {
    try {
      await saveData(data);
    } catch (error) {
      // The data stays as it was, so every screen (and the rate card needed to retry) keeps working.
      const message = `Couldn't save your changes (${errorText(error)}).`;
      setSaveError(message);
      return message;
    }
    changed.current = true;
    setState({ status: 'ready', data });
    setSaveError(null);
    return null;
  }, []);

  const value = useMemo(() => ({ state, save, saveError }), [state, save, saveError]);
  return <SavedDataContext.Provider value={value}>{children}</SavedDataContext.Provider>;
}

/**
 * The app's saved data, shared by every screen.
 *
 * @returns The current state, `save` to replace the saved data, and the last save's problem.
 * @throws Error if used outside `SavedDataProvider`.
 */
export function useSavedData(): SavedDataValue {
  const value = useContext(SavedDataContext);
  if (value === null) {
    throw new Error('useSavedData must be used inside SavedDataProvider');
  }
  return value;
}