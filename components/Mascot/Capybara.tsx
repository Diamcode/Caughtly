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
import Svg, { G, Path, SvgXml } from 'react-native-svg';

import { CHILL_XML, chillPoseFor } from './chill';
import { SLEEP_VIEWBOX, SLEEP_ZS } from './sleepZs';
import { WorkingPose } from './WorkingPose';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Mood = 'working' | 'chill';

type CapybaraProps = {
  mood: Mood;
  size?: number;
  /** Stable key so a given day keeps the same chill illustration. */
  seed?: string;
  /** Sleep Zs move only while this pose is on screen. */
  active?: boolean;
};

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
      <Svg width={width} height={height} viewBox={SLEEP_VIEWBOX}>
        <G>
          {SLEEP_ZS.map((z, i) => (
            <SleepZPath key={z.id} d={z.d} delay={i * 380} active={active} />
          ))}
        </G>
      </Svg>
    </View>
  );
}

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
  return (
    <View style={{ width: size, height: size, overflow: 'visible' }}>
      <SvgXml xml={CHILL_XML[pose]} width={size} height={size} />
      {pose === 'sleep' ? <SleepZs width={size} height={size} active={active} /> : null}
    </View>
  );
}

/**
 * Working = Figma 20:58. Chill variants are the 220×220 Figma frames
 * (sleep / fish / bath / plant / read / blanket / float).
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
