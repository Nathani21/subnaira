import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SubscriptionForm } from '@/components/subscription-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSavedData } from '@/hooks/use-saved-data';
import { useToday } from '@/hooks/use-today';
import { draftFromSubscription, findSubscription } from '@/lib/drafts';
import { removeSubscription, upsertSubscription } from '@/lib/forms';
import { emptyDraft, newIdFor } from '@/lib/new-subscription';
import type { SavedData } from '@/lib/subscriptions';

/** Add screen (no `id`), or edit screen when opened with `?id=…`. */
export default function SubscriptionScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, save } = useSavedData();
  const today = useToday();
  const router = useRouter();
  const navigation = useNavigation();
  const editing = id !== undefined;
  // True once a save or delete worked and the screen is closing.
  const [closing, setClosing] = useState(false);

  // Saves through the shared data, so every screen and the reminders see the change straight away.
  // On success closes this screen, but only if it is still the one showing (the user may have left
  // while it was saving). Returns a message if it failed; the form then stays open, nothing lost.
  const write = async (data: SavedData): Promise<string | null> => {
    const problem = await save(data);
    if (problem !== null) {
      return `${problem} Nothing was lost, so you can try again.`;
    }
    setClosing(true);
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
        onSave={(subscription) => write(upsertSubscription(state.data, subscription))}
        onCancel={() => router.back()}
      />
    );
  } else {
    const existing = findSubscription(state.data, id);
    if (existing !== null) {
      body = (
        <SubscriptionForm
          key={existing.id}
          initial={draftFromSubscription(existing)}
          makeId={() => existing.id}
          onSave={(subscription) => write(upsertSubscription(state.data, subscription))}
          onCancel={() => router.back()}
          onDelete={() => write(removeSubscription(state.data, existing.id))}
        />
      );
    } else if (!closing) {
      // While closing after a delete it's gone from the shared data; show nothing rather than this.
      body = <ThemedText themeColor="textSecondary">This subscription doesn't exist any more.</ThemedText>;
    }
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