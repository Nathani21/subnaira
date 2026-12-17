import { StyleSheet, Text, View } from 'react-native';

import { BubbleColors } from '@/constants/theme';
import { monogram } from '@/lib/bubble-labels';
import type { Currency } from '@/lib/currency';

/**
 * A small round badge with a subscription's monogram ("MD", "N", "CG"), coloured by currency like its
 * bubble: green for Naira, blue for dollars. Decorative, so screen readers skip it; the name sits next to it.
 */
export function MonogramBadge({ name, currency, size = 36 }: { name: string; currency: Currency; size?: number }) {
  return (
    <View
      aria-hidden
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: BubbleColors[currency] },
      ]}>
      {/* A fixed size: the badge doesn't grow with the phone's text size, so the letters always fit. */}
      <Text style={[styles.text, { fontSize: Math.round(size * 0.38) }]} allowFontScaling={false} numberOfLines={1}>
        {monogram(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    flexShrink: 0,
  },
  text: {
    color: '#ffffff',
    fontWeight: '600',
  },
});
