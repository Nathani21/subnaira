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
 * settings, once the user has allowed notifications.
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
  // When reminders were last checked; updating it re-plans, so past reminders drop off "Next".
  const [checkedAt, setCheckedAt] = useState(() => new Date());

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

  useEffect(() => {
    if (status !== 'on' || data === null || settings === null) {
      return;
    }
    let active = true;
    let schedule: ScheduledReminder[];
    let roundups: ScheduledRoundup[];
    try {
      // Always the real clock: checkedAt only says when to re-plan, and may be older than this run.
      const now = new Date();
      schedule = reminderSchedule(data, today, now, {
        daysBefore: settings.reminderDaysBefore,
        hour: settings.reminderHour,
      });
      // Switched off: an empty list, which cancels any roundups already scheduled.
      roundups = settings.monthlyRoundup ? roundupSchedule(data, today, now, settings.reminderHour) : [];
    } catch (reason) {
      setError(`Couldn't plan reminders (${errorText(reason)}).`);
      return;
    }
    Promise.all([scheduleReminders(schedule), scheduleRoundups(roundups)]).then(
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
  }, [status, data, settings, today, checkedAt]);

  const turnOn = useCallback(async () => {
    try {
      setStatus(await askForReminders());
      setError(null);
    } catch (reason) {
      setError(`Couldn't turn on reminders (${errorText(reason)}).`);
    }
  }, []);

  return { status, next, today, error, turnOn };
}