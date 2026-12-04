import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { isReminderData, reminderIdentifier } from '@/lib/notification-kinds';
import type { ScheduledReminder } from '@/lib/reminders';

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

/**
 * Cancels every scheduled renewal reminder and nothing else, so other kinds of notification survive
 * a re-plan. Also finds reminders scheduled before they had names (they carry a `subscriptionId` too).
 */
async function cancelReminders(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of scheduled) {
    if (isReminderData(request.content.data)) {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  }
}

// Each sync waits for the one before, so two can never mix their cancels and schedules.
let queue: Promise<void> = Promise.resolve();

/**
 * Replaces every scheduled reminder with `reminders`. Other kinds of notification are left alone.
 *
 * @param reminders - From `reminderSchedule`; all in the future.
 */
export function scheduleReminders(reminders: readonly ScheduledReminder[]): Promise<void> {
  const run = queue.then(async () => {
    await setUpOnce();
    await cancelReminders();
    // Each reminder is scheduled on its own, so one failure doesn't stop the rest.
    const failures: unknown[] = [];
    for (const reminder of reminders) {
      try {
        await Notifications.scheduleNotificationAsync({
          identifier: reminderIdentifier(reminder),
          content: {
            title: reminder.title,
            body: reminder.body,
            data: { subscriptionId: reminder.subscriptionId },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.at,
            ...(channelId === undefined ? {} : { channelId }),
          },
        });
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length > 0) {
      const first = failures[0] instanceof Error ? failures[0].message : String(failures[0]);
      throw new Error(`${failures.length} of ${reminders.length} reminders couldn't be scheduled: ${first}`);
    }
  });
  queue = run.catch(() => undefined);
  return run;
}