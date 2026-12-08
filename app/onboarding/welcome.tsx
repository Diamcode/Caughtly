import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Button } from '@/components/Button';
import {
  CapybaraWelcome,
  WELCOME_CAPY_H,
  WELCOME_CAPY_W,
} from '@/components/Mascot/CapybaraWelcome';
import { OutlinedText } from '@/components/OutlinedNumeral';
import { Screen } from '@/components/Screen';
import { getToolColor, getToolInfo, getToolInitials } from '@/constants/tools';
import { colors, fonts, shadow, spacing } from '@/constants/theme';
import type { ToolId } from '@/data/types';

type Card = { toolId: ToolId; title: string };

const GAP = 12;

const ROWS: { cards: Card[]; direction: 'left' | 'right'; offset: number }[] = [
  {
    direction: 'left',
    offset: 56,
    cards: [
      { toolId: 'cursor', title: 'Background agents now run in parallel' },
      { toolId: 'figma', title: 'Auto layout gets wrap support' },
      { toolId: 'claude', title: 'Projects can now share files' },
      { toolId: 'chatgpt', title: 'Memory now works across projects' },
      { toolId: 'notion', title: 'Databases can answer in chat' },
      { toolId: 'linear', title: 'Triage suggests the next issue' },
    ],
  },
  {
    direction: 'right',
    offset: 132,
    cards: [
      { toolId: 'figma', title: 'Variables now sync across files' },
      { toolId: 'notion', title: 'Meeting notes draft themselves' },
      { toolId: 'cursor', title: 'Agent can edit multiple files' },
      { toolId: 'claude', title: 'Artifacts can call your tools' },
      { toolId: 'linear', title: 'Updates post to the project' },
      { toolId: 'chatgpt', title: 'Custom GPTs can browse the web' },
    ],
  },
  {
    direction: 'left',
    offset: 28,
    cards: [
      { toolId: 'claude', title: 'Computer use can drive a browser' },
      { toolId: 'linear', title: 'Initiatives group related work' },
      { toolId: 'figma', title: 'Dev mode shows component changes' },
      { toolId: 'notion', title: 'AI fills a database from a page' },
      { toolId: 'chatgpt', title: 'Voice mode can share its screen' },
      { toolId: 'cursor', title: 'Bugbot comments on the diff' },
    ],
  },
  {
    direction: 'right',
    offset: 96,
    cards: [
      { toolId: 'notion', title: 'Q&A searches your workspace' },
      { toolId: 'chatgpt', title: 'Projects keep their own memory' },
      { toolId: 'linear', title: 'Pulse summarizes the week' },
      { toolId: 'claude', title: 'Styles match your writing' },
      { toolId: 'figma', title: 'Make can generate a screen' },
      { toolId: 'cursor', title: 'Cloud agents open a pull request' },
    ],
  },
];

export default function WelcomeScreen() {
  return (
    <Screen
      scroll={false}
      style={styles.screen}
      footer={
        <Button label="Get started" onPress={() => router.push('/onboarding/role')} />
      }
    >
      <View style={styles.hero}>
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="welcomeWash" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.cream} />
              <Stop offset="1" stopColor={colors.background} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#welcomeWash)" />
        </Svg>
        <MarqueeRow {...ROWS[0]} />
        <MarqueeRow {...ROWS[1]} />
        <View style={styles.mascotSlot} />
        <MarqueeRow {...ROWS[2]} />
        <MarqueeRow {...ROWS[3]} />
        <View pointerEvents="none" style={styles.mascot}>
          <CapybaraWelcome width={WELCOME_CAPY_W} />
        </View>
      </View>
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Only the AI updates that matter to </Text>
          <OutlinedText
            value="you"
            fontFamily={fonts.display}
            fontSize={32}
            lineHeight={40}
            letterSpacing={-0.5}
          />
          <Text style={styles.title}>.</Text>
        </View>
        <Text style={styles.subtitle}>
          A calm 2-minute briefing, filtered for your tools.
        </Text>
      </View>
    </Screen>
  );
}

function MarqueeRow({
  cards,
  direction,
  offset,
}: {
  cards: Card[];
  direction: 'left' | 'right';
  offset: number;
}) {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [ready, setReady] = useState(false);
  const translateX = useSharedValue(0);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    if (next > 0 && next !== width) setWidth(next);
  };

  useEffect(() => {
    if (width <= 0 || reduceMotion == null) return;

    const start = -offset;
    if (reduceMotion) {
      cancelAnimation(translateX);
      translateX.value = start;
      setReady(true);
      return;
    }

    const duration = Math.max(18000, Math.round(width * 28));
    if (direction === 'left') {
      translateX.value = start;
      translateX.value = withRepeat(
        withTiming(start - width, { duration, easing: Easing.linear }),
        -1,
        false
      );
    } else {
      translateX.value = start - width;
      translateX.value = withRepeat(
        withTiming(start, { duration, easing: Easing.linear }),
        -1,
        false
      );
    }
    setReady(true);

    return () => cancelAnimation(translateX);
  }, [direction, offset, reduceMotion, translateX, width]);

  const shift = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      style={styles.clip}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[styles.track, shift, !ready && styles.hidden]}>
        <View style={styles.set} onLayout={onLayout}>
          {cards.map((card, index) => (
            <UpdateCard key={`a-${card.toolId}-${index}`} card={card} />
          ))}
        </View>
        <View style={styles.set}>
          {cards.map((card, index) => (
            <UpdateCard key={`b-${card.toolId}-${index}`} card={card} />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

function UpdateCard({ card }: { card: Card }) {
  const color = getToolColor(card.toolId);
  const name = getToolInfo(card.toolId)?.name ?? card.toolId;
  return (
    <View style={styles.card}>
      <View style={[styles.mark, { backgroundColor: color.tint }]}>
        <Text style={[styles.markText, { color: color.ink }]}>{getToolInitials(name)}</Text>
      </View>
      <Text style={styles.cardTitle} numberOfLines={2}>
        {card.title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 0,
    gap: 0,
  },
  hero: {
    flex: 1,
    overflow: 'hidden',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  mascotSlot: {
    height: WELCOME_CAPY_H - 40,
  },
  mascot: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  clip: {
    overflow: 'hidden',
  },
  track: {
    flexDirection: 'row',
  },
  hidden: {
    opacity: 0,
  },
  set: {
    flexDirection: 'row',
    gap: GAP,
    paddingRight: GAP,
  },
  card: {
    width: 196,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 12,
    ...shadow.soft,
  },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
  },
  cardTitle: {
    flex: 1,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: colors.foreground,
  },
  copy: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 32,
    lineHeight: 40,
    color: colors.foreground,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.mutedForeground,
  },
});
