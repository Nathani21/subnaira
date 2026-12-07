import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import {
  askForReminders,
  getReminderStatus,
  type ReminderStatus,
  scheduleReminders,
  scheduleRoundups,
} from '@/data/notifications';
import { useToday } from '@/hooks/use-today';
import { reminderSchedule, type ScheduledReminder } from '@/lib/reminders';
import { roundupSchedule, type ScheduledRoundup } from '@/lib/roundup';
import type { Settings } from '@/lib/settings';
import type { SavedData } from '@/lib/subscriptions';

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}

/**
 * Keeps the phone's scheduled reminders and monthly roundups in step with the saved data and
 * settings, once the user has allowed notifications. Reminders and roundups are planned separately,
 * so changing one never touches the other.
 *
 * @param data - The saved data, or null while it isn't available.
 * @param settings - When reminders come and whether roundups are on, or null while the settings aren't available.
 * @returns The permission status ('checking' until known), the next reminder, today's date, any error,
 * and `turnOn`.
 */
export function useReminders(data: SavedData | null, settings: Settings | null) {
  const today = useToday();
  const [status, setStatus] = useState<ReminderStatus | 'checking'>('checking');
  const [next, setNext] = useState<ScheduledReminder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [roundupError, setRoundupError] = useState<string | null>(null);
  // When reminders were last checked; updating it re-plans, so past reminders drop off "Next".
  const [checkedAt, setCheckedAt] = useState(() => new Date());

  // Plain values, so each planning step re-runs only when something it uses changes.
  const daysBefore = settings?.reminderDaysBefore ?? null;
  const hour = settings?.reminderHour ?? null;
  const roundupOn = settings?.monthlyRoundup ?? null;

  // Checked whenever Home comes into view, and whenever the app comes back to the foreground
  // (e.g. from the phone's Settings), so turning notifications on there shows up straight away.
  // Each check also re-plans, so "Next" never shows a reminder whose time has passed.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const check = () => {
        getReminderStatus().then(
          (value) => {
            if (active) {
              setStatus(value);
              setCheckedAt(new Date());
            }
          },
          (reason: unknown) => {
            if (active) {
              setStatus('off');
              setError(`Couldn't check notification settings (${errorText(reason)}).`);
            }
          },
        );
      };
      check();
      const subscription = AppState.addEventListener('change', (appState) => {
        if (appState === 'active') {
          check();
        }
      });
      return () => {
        active = false;
        subscription.remove();
      };
    }, []),
  );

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
      setStatus(await askForReminders());
      setError(null);
    } catch (reason) {
      setError(`Couldn't turn on reminders (${errorText(reason)}).`);
    }
  }, []);

  return { status, next, today, error: error ?? roundupError, turnOn };
}