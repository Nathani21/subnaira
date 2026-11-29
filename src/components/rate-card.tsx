import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { parseRate } from '@/lib/forms';
import { formatNaira } from '@/lib/money';

/** Shows the ₦/$ rate used for dollar subscriptions, and lets the user set or change it. */
export function RateCard({
  rateKoboPerDollar,
  onSave,
}: {
  rateKoboPerDollar: number | null;
  onSave: (rateKoboPerDollar: number) => void;
}) {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const startEditing = () => {
    setText(rateKoboPerDollar === null ? '' : formatNaira(rateKoboPerDollar));
    setError(null);
    setEditing(true);
  };

  const submit = () => {
    const parsed = parseRate(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    onSave(parsed.value);
    setEditing(false);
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
              style={[
                styles.input,
                { color: theme.text, borderColor: error === null ? theme.backgroundSelected : theme.error },
              ]}
            />
            <ThemedText themeColor="textSecondary">per $1</ThemedText>
          </View>
          {error !== null && (
            <ThemedText type="small" themeColor="error">
              {error}
            </ThemedText>
          )}
          <View style={styles.row}>
            <CardButton label="Save" onPress={submit} />
            <CardButton label="Cancel" onPress={() => setEditing(false)} />
          </View>
        </>
      ) : (
        <View style={[styles.row, styles.spread]}>
          <ThemedText>
            {rateKoboPerDollar === null ? 'Not set yet' : `${formatNaira(rateKoboPerDollar)} per $1`}
          </ThemedText>
          <CardButton label={rateKoboPerDollar === null ? 'Set rate' : 'Change'} onPress={startEditing} />
        </View>
      )}
    </ThemedView>
  );
}

function CardButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.backgroundSelected, opacity: pressed ? 0.7 : 1 },
      ]}>
      <ThemedText type="smallBold">{label}</ThemedText>
    </Pressable>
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
  button: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.four,
  },
});