import { type ReactNode, useState } from 'react';
import { StyleSheet, Switch, TextInput, type TextInputProps, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { ChoiceRow } from '@/components/choice-row';
import { DateField } from '@/components/date-field';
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
  const theme = useTheme();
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

  const trial = draft.freeTrial === true;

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

      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <ThemedText type="smallBold">Free trial</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Nothing to pay until the trial ends.
          </ThemedText>
        </View>
        <Switch
          value={trial}
          onValueChange={(freeTrial) => update({ freeTrial })}
          trackColor={{ true: theme.accent }}
          accessibilityLabel="Free trial"
        />
      </View>

      <Field
        label={trial ? 'Trial ends' : 'First charge'}
        hint={
          trial
            ? 'The day the free trial ends and the first payment is taken.'
            : 'Any charge date, past or upcoming. The app works out the rest.'
        }
        error={errors.firstCharge}>
        <DateField
          value={draft.firstCharge}
          onChange={(firstCharge) => update({ firstCharge })}
          accessibilityLabel={trial ? 'Trial end date' : 'First charge date'}
          hasError={errors.firstCharge !== undefined}
        />
      </Field>

      {saveError !== null && (
        <ThemedText type="small" themeColor="error" accessibilityRole="alert">
          {saveError}
        </ThemedText>
      )}

      <View style={styles.buttons}>
        <AppButton label={saving ? 'Saving…' : 'Save'} onPress={submit} disabled={saving} variant="primary" />
        <AppButton label="Cancel" onPress={onCancel} disabled={saving} />
      </View>

      {onDelete !== undefined && (
        <AppButton
          label={confirmingDelete ? 'Tap again to delete' : 'Delete subscription'}
          onPress={remove}
          disabled={saving}
          variant="danger"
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  switchText: {
    flexShrink: 1,
    gap: Spacing.half,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});