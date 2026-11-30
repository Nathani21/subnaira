import { StyleSheet } from 'react-native';

import { AppButton } from '@/components/app-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { ReminderStatus } from '@/data/notifications';
import type { IsoDate } from '@/lib/dates';
import { friendlyDate } from '@/lib/display';
import type { ScheduledReminder } from '@/lib/reminders';
import { defaultSettings, reminderTimingText, type Settings } from '@/lib/settings';

/** Shows whether renewal reminders are on, the next one, and a button to turn them on. */
export function ReminderCard({
  status,
  next,
  today,
  settings,
  error,
  onTurnOn,
}: {
  status: ReminderStatus | 'checking';
  next: ScheduledReminder | null;
  today: IsoDate;
  /** When reminders come; the defaults are described while settings are loading. */
  settings: Settings | null;
  error: string | null;
  onTurnOn: () => void;
}) {
  if (status === 'checking') {
    return null;
  }
  const timing = settings ?? defaultSettings();
  const time = `${timing.reminderHour}:00`;
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="small" themeColor="textSecondary">
        Renewal reminders
      </ThemedText>
      {status === 'on' && (
        <>
          <ThemedText>On: {reminderTimingText(timing)}.</ThemedText>
          {next === null ? (
            <ThemedText type="small" themeColor="textSecondary">
              Nothing coming up yet.
            </ThemedText>
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              Next reminder: {friendlyDate(next.date, today)} at {time}, “{next.title}”.
            </ThemedText>
          )}
        </>
      )}
      {status === 'off' && (
        <>
          <ThemedText>Get a reminder {reminderTimingText(timing)}.</ThemedText>
          <AppButton label="Turn on reminders" onPress={onTurnOn} variant="primary" />
        </>
      )}
      {status === 'blocked' && (
        <ThemedText>Notifications are blocked for this app. Turn them on in your phone&apos;s Settings.</ThemedText>
      )}
      {status === 'unavailable' && <ThemedText>Reminders work in the phone app, not on the web.</ThemedText>}
      {error !== null && (
        <ThemedText type="small" themeColor="error">
          {error}
        </ThemedText>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.two,
  },
});