import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { displayNaira } from '@/lib/display';
import { amountToText } from '@/lib/drafts';
import { parseRate } from '@/lib/forms';

/** Shows the ₦/$ rate used for dollar subscriptions, and lets the user set or change it. */
export function RateCard({
  rateKoboPerDollar,
  onSave,
}: {
  rateKoboPerDollar: number | null;
  /** Saves the rate. Resolves to null when it worked, or a message when it failed. */
  onSave: (rateKoboPerDollar: number) => Promise<string | null>;
}) {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const startEditing = () => {
    // Plain digits ("1500"), so the number is easy to edit.
    setText(rateKoboPerDollar === null ? '' : amountToText(rateKoboPerDollar));
    setError(null);
    setEditing(true);
  };

  const submit = async () => {
    if (saving) {
      return;
    }
    const parsed = parseRate(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setSaving(true);
    try {
      const problem = await onSave(parsed.value);
      if (problem === null) {
        setEditing(false);
      } else {
        // The typed rate stays in the box, so tapping Save again retries.
        setError(problem);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="small" themeColor="textSecondary">
        Exchange rate for dollar subscriptions
      </ThemedText>
      {editing ? (
        <>
          <View style={styles.row}>
            <TextInput
              value={text}
              onChangeText={(value) => {
                setText(value);
                setError(null);
              }}
              onSubmitEditing={submit}
              keyboardType="decimal-pad"
              placeholder="1,550.50"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel="Naira per dollar"
              autoFocus
              // Locked while saving, so nothing typed now can be lost when the editor closes.
              editable={!saving}
              style={[
                styles.input,
                { color: theme.text, borderColor: error === null ? theme.backgroundSelected : theme.error },
              ]}
            />
            <ThemedText themeColor="textSecondary">per $1</ThemedText>
          </View>
          {error !== null && (
            <ThemedText type="small" themeColor="error" accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          <View style={styles.row}>
            <AppButton label={saving ? 'Saving…' : 'Save'} onPress={submit} disabled={saving} variant="primary" />
            <AppButton label="Cancel" onPress={() => setEditing(false)} disabled={saving} />
          </View>
        </>
      ) : (
        <View style={[styles.row, styles.spread]}>
          <ThemedText>
            {rateKoboPerDollar === null ? 'Not set yet' : `${displayNaira(rateKoboPerDollar)} per $1`}
          </ThemedText>
          <AppButton
            label={rateKoboPerDollar === null ? 'Set rate' : 'Change'}
            onPress={startEditing}
            variant={rateKoboPerDollar === null ? 'primary' : 'secondary'}
          />
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  spread: {
    justifyContent: 'space-between',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
});