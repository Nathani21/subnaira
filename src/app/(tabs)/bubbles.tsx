import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { BubbleChart, BubbleLegend, BubbleMessage } from '@/components/bubble-chart';
import { ShareCard } from '@/components/share-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSavedData } from '@/hooks/use-saved-data';
import { useShareBubbles } from '@/hooks/use-share-bubbles';

export default function BubblesScreen() {
  const { state } = useSavedData();
  const { image, cardRef, sharing, error, share } = useShareBubbles(state.status === 'ready' ? state.data : null);

  return (
    <ThemedView style={styles.container}>
      {/* The picture to share: drawn for real, just off the edge of the screen, so it's ready to be
          captured. Outside the scroll view, which may skip drawing what isn't in sight. */}
      {image !== null && (
        <View style={styles.offScreen} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
          <ShareCard ref={cardRef} image={image} />
        </View>
      )}
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <ThemedText type="subtitle">Bubbles</ThemedText>
              {image !== null && (
                <AppButton
                  label="Share"
                  accessibilityLabel="Share your bubbles as a picture, without amounts"
                  disabled={sharing}
                  onPress={() => void share()}
                />
              )}
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              Bigger bubble, bigger monthly cost. Tap one for details.
            </ThemedText>
            <BubbleLegend />
            {error !== null && (
              <ThemedText type="small" themeColor="error" accessibilityRole="alert">
                {error}
              </ThemedText>
            )}
          </View>
          {state.status === 'loading' && <BubbleMessage text="Loading…" />}
          {state.status === 'error' && <BubbleMessage text={state.message} />}
          {state.status === 'ready' && <BubbleChart data={state.data} />}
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  offScreen: {
    position: 'absolute',
    top: 0,
    left: -5000,
  },
});