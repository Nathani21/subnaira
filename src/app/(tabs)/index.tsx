import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { MonogramBadge } from '@/components/monogram-badge';
import { RateCard } from '@/components/rate-card';
import { ReminderCard } from '@/components/reminder-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useReminders } from '@/hooks/use-reminders';
import { useSavedData } from '@/hooks/use-saved-data';
import { useSettings } from '@/hooks/use-settings';
import { useToday } from '@/hooks/use-today';
import { demoData } from '@/lib/demo';
import { displayAmount, displayNaira } from '@/lib/display';
import { setExchangeRate } from '@/lib/forms';
import { chargeLabel, cycleLabel } from '@/lib/labels';
import type { SavedData } from '@/lib/subscriptions';
import { type Summary, summarize } from '@/lib/summary';
import { freeTrialLabel } from '@/lib/trials';

export default function HomeScreen() {
  const { state, save, saveError } = useSavedData();
  const router = useRouter();
  const settings = useSettings();
  const currentSettings = settings.state.status === 'ready' ? settings.state.settings : null;
  // Planned app-wide (see RemindersProvider); Home only shows the result.
  const reminders = useReminders();
  const { recheck } = reminders;

  // Coming back to Home re-checks, so "Next reminder" never shows one whose time has passed.
  useFocusEffect(
    useCallback(() => {
      recheck();
    }, [recheck]),
  );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <ThemedText type="subtitle">Subscriptions</ThemedText>
            <AppButton
              label="+ Add"
              accessibilityLabel="Add a subscription"
              onPress={() => router.push('/subscription')}
              variant="primary"
            />
          </View>
          {state.status === 'loading' && <ThemedText themeColor="textSecondary">Loading…</ThemedText>}
          {state.status === 'error' && <Problem message={state.message} />}
          {saveError !== null && <Problem message={saveError} />}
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
              today={reminders.today}
              settings={currentSettings}
              error={settings.state.status === 'error' ? settings.state.message : reminders.error}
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
  onSaveRate: (rateKoboPerDollar: number) => Promise<string | null>;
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
        <ThemedText type="subtitle">{displayNaira(summary.totalMonthlyKobo)}</ThemedText>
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
                <MonogramBadge name={subscription.name} currency={subscription.currency} />
                {/* Two separate lines, so a long name never narrows the line below it, or the other way round. */}
                <View style={styles.rowBody}>
                  <View style={styles.rowLine}>
                    <ThemedText style={styles.lineStart}>{subscription.name}</ThemedText>
                    <ThemedText style={styles.lineEnd}>
                      {displayAmount(subscription.amount, subscription.currency)} {cycleLabel(subscription.cycle)}
                    </ThemedText>
                  </View>
                  <View style={styles.rowLine}>
                    <ThemedText type="small" themeColor="textSecondary" style={styles.lineStart}>
                      {freeTrialLabel(subscription, today) ?? chargeLabel(row.daysUntil)}
                    </ThemedText>
                    {showMonthly && row.monthlyKobo !== null && (
                      <ThemedText type="small" themeColor="textSecondary" style={styles.lineEnd}>
                        ≈ {displayNaira(row.monthlyKobo)} a month
                      </ThemedText>
                    )}
                  </View>
                </View>
                <ThemedText themeColor="textSecondary" style={styles.chevron}>
                  ›
                </ThemedText>
              </ThemedView>
            </Pressable>
          </Link>
        );
      })}
    </>
  );
}

function EmptyState({ onTryDemo }: { onTryDemo: () => void }) {
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText>No subscriptions yet.</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Tap + Add to add your first one, or load some examples to see how it works.
      </ThemedText>
      <AppButton label="Try demo subscriptions" onPress={onTryDemo} />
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
  card: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.three,
  },
  rowBody: {
    flex: 1,
    gap: Spacing.half,
  },
  rowLine: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  // Takes the space the price leaves, so a long name wraps instead of squeezing the price.
  lineStart: {
    flex: 1,
  },
  // Keeps its natural width. The limit leaves room for the name beside a very long price.
  lineEnd: {
    flexShrink: 0,
    maxWidth: '70%',
    textAlign: 'right',
  },
  chevron: {
    alignSelf: 'center',
    fontSize: 24,
    lineHeight: 28,
  },
});
