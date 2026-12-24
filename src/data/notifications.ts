import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { isReminderData, reminderIdentifier } from '@/lib/notification-kinds';
import type { ScheduledReminder } from '@/lib/reminders';
import { isRoundupIdentifier, type ScheduledRoundup } from '@/lib/roundup';
import { isCatchUpIdentifier, type TrialCatchUp } from '@/lib/trial-catch-up';

/** Whether the app may show reminders on this phone. */
export type ReminderStatus = 'on' | 'off' | 'blocked' | 'unavailable';

const CHANNEL_ID = 'reminders';

// Set once the channel exists; until then (or if creating it fails) Android uses Expo's default channel.
let channelId: string | undefined;
let setUp: Promise<void> | null = null;

/** Sets how notifications appear, and (Android) creates the reminders channel. Runs once. */
function setUpOnce(): Promise<void> {
  if (setUp === null) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    setUp = (async () => {
      if (Platform.OS !== 'android') {
        return;
      }
      try {
        // Same fields as Expo's own example (the shorter version failed in Expo Go).
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Renewal reminders',
          importance: Notifications.AndroidImportance.DEFAULT,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#15803d',
        });
        channelId = CHANNEL_ID;
      } catch (error) {
        // Reminders still work without our own channel: Android falls back to Expo's default one.
        console.warn(`Couldn't create the reminders channel (${error instanceof Error ? error.message : error}).`);
      }
    })();
  }
  return setUp;
}

function toStatus(permissions: Notifications.NotificationPermissionsStatus): ReminderStatus {
  if (permissions.granted || permissions.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return 'on';
  }
  return permissions.canAskAgain ? 'off' : 'blocked';
}

/** Checks, without asking, whether reminders can be shown. */
export async function getReminderStatus(): Promise<ReminderStatus> {
  if (Platform.OS === 'web') {
    return 'unavailable';
  }
  await setUpOnce();
  return toStatus(await Notifications.getPermissionsAsync());
}

/** Asks the user to allow notifications. */
export async function askForReminders(): Promise<ReminderStatus> {
  if (Platform.OS === 'web') {
    return 'unavailable';
  }
  // Android 13+ only shows the permission prompt once a channel exists, so set up first.
  await setUpOnce();
  return toStatus(await Notifications.requestPermissionsAsync());
}

/** Cancels every scheduled notification that `matches` picks, and leaves the rest alone. */
async function cancelWhere(matches: (request: Notifications.NotificationRequest) => boolean): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of scheduled) {
    if (matches(request)) {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  }
}

/** One notification to schedule, whatever its kind. */
interface Planned {
  identifier: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  at: Date;
}

/** Some notifications couldn't be scheduled; `failed` holds their identifiers. The rest were. */
export class ScheduleError extends Error {
  readonly failed: readonly string[];

  constructor(message: string, failed: readonly string[]) {
    super(message);
    this.name = 'ScheduleError';
    this.failed = failed;
  }
}

/**
 * Schedules each notification on its own, so one failure doesn't stop the rest.
 *
 * @throws ScheduleError saying which failed, after trying them all.
 */
async function scheduleEach(planned: readonly Planned[], what: string): Promise<void> {
  const failed: string[] = [];
  let firstError: unknown;
  for (const item of planned) {
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: item.identifier,
        content: { title: item.title, body: item.body, data: item.data },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.at,
          ...(channelId === undefined ? {} : { channelId }),
        },
      });
    } catch (error) {
      if (failed.length === 0) {
        firstError = error;
      }
      failed.push(item.identifier);
    }
  }
  if (failed.length > 0) {
    const first = firstError instanceof Error ? firstError.message : String(firstError);
    throw new ScheduleError(`${failed.length} of ${planned.length} ${what} couldn't be scheduled: ${first}`, failed);
  }
}

// Every sync waits for the one before, so two can never mix their cancels and schedules,
// whether they are reminders or roundups.
let queue: Promise<void> = Promise.resolve();

function enqueue(task: () => Promise<void>): Promise<void> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

/**
 * Replaces every scheduled reminder with `reminders`. Other kinds of notification are left alone.
 * Also finds reminders scheduled before they had names (they carry a `subscriptionId` too).
 *
 * @param reminders - From `reminderSchedule`; all in the future.
 */
export function scheduleReminders(reminders: readonly ScheduledReminder[]): Promise<void> {
  return enqueue(async () => {
    await setUpOnce();
    await cancelWhere((request) => isReminderData(request.content.data));
    await scheduleEach(
      reminders.map((reminder) => ({
        identifier: reminderIdentifier(reminder),
        title: reminder.title,
        body: reminder.body,
        data: { subscriptionId: reminder.subscriptionId },
        at: reminder.at,
      })),
      'reminders',
    );
  });
}

/**
 * Replaces every scheduled monthly roundup with `roundups`; an empty list just cancels them (the
 * switch is off). Reminders are left alone.
 *
 * @param roundups - From `roundupSchedule`; all in the future.
 */
export function scheduleRoundups(roundups: readonly ScheduledRoundup[]): Promise<void> {
  return enqueue(async () => {
    await setUpOnce();
    await cancelWhere((request) => isRoundupIdentifier(request.identifier));
    await scheduleEach(
      roundups.map((roundup) => ({
        identifier: roundup.identifier,
        title: roundup.title,
        body: roundup.body,
        data: { kind: 'roundup' },
        at: roundup.at,
      })),
      'roundups',
    );
  });
}

/**
 * Schedules catch-up reminders for late free trials, and cancels any whose trial is gone. Catch-ups
 * already waiting for other trials are left alone, as are reminders and roundups.
 *
 * @param catchUps - From `trialCatchUps`; all in the future.
 * @param allowed - From `catchUpIdentifiers`: the names that may stay scheduled.
 * @throws ScheduleError if some couldn't be scheduled; the others were.
 */
export function scheduleCatchUps(catchUps: readonly TrialCatchUp[], allowed: readonly string[]): Promise<void> {
  return enqueue(async () => {
    await setUpOnce();
    await cancelWhere(({ identifier }) => isCatchUpIdentifier(identifier) && !allowed.includes(identifier));
    await scheduleEach(
      // No `subscriptionId` in the data: that would mark it as a normal reminder, cancelled on every re-plan.
      catchUps.map((catchUp) => ({ ...catchUp, data: { kind: 'trial-catch-up' } })),
      'trial reminders',
    );
  });
}
