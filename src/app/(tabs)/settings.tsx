import { openBrowserAsync } from 'expo-web-browser';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { ChoiceRow } from '@/components/choice-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import {
    daysBeforeLabel,
    defaultSettings,
    hourLabel,
    REMINDER_DAY_OPTIONS,
    REMINDER_HOUR_OPTIONS,
    reminderTimingText,
    type Settings,
} from '@/lib/settings';

/** The policy is PRIVACY.md in this repo; the Play Store listing links to the same page. */
const PRIVACY_POLICY_URL = 'https://github.com/Nathani21/subnaira/blob/main/PRIVACY.md';

const DAY_CHOICES = REMINDER_DAY_OPTIONS.map((days) => ({ value: days, label: daysBeforeLabel(days) }));
const HOUR_CHOICES = REMINDER_HOUR_OPTIONS.map((hour) => ({ value: hour, label: hourLabel(hour) }));

export default function SettingsScreen() {
  const theme = useTheme();
  const { state, update, saveError } = useSettings();
  // Choices tapped here, shown straight away while they save. Only the changed fields are kept and
  // saved, so a setting changed on another screen would never be overwritten from here.
  const [pending, setPending] = useState<Partial<Settings>>({});
  // Counts taps, so only the latest tap's save clears `pending`.
  const latestTap = useRef(0);
  // If saved settings can't be read, the defaults are shown and choosing an option saves fresh
  // settings, so the problem is fixable from here.
  const saved = state.status === 'ready' ? state.settings : defaultSettings();
  const settings = { ...saved, ...pending };
  const change = (patch: Partial<Settings>) => {
    const tap = latestTap.current + 1;
    latestTap.current = tap;
    setPending((current) => ({ ...current, ...patch }));
    // Once the latest tap's save is done, show what's saved. After a failed save that is the old
    // settings, which reminders keep using; saveError says so.
    void update(patch).then(() => {
      if (latestTap.current === tap) {
        setPending({});
      }
    });
  };
  const ready = state.status !== 'loading';

  const [policyFailed, setPolicyFailed] = useState(false);
  const openPolicy = () => {
    setPolicyFailed(false);
    openBrowserAsync(PRIVACY_POLICY_URL).catch(() => setPolicyFailed(true));
  };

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

          {saveError !== null && (
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText type="small" themeColor="error" accessibilityRole="alert">
                {saveError} Reminders keep using your last saved settings. Choose again to retry.
              </ThemedText>
            </ThemedView>
          )}

          {ready && (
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

          {ready && (
            <ThemedView type="backgroundElement" style={styles.card}>
              <View style={styles.switchRow}>
                <View style={styles.switchText}>
                  <ThemedText type="smallBold">Monthly roundup</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    On the last day of each month at {hourLabel(settings.reminderHour)}: what you paid, plus one
                    cheeky line.
                  </ThemedText>
                </View>
                <Switch
                  value={settings.monthlyRoundup}
                  onValueChange={(monthlyRoundup) => change({ monthlyRoundup })}
                  trackColor={{ true: theme.accent }}
                  accessibilityLabel="Monthly roundup"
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
            <AppButton label="Privacy policy" onPress={openPolicy} />
            {policyFailed && (
              <ThemedText type="small" themeColor="error" accessibilityRole="alert">
                Couldn’t open the page. You can read it at {PRIVACY_POLICY_URL}
              </ThemedText>
            )}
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  switchText: {
    flexShrink: 1,
    gap: Spacing.half,
  },
});