import type { Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';

import { BubbleColors, Colors, Spacing } from '@/constants/theme';
import type { PictureView } from '@/data/share-picture';
import type { ShareBubble, ShareImage } from '@/lib/share-image';

const CARD_WIDTH = 360;
/** Width and height of the bubble area inside the card. */
export const SHARE_CHART_SIZE = CARD_WIDTH - 2 * Spacing.three;

/**
 * The picture people share. It always looks the same: light colours and fixed text sizes, whatever
 * the phone's own settings, because other people see it.
 */
export function ShareCard({ image, ref }: { image: ShareImage; ref: Ref<PictureView> }) {
  return (
    // collapsable={false} keeps this a real view on Android, so it can be captured.
    <View ref={ref} collapsable={false} style={styles.card}>
      <Text allowFontScaling={false} style={styles.small}>
        Where my subscription money goes
      </Text>
      <Text allowFontScaling={false} numberOfLines={2} style={styles.headline}>
        {image.headline}
      </Text>
      <Svg width={SHARE_CHART_SIZE} height={SHARE_CHART_SIZE}>
        {image.bubbles.map((bubble) => (
          <BubbleShape key={bubble.id} bubble={bubble} />
        ))}
      </Svg>
      <View style={styles.footer}>
        <LegendItem color={BubbleColors.NGN} label="Naira" />
        <LegendItem color={BubbleColors.USD} label="Dollars" />
        <Text allowFontScaling={false} style={styles.brand}>
          Subnaira
        </Text>
      </View>
    </View>
  );
}

function BubbleShape({ bubble }: { bubble: ShareBubble }) {
  const { x, y, r, title, titleSize, share } = bubble;
  // The same text positions as the chart in the app.
  const titleY = share === null ? y + Math.round(titleSize * 0.35) : y - 2;
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill={BubbleColors[bubble.currency]} />
      {title !== null && (
        <SvgText x={x} y={titleY} fill="#ffffff" fontSize={titleSize} fontWeight="600" textAnchor="middle">
          {title}
        </SvgText>
      )}
      {share !== null && (
        <SvgText x={x} y={y + 14} fill="#ffffff" fontSize={11} textAnchor="middle">
          {share}
        </SvgText>
      )}
    </G>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text allowFontScaling={false} style={styles.small}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    padding: Spacing.three,
    backgroundColor: Colors.light.background,
  },
  small: {
    fontSize: 13,
    lineHeight: 18,
    color: Colors.light.textSecondary,
  },
  headline: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: 600,
    color: Colors.light.text,
    marginBottom: Spacing.two,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  brand: {
    marginLeft: 'auto',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 700,
    color: Colors.light.accent,
  },
});
