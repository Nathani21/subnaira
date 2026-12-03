import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { type CalendarEntry, type CalendarMonth, monthGrid, monthTitle, WEEKDAY_LETTERS } from '@/lib/calendar';
import type { IsoDate } from '@/lib/dates';
import { friendlyDate } from '@/lib/display';

/** A month as a grid of days, Monday first, with a dot under each day that has something due. */
export function MonthCalendar({
  month,
  entries,
  today,
  selected,
  onSelect,
  onChangeMonth,
}: {
  month: CalendarMonth;
  entries: Record<IsoDate, CalendarEntry[]>;
  today: IsoDate;
  selected: IsoDate | null;
  onSelect: (day: IsoDate) => void;
  /** Called with -1 for the previous month, 1 for the next. */
  onChangeMonth: (by: number) => void;
}) {
  const theme = useTheme();

  return (
    <View style={styles.calendar}>
      <View style={styles.header}>
        <MonthArrow label="Previous month" symbol="‹" onPress={() => onChangeMonth(-1)} />
        <ThemedText type="smallBold" accessibilityRole="header">
          {monthTitle(month)}
        </ThemedText>
        <MonthArrow label="Next month" symbol="›" onPress={() => onChangeMonth(1)} />
      </View>

      <View style={styles.week}>
        {WEEKDAY_LETTERS.map((letter, i) => (
          <ThemedText key={i} type="small" themeColor="textSecondary" style={styles.weekday}>
            {letter}
          </ThemedText>
        ))}
      </View>

      {monthGrid(month).map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((day, d) => {
            if (day === null) {
              return <View key={d} style={styles.cell} />;
            }
            const dayEntries = entries[day] ?? [];
            const hasCharge = dayEntries.some((entry) => entry.kind === 'charge');
            const hasTrialEnd = dayEntries.some((entry) => entry.kind === 'trialEnd');
            const isSelected = day === selected;
            const isToday = day === today;
            let label = friendlyDate(day, today);
            if (dayEntries.length > 0) {
              label += `, ${dayEntries.length} due`;
            }
            if (hasTrialEnd) {
              label += ', free trial ends';
            }
            return (
              <Pressable
                key={d}
                style={styles.cell}
                onPress={() => onSelect(day)}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: isSelected }}>
                <View
                  style={[
                    styles.dayCircle,
                    isToday && { borderColor: theme.accent },
                    isSelected && { backgroundColor: theme.accent, borderColor: theme.accent },
                  ]}>
                  <ThemedText
                    type={isSelected || isToday ? 'smallBold' : 'small'}
                    themeColor={isSelected ? 'onAccent' : undefined}>
                    {Number(day.slice(8))}
                  </ThemedText>
                </View>
                <View style={styles.dots}>
                  {hasCharge && <View style={[styles.dot, { backgroundColor: theme.accent }]} />}
                  {hasTrialEnd && <View style={[styles.dot, { backgroundColor: theme.error }]} />}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: theme.accent }]} />
          <ThemedText type="small" themeColor="textSecondary">
            Payment
          </ThemedText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: theme.error }]} />
          <ThemedText type="small" themeColor="textSecondary">
            Free trial ends
          </ThemedText>
        </View>
      </View>
    </View>
  );
}

function MonthArrow({ label, symbol, onPress }: { label: string; symbol: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={Spacing.two}
      style={({ pressed }) => [styles.arrow, { opacity: pressed ? 0.6 : 1 }]}>
      <ThemedText type="subtitle">{symbol}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  calendar: {
    gap: Spacing.one,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.two,
  },
  arrow: {
    paddingHorizontal: Spacing.three,
  },
  week: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.half,
    minHeight: 48,
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: 3,
    height: 6,
    marginTop: 3,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.four,
    marginTop: Spacing.two,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});