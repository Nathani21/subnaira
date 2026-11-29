import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SubscriptionForm } from '@/components/subscription-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSavedData } from '@/hooks/use-saved-data';
import { useToday } from '@/hooks/use-today';
import { upsertSubscription } from '@/lib/forms';
import { emptyDraft, newSubscriptionId } from '@/lib/new-subscription';

export default function AddSubscriptionScreen() {
  const { state, save } = useSavedData();
  const today = useToday();
  const router = useRouter();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {state.status === 'loading' && <ThemedText themeColor="textSecondary">Loading…</ThemedText>}
          {state.status === 'error' && <ThemedText themeColor="error">{state.message}</ThemedText>}
          {state.status === 'ready' && (
            <SubscriptionForm
              initial={emptyDraft(today)}
              makeId={() =>
                newSubscriptionId(
                  state.data.subscriptions.map((item) => item.id),
                  Date.now(),
                  Math.random,
                )
              }
              onSave={async (subscription) => {
                // Only close when the save worked; otherwise this screen shows the error.
                if (await save(upsertSubscription(state.data, subscription))) {
                  router.back();
                }
              }}
              onCancel={() => router.back()}
            />
          )}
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
    padding: Spacing.four,
    gap: Spacing.three,
  },
});