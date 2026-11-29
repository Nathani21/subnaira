import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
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
import { draftFromSubscription, findSubscription } from '@/lib/drafts';
import { removeSubscription, upsertSubscription } from '@/lib/forms';
import { emptyDraft, newIdFor } from '@/lib/new-subscription';
import type { SavedData } from '@/lib/subscriptions';

/** Add screen (no `id`), or edit screen when opened with `?id=…`. */
export default function SubscriptionScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state } = useSavedData();
  const today = useToday();
  const router = useRouter();
  const navigation = useNavigation();
  const editing = id !== undefined;

  // Writes the change; on success closes this screen, but only if it is still the one showing
  // (the user may have left while it was saving). Returns a message if it failed.
  const write = async (data: SavedData, action: string): Promise<string | null> => {
    try {
      await saveData(data);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'unknown error';
      return `Couldn't ${action} (${detail}). Nothing was lost, so you can try again.`;
    }
    if (navigation.isFocused()) {
      router.back();
    }
    return null;
  };

  let body;
  if (state.status === 'loading') {
    body = <ThemedText themeColor="textSecondary">Loading…</ThemedText>;
  } else if (state.status === 'error') {
    body = <ThemedText themeColor="error">{state.message}</ThemedText>;
  } else if (!editing) {
    body = (
      <SubscriptionForm
        initial={emptyDraft(today)}
        makeId={() => newIdFor(state.data, Date.now(), Math.random)}
        onSave={(subscription) => write(upsertSubscription(state.data, subscription), 'save')}
        onCancel={() => router.back()}
      />
    );
  } else {
    const existing = findSubscription(state.data, id);
    body =
      existing === null ? (
        <ThemedText themeColor="textSecondary">This subscription doesn't exist any more.</ThemedText>
      ) : (
        <SubscriptionForm
          key={existing.id}
          initial={draftFromSubscription(existing)}
          makeId={() => existing.id}
          onSave={(subscription) => write(upsertSubscription(state.data, subscription), 'save')}
          onCancel={() => router.back()}
          onDelete={() => write(removeSubscription(state.data, existing.id), 'delete')}
        />
      );
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: editing ? 'Edit subscription' : 'Add subscription' }} />
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <KeyboardAwareScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          bottomOffset={Spacing.five}>
          {body}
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