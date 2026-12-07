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
  /** Replaces the saved data; every screen sees the change straight away. */
  save: (data: SavedData) => Promise<void>;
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
  // Set by the first save, so a slow first load can never overwrite newer data with older.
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

  const save = useCallback(async (data: SavedData) => {
    changed.current = true;
    try {
      await saveData(data);
      setState({ status: 'ready', data });
    } catch (error) {
      setState({ status: 'error', message: `Couldn't save your changes (${errorText(error)}).` });
    }
  }, []);

  const value = useMemo(() => ({ state, save }), [state, save]);
  return <SavedDataContext.Provider value={value}>{children}</SavedDataContext.Provider>;
}

/**
 * The app's saved data, shared by every screen.
 *
 * @returns The current state, and `save` to replace the saved data.
 * @throws Error if used outside `SavedDataProvider`.
 */
export function useSavedData(): SavedDataValue {
  const value = useContext(SavedDataContext);
  if (value === null) {
    throw new Error('useSavedData must be used inside SavedDataProvider');
  }
  return value;
}