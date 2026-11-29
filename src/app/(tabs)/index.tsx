import { Link } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RateCard } from '@/components/rate-card';
import { ReminderCard } from '@/components/reminder-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useReminders } from '@/hooks/use-reminders';
import { useSavedData } from '@/hooks/use-saved-data';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { demoData } from '@/lib/demo';
import { setExchangeRate } from '@/lib/forms';
import { chargeLabel, cycleLabel, formatAmount } from '@/lib/labels';
import { formatNaira } from '@/lib/money';
import type { SavedData } from '@/lib/subscriptions';
import { type Summary, summarize } from '@/lib/summary';

export default function HomeScreen() {
  const { state, save } = useSavedData();
  const theme = useTheme();
  const reminders = useReminders(state.status === 'ready' ? state.data : null);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <ThemedText type="subtitle">Subscriptions</ThemedText>
            <Link href="/subscription" asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add a subscription"
                style={({ pressed }) => [
                  styles.headerButton,
                  { backgroundColor: theme.backgroundSelected, opacity: pressed ? 0.7 : 1 },
                ]}>
                <ThemedText type="smallBold">+ Add</ThemedText>
              </Pressable>
            </Link>
          </View>
          {state.status === 'loading' && <ThemedText themeColor="textSecondary">Loading…</ThemedText>}
          {state.status === 'error' && <Problem message={state.message} />}
          {state.status === 'ready' && (
            <Overview
              data={state.data}
              onTryDemo={() => save(demoData())}
              onSaveRate={(rate) => save(setExchangeRate(state.data, rate))}
            />
          )}
          {state.status === 'ready' && (
            <ReminderCard
              status={reminders.status}
              next={reminders.next}
              error={reminders.error}
              onTurnOn={reminders.turnOn}
            />
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function Overview({
  data,
  onTryDemo,
  onSaveRate,
}: {
  data: SavedData;
  onTryDemo: () => void;
  onSaveRate: (rateKoboPerDollar: number) => void;
}) {
  const today = useToday();
  const result = useMemo((): { summary: Summary } | { error: string } => {
    try {
      return { summary: summarize(data, today) };
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'unknown error';
      return { error: `Couldn't work out your totals (${detail}).` };
    }
  }, [data, today]);

  // Shown in every state, including errors: a bad rate must always be fixable from here.
  const rateCard = <RateCard rateKoboPerDollar={data.rateKoboPerDollar} onSave={onSaveRate} />;
  if ('error' in result) {
    return (
      <>
        <Problem message={result.error} />
        {rateCard}
      </>
    );
  }
  const { summary } = result;
  if (summary.rows.length === 0) {
    return (
      <>
        <EmptyState onTryDemo={onTryDemo} />
        {rateCard}
      </>
    );
  }
  const leftOut = summary.excludedCount;

  return (
    <>
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          Every month
        </ThemedText>
        <ThemedText type="subtitle">{formatNaira(summary.totalMonthlyKobo)}</ThemedText>
        {summary.missingRate && (
          <ThemedText type="small" themeColor="textSecondary">
            Not counting {leftOut} dollar {leftOut === 1 ? 'subscription' : 'subscriptions'}. Add an exchange
            rate to include {leftOut === 1 ? 'it' : 'them'}.
          </ThemedText>
        )}
      </ThemedView>

      {rateCard}

      {summary.rows.map((row) => {
        const { subscription } = row;
        const showMonthly =
          row.monthlyKobo !== null && (subscription.currency === 'USD' || subscription.cycle !== 'monthly');
        return (
          <Link key={subscription.id} href={{ pathname: '/subscription', params: { id: subscription.id } }} asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Edit ${subscription.name}`}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              <ThemedView type="backgroundElement" style={styles.row}>
                <View style={styles.rowSide}>
                  <ThemedText>{subscription.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {chargeLabel(row.daysUntil)}
                  </ThemedText>
                </View>
                <View style={[styles.rowSide, styles.rowRight]}>
                  <ThemedText>
                    {formatAmount(subscription.amount, subscription.currency)} {cycleLabel(subscription.cycle)}
                  </ThemedText>
                  {showMonthly && row.monthlyKobo !== null && (
                    <ThemedText type="small" themeColor="textSecondary">
                      ≈ {formatNaira(row.monthlyKobo)} a month
                    </ThemedText>
                  )}
                </View>
              </ThemedView>
            </Pressable>
          </Link>
        );
      })}
    </>
  );
}

function EmptyState({ onTryDemo }: { onTryDemo: () => void }) {
  const theme = useTheme();
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText>No subscriptions yet.</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Tap + Add to add your first one, or load some examples to see how it works.
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        onPress={onTryDemo}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.backgroundSelected, opacity: pressed ? 0.7 : 1 },
        ]}>
        <ThemedText type="smallBold">Try demo subscriptions</ThemedText>
      </Pressable>
    </ThemedView>
  );
}

function Problem({ message }: { message: string }) {
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="smallBold">Something went wrong</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {message}
      </ThemedText>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  headerButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.four,
  },
  card: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.three,
  },
  rowSide: {
    flexShrink: 1,
    gap: Spacing.half,
  },
  rowRight: {
    alignItems: 'flex-end',
  },
  button: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.four,
    marginTop: Spacing.one,
  },
});