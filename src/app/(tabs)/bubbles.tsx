import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BubbleChart, BubbleLegend, BubbleMessage } from '@/components/bubble-chart';
import { ChoiceRow } from '@/components/choice-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSavedData } from '@/hooks/use-saved-data';
import { useSettings } from '@/hooks/use-settings';
import { useToday } from '@/hooks/use-today';
import { activeTheme, availableThemes, type BubbleThemeId, DEFAULT_BUBBLE_THEME } from '@/lib/bubble-themes';

export default function BubblesScreen() {
  const { state } = useSavedData();
  const settings = useSettings();
  const today = useToday();
  // The theme just tapped, shown straight away while it saves. Cleared once the latest tap's save is done.
  const [picked, setPicked] = useState<BubbleThemeId | null>(null);
  // Counts taps, so only the latest tap's save clears `picked` (an earlier save of the same theme doesn't).
  const latestTap = useRef(0);

  const saved = settings.state.status === 'ready' ? settings.state.settings.bubbleTheme : DEFAULT_BUBBLE_THEME;
  const bubbleTheme = activeTheme(picked ?? saved, today);
  const options = availableThemes(today).map((theme) => ({
    value: theme.id,
    label: theme.emoji === null ? theme.name : `${theme.emoji} ${theme.name}`,
  }));

  const choose = (id: BubbleThemeId) => {
    if (settings.state.status !== 'ready') {
      return;
    }
    const tap = latestTap.current + 1;
    latestTap.current = tap;
    setPicked(id);
    // Once the latest tap's save is done, show the saved theme: the new one, or after a failed save
    // the old one (saveError explains why). Saves from earlier taps change nothing on screen.
    settings.save({ ...settings.state.settings, bubbleTheme: id }).then(() => {
      if (latestTap.current === tap) {
        setPicked(null);
      }
    });
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <ThemedText type="subtitle">
              {bubbleTheme.emoji === null ? 'Bubbles' : `Bubbles ${bubbleTheme.emoji}`}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Bigger bubble, bigger monthly cost. Tap one for details.
            </ThemedText>
            <BubbleLegend bubbleTheme={bubbleTheme} />
          </View>
          {settings.state.status === 'ready' && (
            <View style={styles.picker}>
              <ChoiceRow label="Bubble theme" options={options} value={bubbleTheme.id} onChange={choose} />
              {settings.saveError !== null && (
                <ThemedText type="small" themeColor="error" accessibilityRole="alert">
                  {settings.saveError}
                </ThemedText>
              )}
            </View>
          )}
          {state.status === 'loading' && <BubbleMessage text="Loading…" />}
          {state.status === 'error' && <BubbleMessage text={state.message} />}
          {state.status === 'ready' && <BubbleChart data={state.data} bubbleTheme={bubbleTheme} />}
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
  header: {
    gap: Spacing.one,
  },
  picker: {
    gap: Spacing.two,
  },
});
