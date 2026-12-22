import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  askForReminders,
  getReminderStatus,
  type ReminderStatus,
  scheduleCatchUps,
  scheduleReminders,
  scheduleRoundups,
} from '@/data/notifications';
import { useSavedData } from '@/hooks/use-saved-data';
import { useSettings } from '@/hooks/use-settings';
import { useToday } from '@/hooks/use-today';
import type { IsoDate } from '@/lib/dates';
import { reminderSchedule, type ScheduledReminder } from '@/lib/reminders';
import { roundupSchedule, type ScheduledRoundup } from '@/lib/roundup';
import type { SavedData } from '@/lib/subscriptions';
import { catchUpIdentifiers, type TrialCatchUp, trialCatchUps } from '@/lib/trial-catch-up';

/** What screens can show about notifications, and what they can do. */
export interface RemindersValue {
  /** Permission status; 'checking' until known. */
  status: ReminderStatus | 'checking';
  /** The next reminder that was scheduled, if any. */
  next: ScheduledReminder | null;
  today: IsoDate;
  /** A reminder problem, otherwise a trial catch-up problem, otherwise a roundup problem, otherwise null. */
  error: string | null;
  /** Asks the user to allow notifications. */
  turnOn: () => Promise<void>;
  /** Checks permission again and re-plans, e.g. when Home comes into view. */
  recheck: () => void;
}

const RemindersContext = createContext<RemindersValue | null>(null);

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}

/**
 * Keeps the phone's scheduled reminders and monthly roundups in step with the shared saved data and
 * settings, from the moment the app opens, whichever screen is showing. Reminders and roundups are
 * planned separately, so changing one never touches the other.
 */
export function RemindersProvider({ children }: { children: ReactNode }) {
  const { state: dataState } = useSavedData();
  const { state: settingsState } = useSettings();
  const data = dataState.status === 'ready' ? dataState.data : null;
  const settings = settingsState.status === 'ready' ? settingsState.settings : null;

  const today = useToday();
  const [status, setStatus] = useState<ReminderStatus | 'checking'>('checking');
  const [next, setNext] = useState<ScheduledReminder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [catchUpError, setCatchUpError] = useState<string | null>(null);
  const [roundupError, setRoundupError] = useState<string | null>(null);
  // When reminders were last checked; updating it re-plans, so past reminders drop off "Next".
  const [checkedAt, setCheckedAt] = useState(() => new Date());
  // The data that late trials were last looked for in; null until the saved data has loaded.
  const caughtUpWith = useRef<SavedData | null>(null);
  // Ignore results that arrive after the app has closed this provider.
  const mounted = useRef(true);

  // Plain values, so each planning step re-runs only when something it uses changes.
  const daysBefore = settings?.reminderDaysBefore ?? null;
  const hour = settings?.reminderHour ?? null;
  const roundupOn = settings?.monthlyRoundup ?? null;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const recheck = useCallback(() => {
    getReminderStatus().then(
      (value) => {
        if (mounted.current) {
          setStatus(value);
          setCheckedAt(new Date());
        }
      },
      (reason: unknown) => {
        if (mounted.current) {
          setStatus('off');
          setError(`Couldn't check notification settings (${errorText(reason)}).`);
        }
      },
    );
  }, []);

  // Checked when the app opens, and whenever it comes back to the foreground (e.g. from the phone's
  // Settings), so turning notifications on there shows up straight away.
  useEffect(() => {
    recheck();
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') {
        recheck();
      }
    });
    return () => {
      subscription.remove();
    };
  }, [recheck]);

  // Reminders: re-planned when the data, the reminder timing or the day changes, or on each check.
  useEffect(() => {
    if (status !== 'on' || data === null || daysBefore === null || hour === null) {
      return;
    }
    let active = true;
    let schedule: ScheduledReminder[];
    try {
      // Always the real clock: checkedAt only says when to re-plan, and may be older than this run.
      schedule = reminderSchedule(data, today, new Date(), { daysBefore, hour });
    } catch (reason) {
      setError(`Couldn't plan reminders (${errorText(reason)}).`);
      return;
    }
    scheduleReminders(schedule).then(
      () => {
        if (active) {
          setNext(schedule[0] ?? null);
          setError(null);
        }
      },
      (reason: unknown) => {
        if (active) {
          setError(`Couldn't schedule reminders (${errorText(reason)}).`);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [status, data, daysBefore, hour, today, checkedAt]);

  // Catch-ups: when a free trial is saved too late for its normal reminder, one comes an hour later.
  // Each change to the data is compared with the data before it, so re-planning never repeats one.
  useEffect(() => {
    if (data === null) {
      return;
    }
    if (caughtUpWith.current === null) {
      // What was loaded when the app opened: these trials aren't new.
      caughtUpWith.current = data;
      return;
    }
    // While notifications are off the comparison waits, so a trial saved just before turning them on counts.
    if (status !== 'on' || daysBefore === null || hour === null || caughtUpWith.current === data) {
      return;
    }
    let catchUps: TrialCatchUp[];
    try {
      catchUps = trialCatchUps(caughtUpWith.current, data, new Date(), { daysBefore, hour });
    } catch (reason) {
      setCatchUpError(`Couldn't plan the free trial reminder (${errorText(reason)}).`);
      return;
    }
    scheduleCatchUps(catchUps, catchUpIdentifiers(data)).then(
      () => {
        // Only now, so a failed one is tried again with the next change.
        caughtUpWith.current = data;
        if (mounted.current) {
          setCatchUpError(null);
        }
      },
      (reason: unknown) => {
        if (mounted.current) {
          setCatchUpError(`Couldn't schedule the free trial reminder (${errorText(reason)}).`);
        }
      },
    );
  }, [status, data, daysBefore, hour]);

  // Roundups: re-planned when the data, the switch, the hour or the day changes, or on each check.
  // Never touches reminders, and a failure here never hides a reminder that was scheduled.
  useEffect(() => {
    if (status !== 'on' || data === null || roundupOn === null || hour === null) {
      return;
    }
    let active = true;
    let roundups: ScheduledRoundup[];
    try {
      // Switched off: an empty list, which cancels any roundups already scheduled.
      roundups = roundupOn ? roundupSchedule(data, today, new Date(), hour) : [];
    } catch (reason) {
      setRoundupError(`Couldn't plan the monthly roundup (${errorText(reason)}).`);
      return;
    }
    scheduleRoundups(roundups).then(
      () => {
        if (active) {
          setRoundupError(null);
        }
      },
      (reason: unknown) => {
        if (active) {
          setRoundupError(`Couldn't schedule the monthly roundup (${errorText(reason)}).`);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [status, data, roundupOn, hour, today, checkedAt]);

  const turnOn = useCallback(async () => {
    try {
      const value = await askForReminders();
      if (mounted.current) {
        setStatus(value);
        setError(null);
      }
    } catch (reason) {
      if (mounted.current) {
        setError(`Couldn't turn on reminders (${errorText(reason)}).`);
      }
    }
  }, []);

  const value = useMemo(
    () => ({ status, next, today, error: error ?? catchUpError ?? roundupError, turnOn, recheck }),
    [status, next, today, error, catchUpError, roundupError, turnOn, recheck],
  );
  return <RemindersContext.Provider value={value}>{children}</RemindersContext.Provider>;
}

/**
 * Notification status and the next reminder, shared by every screen.
 *
 * @throws Error if used outside `RemindersProvider`.
 */
export function useReminders(): RemindersValue {
  const value = useContext(RemindersContext);
  if (value === null) {
    throw new Error('useReminders must be used inside RemindersProvider');
  }
  return value;
}