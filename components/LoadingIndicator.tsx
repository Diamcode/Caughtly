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

/** 8-lobe rounded star in a 48 box. Matches the onboarding loader render. */
const STAR =
  'M24.00 2.00 C24.91 2.00 25.96 2.48 26.73 3.26 C27.50 4.04 28.23 5.33 28.64 6.69 C29.05 8.05 28.48 11.14 29.20 11.44 C29.92 11.73 31.70 9.15 32.96 8.48 C34.21 7.81 35.63 7.41 36.73 7.41 C37.83 7.40 38.91 7.80 39.56 8.44 C40.20 9.09 40.60 10.17 40.59 11.27 C40.59 12.37 40.19 13.79 39.52 15.04 C38.85 16.30 36.27 18.08 36.56 18.80 C36.86 19.52 39.95 18.95 41.31 19.36 C42.67 19.77 43.96 20.50 44.74 21.27 C45.52 22.04 46.00 23.09 46.00 24.00 C46.00 24.91 45.52 25.96 44.74 26.73 C43.96 27.50 42.67 28.23 41.31 28.64 C39.95 29.05 36.86 28.48 36.56 29.20 C36.27 29.92 38.85 31.70 39.52 32.96 C40.19 34.21 40.59 35.63 40.59 36.73 C40.60 37.83 40.20 38.91 39.56 39.56 C38.91 40.20 37.83 40.60 36.73 40.59 C35.63 40.59 34.21 40.19 32.96 39.52 C31.70 38.85 29.92 36.27 29.20 36.56 C28.48 36.86 29.05 39.95 28.64 41.31 C28.23 42.67 27.50 43.96 26.73 44.74 C25.96 45.52 24.91 46.00 24.00 46.00 C23.09 46.00 22.04 45.52 21.27 44.74 C20.50 43.96 19.77 42.67 19.36 41.31 C18.95 39.95 19.52 36.86 18.80 36.56 C18.08 36.27 16.30 38.85 15.04 39.52 C13.79 40.19 12.37 40.59 11.27 40.59 C10.17 40.60 9.09 40.20 8.44 39.56 C7.80 38.91 7.40 37.83 7.41 36.73 C7.41 35.63 7.81 34.21 8.48 32.96 C9.15 31.70 11.73 29.92 11.44 29.20 C11.14 28.48 8.05 29.05 6.69 28.64 C5.33 28.23 4.04 27.50 3.26 26.73 C2.48 25.96 2.00 24.91 2.00 24.00 C2.00 23.09 2.48 22.04 3.26 21.27 C4.04 20.50 5.33 19.77 6.69 19.36 C8.05 18.95 11.14 19.52 11.44 18.80 C11.73 18.08 9.15 16.30 8.48 15.04 C7.81 13.79 7.41 12.37 7.41 11.27 C7.40 10.17 7.80 9.09 8.44 8.44 C9.09 7.80 10.17 7.40 11.27 7.41 C12.37 7.41 13.79 7.81 15.04 8.48 C16.30 9.15 18.08 11.73 18.80 11.44 C19.52 11.14 18.95 8.05 19.36 6.69 C19.77 5.33 20.50 4.04 21.27 3.26 C22.04 2.48 23.09 2.00 24.00 2.00 Z';

type LoadingIndicatorProps = {
  size?: number;
  color?: string;
};

export function LoadingIndicator({
  size = 48,
  color = colors.accent,
}: LoadingIndicatorProps) {
  const reduceMotion = useReducedMotion();
  const rotation = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(rotation);
      cancelAnimation(scale);
      rotation.value = 0;
      scale.value = 1;
      return;
    }

    rotation.value = 0;
    rotation.value = withRepeat(
      withTiming(360, { duration: 1400, easing: Easing.linear }),
      -1,
      false
    );
    scale.value = withRepeat(
      withSequence(
        withTiming(0.9, { duration: 700, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(rotation);
      cancelAnimation(scale);
    };
  }, [reduceMotion, rotation, scale]);

  const spin = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }, { scale: scale.value }],
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={{ width: size, height: size }}
    >
      <Animated.View style={[styles.spin, spin]}>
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
