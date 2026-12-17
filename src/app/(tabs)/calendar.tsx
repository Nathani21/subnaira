import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { MonogramBadge } from '@/components/monogram-badge';
import { MonthCalendar } from '@/components/month-calendar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSavedData } from '@/hooks/use-saved-data';
import { useToday } from '@/hooks/use-today';
import { type CalendarEntry, type CalendarMonth, calendarEntries, monthOf, shiftMonth } from '@/lib/calendar';
import type { IsoDate } from '@/lib/dates';
import { displayAmount, friendlyDate } from '@/lib/display';
import { cycleLabel } from '@/lib/labels';

export default function CalendarScreen() {
  const { state } = useSavedData();
  const today = useToday();
  const [month, setMonth] = useState<CalendarMonth>(() => monthOf(today));
  const [selected, setSelected] = useState<IsoDate | null>(today);

  const data = state.status === 'ready' ? state.data : null;
  const entries = useMemo(() => (data === null ? {} : calendarEntries(data, month)), [data, month]);

  const current = monthOf(today);
  const showingThisMonth = month.year === current.year && month.month === current.month;

  const changeMonth = (by: number) => {
    setMonth(shiftMonth(month, by));
    setSelected(null);
  };
  const goToToday = () => {
    setMonth(current);
    setSelected(today);
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.titleRow}>
            <ThemedText type="subtitle">Calendar</ThemedText>
            {!showingThisMonth && <AppButton label="Today" onPress={goToToday} />}
          </View>

          {state.status === 'loading' && <ThemedText themeColor="textSecondary">Loading…</ThemedText>}
          {state.status === 'error' && (
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText type="smallBold">Something went wrong</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {state.message}
              </ThemedText>
            </ThemedView>
          )}

          {state.status === 'ready' && (
            <>
              <ThemedView type="backgroundElement" style={styles.card}>
                <MonthCalendar
                  month={month}
                  entries={entries}
                  today={today}
                  selected={selected}
                  onSelect={setSelected}
                  onChangeMonth={changeMonth}
                />
              </ThemedView>

              <ThemedView type="backgroundElement" style={styles.card}>
                {selected === null ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    Tap a day to see what’s due.
                  </ThemedText>
                ) : (
                  <DayList day={selected} today={today} entries={entries[selected] ?? []} />
                )}
              </ThemedView>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function DayList({ day, today, entries }: { day: IsoDate; today: IsoDate; entries: CalendarEntry[] }) {
  return (
    <View style={styles.dayList}>
      <ThemedText type="smallBold">{day === today ? `Today, ${friendlyDate(day, today)}` : friendlyDate(day, today)}</ThemedText>
      {entries.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          Nothing due.
        </ThemedText>
      )}
      {entries.map(({ subscription, kind }) => (
        <Link key={subscription.id} href={{ pathname: '/subscription', params: { id: subscription.id } }} asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${subscription.name}`}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <View style={styles.entry}>
              <MonogramBadge name={subscription.name} currency={subscription.currency} size={32} />
              <View style={styles.entrySide}>
                <ThemedText>{subscription.name}</ThemedText>
                {kind === 'trialEnd' && (
                  <ThemedText type="small" themeColor="error">
                    Free trial ends · first payment
                  </ThemedText>
                )}
              </View>
              <ThemedText>
                {displayAmount(subscription.amount, subscription.currency)} {cycleLabel(subscription.cycle)}
              </ThemedText>
              <ThemedText themeColor="textSecondary">›</ThemedText>
            </View>
          </Pressable>
        </Link>
      ))}
    </View>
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  card: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.two,
  },
  dayList: {
    gap: Spacing.two,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  entrySide: {
    flex: 1,
    gap: Spacing.half,
  },
});