import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { BriefingCard } from '@/components/BriefingListRow';
import { Button } from '@/components/Button';
import { Capybara } from '@/components/Mascot/Capybara';
import { Screen } from '@/components/Screen';
import { colors, fonts, spacing, typography } from '@/constants/theme';
import type { ToolId } from '@/data/types';

const HEADLINES = [
  'Cursor just shipped…',
  'Figma added…',
  'ChatGPT changed…',
  'Claude now…',
];

const FLOATING_CARDS: {
  toolId: ToolId;
  toolName: string;
  title: string;
  rotate: number;
  from: { x: number; y: number };
  bobDelay: number;
  bobDuration: number;
  style: ViewStyle;
}[] = [
  {
    toolId: 'cursor',
    toolName: 'Cursor',
    title: 'Background agents now run in parallel',
    rotate: -6,
    from: { x: -160, y: -36 },
    bobDelay: 0,
    bobDuration: 3200,
    style: { top: '7%', left: -36 },
  },
  {
    toolId: 'figma',
    toolName: 'Figma',
    title: 'Auto layout gets wrap support',
    rotate: 5,
    from: { x: 160, y: -48 },
    bobDelay: 380,
    bobDuration: 3600,
    style: { top: '5%', right: -44 },
  },
  {
    toolId: 'chatgpt',
    toolName: 'ChatGPT',
    title: 'Memory now works across projects',
    rotate: -4,
    from: { x: -180, y: 12 },
    bobDelay: 760,
    bobDuration: 3800,
    style: { top: '46%', left: -52 },
  },
  {
    toolId: 'claude',
    toolName: 'Claude',
    title: 'Projects can now share files',
    rotate: 6,
    from: { x: 170, y: 56 },
    bobDelay: 1100,
    bobDuration: 3400,
    style: { bottom: '6%', right: -28 },
  },
];

const SPRING = {
  damping: 12,
  stiffness: 170,
  mass: 0.85,
  overshootClamping: false,
};

export default function WelcomeScreen() {
  const reduceMotion = useReducedMotion();

  return (
    <Screen
      scroll={false}
      style={styles.screen}
      footer={
        <Button
          label="Get started"
          onPress={() => router.push('/onboarding/role')}
        />
      }
    >
      <View style={styles.hero}>
        <LavenderGlow />
        <BreathingMascot reduceMotion={reduceMotion} />
        {FLOATING_CARDS.map((card, index) => (
          <FloatingCard
            key={card.toolId}
            index={index}
            reduceMotion={reduceMotion}
            {...card}
          />
        ))}
      </View>

      <View style={styles.copy}>
        <RotatingHeadline reduceMotion={reduceMotion} />
        <Text style={styles.title}>Only the AI updates that matter to you.</Text>
        <Text style={styles.subtitle}>
          A calm 2-minute briefing, filtered for your tools.
        </Text>
      </View>
    </Screen>
  );
}

function LavenderGlow() {
  return (
    <View pointerEvents="none" style={styles.glow}>
      <Svg width="100%" height="100%" viewBox="0 0 320 320">
        <Defs>
          <RadialGradient id="welcomeGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={colors.lavender} stopOpacity="0.85" />
            <Stop offset="1" stopColor={colors.lavender} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx="160" cy="160" rx="160" ry="160" fill="url(#welcomeGlow)" />
      </Svg>
    </View>
  );
}

function BreathingMascot({ reduceMotion }: { reduceMotion: boolean }) {
  const scaleY = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    scaleY.value = withRepeat(
      withSequence(
        withTiming(1.02, {
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
        }),
        withTiming(1, {
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
        })
      ),
      -1,
      true
    );
  }, [reduceMotion, scaleY]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: scaleY.value }],
  }));

  return (
    <Animated.View style={[styles.mascot, style]}>
      <Capybara mood="working" size={176} />
    </Animated.View>
  );
}

function FloatingCard({
  index,
  reduceMotion,
  toolId,
  toolName,
  title,
  rotate,
  from,
  bobDelay,
  bobDuration,
  style,
}: (typeof FLOATING_CARDS)[number] & {
  index: number;
  reduceMotion: boolean;
}) {
  const tx = useSharedValue(reduceMotion ? 0 : from.x);
  const ty = useSharedValue(reduceMotion ? 0 : from.y);
  const bob = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;

    tx.value = withDelay(index * 120, withSpring(0, SPRING));
    ty.value = withDelay(
      index * 120,
      withSpring(0, SPRING, (finished) => {
        if (!finished) return;
        bob.value = withDelay(
          bobDelay,
          withRepeat(
            withSequence(
              withTiming(-4, {
                duration: bobDuration / 2,
                easing: Easing.inOut(Easing.sin),
              }),
              withTiming(4, {
                duration: bobDuration / 2,
                easing: Easing.inOut(Easing.sin),
              })
            ),
            -1,
            true
          )
        );
      })
    );
  }, [bob, bobDelay, bobDuration, from.x, from.y, index, reduceMotion, tx, ty]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value + bob.value },
    ],
  }));

  return (
    <Animated.View style={[styles.float, style, animStyle]}>
      <View style={{ transform: [{ rotate: `${rotate}deg` }] }}>
        <BriefingCard
          compact
          update={{ toolId, toolName, title }}
        />
      </View>
    </Animated.View>
  );
}

function RotatingHeadline({ reduceMotion }: { reduceMotion: boolean }) {
  const [index, setIndex] = useState(0);
  const opacity = useSharedValue(1);
  const translateY = useSharedValue(0);

  useEffect(() => {
    const advance = () => {
      setIndex((current) => (current + 1) % HEADLINES.length);
    };

    const id = setInterval(() => {
      if (reduceMotion) {
        opacity.value = withTiming(0, { duration: 220 }, (finished) => {
          if (!finished) return;
          runOnJS(advance)();
          opacity.value = withTiming(1, { duration: 220 });
        });
        return;
      }

      opacity.value = withTiming(0, { duration: 280 });
      translateY.value = withTiming(-8, { duration: 280 }, (finished) => {
        if (!finished) return;
        runOnJS(advance)();
        translateY.value = 8;
        opacity.value = withTiming(1, { duration: 280 });
        translateY.value = withTiming(0, { duration: 280 });
      });
    }, 2500);

    return () => clearInterval(id);
  }, [opacity, reduceMotion, translateY]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: reduceMotion ? 0 : translateY.value }],
  }));

  return (
    <View style={styles.headlineWrap} accessibilityLiveRegion="polite">
      <Animated.Text style={[styles.headline, style]}>
        {HEADLINES[index]}
      </Animated.Text>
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: 320,
    height: 320,
  },
  mascot: {
    zIndex: 1,
  },
  float: {
    position: 'absolute',
    zIndex: 2,
    width: 220,
  },
  copy: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  headlineWrap: {
    height: 34,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headline: {
    ...typography.displaySmall,
    color: colors.foreground,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 30,
    color: colors.foreground,
  },
  subtitle: {
    ...typography.body,
    color: colors.mutedForeground,
  },
});
