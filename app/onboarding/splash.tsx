import { useEffect } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/constants/theme';

const HOLD_MS = 1200;
const REDUCED_HOLD_MS = 1000;
const FADE_MS = 250;
/** Same square the native splash plugin uses when imageWidth is unset. */
const MARK_SIZE = 100;

export default function OnboardingSplash() {
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion == null) return;

    const go = () => {
      router.replace('/onboarding/welcome');
    };

    const timer = setTimeout(() => {
      if (reduceMotion) {
        go();
        return;
      }
      opacity.value = withTiming(0, { duration: FADE_MS }, (finished) => {
        if (finished) runOnJS(go)();
      });
    }, reduceMotion ? REDUCED_HOLD_MS : HOLD_MS);

    return () => {
      clearTimeout(timer);
      cancelAnimation(opacity);
    };
  }, [opacity, reduceMotion]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <View style={styles.host}>
      <StatusBar style="dark" />
      <Animated.View
        accessibilityRole="image"
        accessibilityLabel="Caughtly"
        style={[
          styles.fill,
          fade,
          {
            top: -insets.top,
            width,
            height: height + insets.top,
          },
        ]}
      >
        <Image
          source={require('../../assets/images/splash-icon.png')}
          resizeMode="contain"
          style={styles.mark}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    flex: 1,
    backgroundColor: colors.accent,
  },
  fill: {
    position: 'absolute',
    left: 0,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    width: MARK_SIZE,
    height: MARK_SIZE,
  },
});
