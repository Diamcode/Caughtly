import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/constants/theme';

/**
 * Material 3 soft burst in a 48 box: 10 points, shallow notches
 * (inner radius 0.78 of the outer), tips only slightly rounded.
 * Outer radius 17, so the shape fills about 34px and stays centred.
 */
const STAR =
  'M23.25 7.80 Q24.00 7.00 24.75 7.80 L27.35 10.58 Q28.10 11.39 29.18 11.18 L32.91 10.46 Q33.99 10.25 34.13 11.34 L34.59 15.11 Q34.73 16.21 35.72 16.67 L39.17 18.28 Q40.17 18.75 39.64 19.71 L37.79 23.04 Q37.26 24.00 37.79 24.96 L39.64 28.29 Q40.17 29.25 39.17 29.72 L35.72 31.33 Q34.73 31.79 34.59 32.89 L34.13 36.66 Q33.99 37.75 32.91 37.54 L29.18 36.82 Q28.10 36.61 27.35 37.42 L24.75 40.20 Q24.00 41.00 23.25 40.20 L20.65 37.42 Q19.90 36.61 18.82 36.82 L15.09 37.54 Q14.01 37.75 13.87 36.66 L13.41 32.89 Q13.27 31.79 12.28 31.33 L8.83 29.72 Q7.83 29.25 8.36 28.29 L10.21 24.96 Q10.74 24.00 10.21 23.04 L8.36 19.71 Q7.83 18.75 8.83 18.28 L12.28 16.67 Q13.27 16.21 13.41 15.11 L13.87 11.34 Q14.01 10.25 15.09 10.46 L18.82 11.18 Q19.90 11.39 20.65 10.58 Z';

type LoadingIndicatorProps = {
  size?: number;
  color?: string;
  spinning?: boolean;
};

export function LoadingIndicator({
  size = 48,
  color = colors.accent,
  spinning = true,
}: LoadingIndicatorProps) {
  const reduceMotion = useReducedMotion();
  const rotation = useSharedValue(0);
  const breathe = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(rotation);
      cancelAnimation(breathe);
      rotation.value = 0;
      breathe.value = 1;
      return;
    }

    if (spinning) {
      rotation.value = withRepeat(
        withTiming(360, { duration: 2800, easing: Easing.linear }),
        -1,
        false
      );
      breathe.value = withRepeat(
        withSequence(
          withTiming(1.05, {
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(0.96, {
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
          })
        ),
        -1,
        true
      );
    } else {
      cancelAnimation(rotation);
      cancelAnimation(breathe);
      rotation.value = 0;
      breathe.value = 1;
    }

    return () => {
      cancelAnimation(rotation);
      cancelAnimation(breathe);
    };
  }, [breathe, reduceMotion, rotation, spinning]);

  const motion = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }, { scale: breathe.value }],
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={{ width: size, height: size }}
    >
      <Animated.View style={[styles.spin, motion]}>
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Path d={STAR} fill={color} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  spin: {
    flex: 1,
  },
});
