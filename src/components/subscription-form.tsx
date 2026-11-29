import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { BillingCycle } from '@/lib/billing';
import type { Currency } from '@/lib/currency';
import { type SubscriptionDraft, validateDraft } from '@/lib/forms';
import { MAX_NAME_LENGTH, type Subscription } from '@/lib/subscriptions';

const CURRENCY_OPTIONS: readonly { value: Currency; label: string }[] = [
  { value: 'NGN', label: '₦ Naira' },
  { value: 'USD', label: '$ Dollars' },
];

const CYCLE_OPTIONS: readonly { value: BillingCycle; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Every 3 months' },
  { value: 'yearly', label: 'Yearly' },
];

type Errors = Partial<Record<keyof SubscriptionDraft, string>>;

/** The add/edit form. Checks the fields with `validateDraft` and hands back a finished subscription. */
export function SubscriptionForm({
  initial,
  makeId,
  onSave,
  onCancel,
  onDelete,
}: {
  initial: SubscriptionDraft;
  makeId: () => string;
  /** Saves the subscription. Resolves to a message to show if saving failed, or null if it worked. */
  onSave: (subscription: Subscription) => Promise<string | null>;
  onCancel: () => void;
  /** Only when editing: deletes the subscription. Resolves like `onSave`. Asks for a second tap first. */
  onDelete?: () => Promise<string | null>;
}) {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Changing a field clears that field's error message.
  const update = (patch: Partial<SubscriptionDraft>) => {
    setSaveError(null);
    setConfirmingDelete(false);
    setDraft((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) {
        delete next[key as keyof SubscriptionDraft];
      }
      return next;
    });
  };

  const submit = async () => {
    if (saving) {
      return;
    }
    const result = validateDraft(draft, makeId());
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    setSaveError(null);
    setConfirmingDelete(false);
    try {
      // On failure the form stays open with everything still typed in, so the user can try again.
      setSaveError(await onSave(result.subscription));
    } finally {
      setSaving(false);
    }
  };

  // The first tap only asks for confirmation; the second deletes.
  const remove = async () => {
    if (saving || onDelete === undefined) {
      return;
    }
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      setSaveError(await onDelete());
    } finally {
      setSaving(false);
      setConfirmingDelete(false);
    }
  };

  return (
    <View style={styles.form}>
      <Field label="Name" error={errors.name}>
        <FormInput
          value={draft.name}
          onChangeText={(name) => update({ name })}
          placeholder="Netflix"
          maxLength={MAX_NAME_LENGTH}
          // Open the keyboard straight away only for a new subscription, not when editing.
          autoFocus={onDelete === undefined}
          accessibilityLabel="Name"
          hasError={errors.name !== undefined}
        />
      </Field>

      <Field label="Currency">
        <ChoiceRow
          label="Currency"
          options={CURRENCY_OPTIONS}
          value={draft.currency}
          onChange={(currency) => update({ currency })}
        />
      </Field>

      <Field label="Amount" error={errors.amountText}>
        <FormInput
          value={draft.amountText}
          onChangeText={(amountText) => update({ amountText })}
          placeholder={draft.currency === 'USD' ? '15.49' : '5,000'}
          keyboardType="decimal-pad"
          accessibilityLabel={draft.currency === 'USD' ? 'Amount in dollars' : 'Amount in Naira'}
          hasError={errors.amountText !== undefined}
        />
      </Field>

      <Field label="How often">
        <ChoiceRow
          label="How often"
          options={CYCLE_OPTIONS}
          value={draft.cycle}
          onChange={(cycle) => update({ cycle })}
        />
      </Field>

      <Field label="First charge" hint="As YYYY-MM-DD, like 2026-01-31" error={errors.firstCharge}>
        <FormInput
          value={draft.firstCharge}
          onChangeText={(firstCharge) => update({ firstCharge })}
          placeholder="2026-01-31"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="First charge date"
          hasError={errors.firstCharge !== undefined}
        />
      </Field>

      {saveError !== null && (
        <ThemedText type="small" themeColor="error" accessibilityRole="alert">
          {saveError}
        </ThemedText>
      )}

      <View style={styles.buttons}>
        <FormButton label={saving ? 'Saving…' : 'Save'} onPress={submit} disabled={saving} />
        <FormButton label="Cancel" onPress={onCancel} disabled={saving} />
      </View>

      {onDelete !== undefined && (
        <FormButton
          label={confirmingDelete ? 'Tap again to delete' : 'Delete subscription'}
          onPress={remove}
          disabled={saving}
          danger
        />
      )}
    </View>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {children}
      {error !== undefined ? (
        <ThemedText type="small" themeColor="error">
          {error}
        </ThemedText>
      ) : (
        hint !== undefined && (
          <ThemedText type="small" themeColor="textSecondary">
            {hint}
          </ThemedText>
        )
      )}
    </View>
  );
}

function FormInput({ hasError, ...props }: TextInputProps & { hasError: boolean }) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.textSecondary}
      {...props}
      style={[styles.input, { color: theme.text, borderColor: hasError ? theme.error : theme.backgroundSelected }]}
    />
  );
}

function ChoiceRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.choice,
              {
                borderColor: theme.backgroundSelected,
                backgroundColor: selected ? theme.backgroundSelected : 'transparent',
                opacity: pressed ? 0.7 : 1,
              },
            ]}>
            <ThemedText type={selected ? 'smallBold' : 'small'}>{option.label}</ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

function FormButton({
  label,
  onPress,
  disabled,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
  danger?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.backgroundSelected, opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
      ]}>
      <ThemedText type="smallBold" themeColor={danger ? 'error' : undefined}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.four,
  },
  field: {
    gap: Spacing.two,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  choice: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  button: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.four,
  },
});