import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { fromPickerDate, pickerMinimumDate, toPickerDate } from '@/lib/date-picker';
import { isIsoDate } from '@/lib/dates';
import { friendlyDate } from '@/lib/display';

/**
 * A date input: tap to choose from the phone's calendar. Android opens the system dialog, iPhone
 * shows a calendar under the field. The web has no native picker, so it keeps a YYYY-MM-DD box.
 */
export function DateField({
  value,
  onChange,
  hasError,
  accessibilityLabel,
}: {
  /** "YYYY-MM-DD", or anything else when nothing valid is chosen yet. */
  value: string;
  onChange: (date: string) => void;
  hasError: boolean;
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  const today = useToday();
  const [showIosCalendar, setShowIosCalendar] = useState(false);
  const borderColor = hasError ? theme.error : theme.backgroundSelected;

  if (Platform.OS === 'web') {
    return (
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="2026-01-31"
        placeholderTextColor={theme.textSecondary}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={accessibilityLabel}
        style={[styles.field, styles.text, { color: theme.text, borderColor }]}
      />
    );
  }

  const valid = isIsoDate(value);
  // Start the calendar on the chosen day, or on today if nothing valid is chosen yet.
  const pickerValue = toPickerDate(valid ? value : today);

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: pickerValue,
        mode: 'date',
        minimumDate: pickerMinimumDate(),
        onChange: (event, picked) => {
          if (event.type === 'set' && picked !== undefined) {
            onChange(fromPickerDate(picked));
          }
        },
      });
    } else {
      setShowIosCalendar((shown) => !shown);
    }
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        // The label replaces the text inside, so the chosen date is read out as the value.
        accessibilityValue={{ text: valid ? friendlyDate(value, today) : 'Choose a date' }}
        accessibilityHint="Opens a calendar"
        onPress={open}
        style={({ pressed }) => [styles.field, { borderColor, opacity: pressed ? 0.7 : 1 }]}>
        <ThemedText themeColor={valid ? 'text' : 'textSecondary'}>
          {valid ? friendlyDate(value, today) : 'Choose a date'}
        </ThemedText>
      </Pressable>
      {showIosCalendar && (
        <DateTimePicker
          value={pickerValue}
          mode="date"
          display="inline"
          minimumDate={pickerMinimumDate()}
          accentColor={theme.accent}
          onChange={(_event, picked) => {
            if (picked !== undefined) {
              onChange(fromPickerDate(picked));
            }
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  text: {
    fontSize: 16,
  },
});