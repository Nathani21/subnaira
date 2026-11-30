import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChoiceRow } from '@/components/choice-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSettings } from '@/hooks/use-settings';
import {
    daysBeforeLabel,
    defaultSettings,
    hourLabel,
    REMINDER_DAY_OPTIONS,
    REMINDER_HOUR_OPTIONS,
    reminderTimingText,
    type Settings,
} from '@/lib/settings';

const DAY_CHOICES = REMINDER_DAY_OPTIONS.map((days) => ({ value: days, label: daysBeforeLabel(days) }));
const HOUR_CHOICES = REMINDER_HOUR_OPTIONS.map((hour) => ({ value: hour, label: hourLabel(hour) }));

export default function SettingsScreen() {
  const { state, save } = useSettings();
  // If saved settings can't be read, still show the choices (starting from the defaults): saving
  // a new choice replaces the bad settings, so the problem is fixable from here.
  const settings = state.status === 'ready' ? state.settings : defaultSettings();
  const change = (patch: Partial<Settings>) => save({ ...settings, ...patch });

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle">Settings</ThemedText>

          {state.status === 'error' && (
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText type="small" themeColor="error">
                {state.message} Choosing an option below saves fresh settings.
              </ThemedText>
            </ThemedView>
          )}

          {state.status !== 'loading' && (
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText type="smallBold">Renewal reminders</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                You’ll be reminded {reminderTimingText(settings)}.
              </ThemedText>

              <View style={styles.group}>
                <ThemedText type="small">Remind me</ThemedText>
                <ChoiceRow
                  label="Remind me"
                  options={DAY_CHOICES}
                  value={settings.reminderDaysBefore}
                  onChange={(reminderDaysBefore) => change({ reminderDaysBefore })}
                />
              </View>

              <View style={styles.group}>
                <ThemedText type="small">At</ThemedText>
                <ChoiceRow
                  label="Reminder time"
                  options={HOUR_CHOICES}
                  value={settings.reminderHour}
                  onChange={(reminderHour) => change({ reminderHour })}
                />
              </View>
            </ThemedView>
          )}

          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="smallBold">About</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Subnaira shows every subscription you pay in Naira, including dollar ones at your exchange rate.
              Everything stays on this phone: no account, no server.
            </ThemedText>
          </ThemedView>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.three,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.two,
  },
  group: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});