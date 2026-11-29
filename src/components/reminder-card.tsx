import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { ReminderStatus } from '@/data/notifications';
import { useTheme } from '@/hooks/use-theme';
import { REMINDER_HOUR, type ScheduledReminder } from '@/lib/reminders';

/** Shows whether renewal reminders are on, the next one, and a button to turn them on. */
export function ReminderCard({
  status,
  next,
  error,
  onTurnOn,
}: {
  status: ReminderStatus | 'checking';
  next: ScheduledReminder | null;
  error: string | null;
  onTurnOn: () => void;
}) {
  const theme = useTheme();
  if (status === 'checking') {
    return null;
  }
  const time = `${REMINDER_HOUR}:00`;
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="small" themeColor="textSecondary">
        Renewal reminders
      </ThemedText>
      {status === 'on' && (
        <>
          <ThemedText>On: the day before each charge, at {time}.</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {next === null ? 'Nothing coming up yet.' : `Next: ${next.title}, on ${next.date} at ${time}.`}
          </ThemedText>
        </>
      )}
      {status === 'off' && (
        <>
          <ThemedText>Get a reminder the day before each charge, at {time}.</ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={onTurnOn}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.backgroundSelected, opacity: pressed ? 0.7 : 1 },
            ]}>
            <ThemedText type="smallBold">Turn on reminders</ThemedText>
          </Pressable>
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
  button: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.four,
    marginTop: Spacing.one,
  },
});