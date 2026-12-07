import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, SvgXml } from 'react-native-svg';

import { CHILL_XML, chillPoseFor } from './chill';
import { SLEEP_ZS } from './sleepZs';
import { WorkingPose } from './WorkingPose';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Mood = 'working' | 'chill';

type CapybaraProps = {
  mood: Mood;
  size?: number;
  /** Stable key so a given day keeps the same chill illustration. */
  seed?: string;
  /** Sleep Zs and bath bubbles move only while this pose is the one on screen. */
  active?: boolean;
};

const SLEEP_VB_W = 212;
const SLEEP_VB_H = 159;
const BATH_VB = '-19 -15 252 190';

const BATH_BUBBLES = [
  { cx: 22, cy: 86, r: 5.5 },
  { cx: 11, cy: 68, r: 8 },
  { cx: 20, cy: 50, r: 4.2 },
] as const;

function pulse(delay: number) {
  return withDelay(
    delay,
    withRepeat(
      withSequence(
        withTiming(1, {
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
        }),
        withTiming(0, {
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
        })
      ),
      -1,
      false
    )
  );
}

function SleepZPath({ d, delay, active }: { d: string; delay: number; active: boolean }) {
  const reduceMotion = useReducedMotion();
  const motion = active && !reduceMotion;
  const t = useSharedValue(1);

  useEffect(() => {
    if (!motion) {
      cancelAnimation(t);
      t.value = 1;
      return;
    }
    t.value = 0;
    t.value = pulse(delay);
    return () => cancelAnimation(t);
  }, [delay, motion, t]);

  const animatedProps = useAnimatedProps(() => ({
    opacity: interpolate(t.value, [0, 1], [0.08, 1]),
    translateY: interpolate(t.value, [0, 1], [0, -3]),
  }));

  if (!motion) {
    return <Path d={d} fill="#000000" opacity={1} />;
  }

  return <AnimatedPath d={d} fill="#000000" animatedProps={animatedProps} />;
}

function SleepZs({
  width,
  height,
  active,
}: {
  width: number;
  height: number;
  active: boolean;
}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} viewBox={`0 0 ${SLEEP_VB_W} ${SLEEP_VB_H}`}>
        {SLEEP_ZS.map((z, i) => (
          <SleepZPath key={z.id} d={z.d} delay={i * 380} active={active} />
        ))}
      </Svg>
    </View>
  );
}

function BathBubble({
  cx,
  cy,
  r,
  delay,
  active,
}: {
  cx: number;
  cy: number;
  r: number;
  delay: number;
  active: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const motion = active && !reduceMotion;
  const t = useSharedValue(1);

  useEffect(() => {
    if (!motion) {
      cancelAnimation(t);
      t.value = 1;
      return;
    }
    t.value = 0;
    t.value = pulse(delay);
    return () => cancelAnimation(t);
  }, [delay, motion, t]);

  const animatedProps = useAnimatedProps(() => ({
    opacity: interpolate(t.value, [0, 0.2, 1], [0, 1, 0.12]),
    cy: interpolate(t.value, [0, 1], [cy, cy - 3]),
    r: interpolate(t.value, [0, 1], [r * 0.94, r]),
  }));

  if (!motion) {
    return (
      <Circle
        cx={cx}
        cy={cy}
        r={r}
        fill="#C5E4F5"
        stroke="#7EADC8"
        strokeWidth={1.4}
        opacity={1}
      />
    );
  }

  return (
    <AnimatedCircle
      cx={cx}
      fill="#C5E4F5"
      stroke="#7EADC8"
      strokeWidth={1.4}
      animatedProps={animatedProps}
    />
  );
}

function BathBubbles({
  width,
  height,
  active,
}: {
  width: number;
  height: number;
  active: boolean;
}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} viewBox={BATH_VB}>
        {BATH_BUBBLES.map((b, i) => (
          <BathBubble key={i} {...b} delay={i * 420} active={active} />
        ))}
      </Svg>
    </View>
  );
}

/** Shared frame so every chill pose occupies the same on-screen box. */
const CHILL_SLOT_W = 252;
const CHILL_SLOT_H = 190;

function ChillIllustration({
  size,
  seed,
  active,
}: {
  size: number;
  seed: string;
  active: boolean;
}) {
  const pose = chillPoseFor(seed);
  const height = size * (CHILL_SLOT_H / CHILL_SLOT_W);
  return (
    <View style={{ width: size, height }}>
      <SvgXml xml={CHILL_XML[pose]} width={size} height={height} />
      {pose === 'sleep' ? <SleepZs width={size} height={height} active={active} /> : null}
      {pose === 'bath' ? <BathBubbles width={size} height={height} active={active} /> : null}
    </View>
  );
}

/**
 * Working = Figma 20:58. Chill variants = Figma 18:2 (bath) plus
 * sleep/fish/tub/chair from section 171:1860.
 */
export function Capybara({
  mood,
  size = 120,
  seed = 'today',
  active = false,
}: CapybaraProps) {
  const working = mood === 'working';
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={working ? 'Capybara typing' : 'Capybara relaxing'}
    >
      {working ? (
        <WorkingPose size={size} />
      ) : (
        <ChillIllustration size={size} seed={seed} active={active} />
      )}
    </View>
  );
}
