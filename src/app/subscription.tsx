import { useNavigation, useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SubscriptionForm } from '@/components/subscription-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { saveData } from '@/data/storage';
import { useSavedData } from '@/hooks/use-saved-data';
import { useToday } from '@/hooks/use-today';
import { upsertSubscription } from '@/lib/forms';
import { emptyDraft, newIdFor } from '@/lib/new-subscription';

export default function AddSubscriptionScreen() {
  const { state } = useSavedData();
  const today = useToday();
  const router = useRouter();
  const navigation = useNavigation();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <KeyboardAwareScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          bottomOffset={Spacing.five}>
          {state.status === 'loading' && <ThemedText themeColor="textSecondary">Loading…</ThemedText>}
          {state.status === 'error' && <ThemedText themeColor="error">{state.message}</ThemedText>}
          {state.status === 'ready' && (
            <SubscriptionForm
              initial={emptyDraft(today)}
              makeId={() => newIdFor(state.data, Date.now(), Math.random)}
              onSave={async (subscription) => {
                try {
                  await saveData(upsertSubscription(state.data, subscription));
                } catch (error) {
                  const detail = error instanceof Error ? error.message : 'unknown error';
                  return `Couldn't save (${detail}). Everything you typed is still here, so you can try again.`;
                }
                // Only close if this screen is still showing: the user may have left while it was saving.
                if (navigation.isFocused()) {
                  router.back();
                }
                return null;
              }}
              onCancel={() => router.back()}
            />
          )}
        </KeyboardAwareScrollView>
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