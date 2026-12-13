import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';

import { colors, shadow, spacing, typography } from '@/constants/theme';

const HOLD_MS = 2500;
const IN_MS = 560;
const OUT_MS = 460;
const HEIGHT_FALLBACK = 80;
const EASE_ENTER = Easing.bezier(0.33, 0, 0.2, 1);
const EASE_EXIT = Easing.bezier(0.4, 0, 0.6, 1);

export type SnackbarToast = {
  id: number;
  message: string;
};

export function Snackbar({
  toast,
  onDismiss,
}: {
  toast: SnackbarToast | null;
  onDismiss: (id: number) => void;
}) {
  const reduceMotion = useReducedMotion();
  const { top: topInset } = useSafeAreaInsets();
  const barHeightRef = useRef(HEIGHT_FALLBACK);
  const playingIdRef = useRef<number | null>(null);
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-(HEIGHT_FALLBACK + topInset));
  const top = topInset + spacing.sm;
  const exitRef = useRef<() => void>(() => {});
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const toastId = toast?.id ?? null;

  useEffect(() => {
    if (toastId == null) {
      playingIdRef.current = null;
      return;
    }
    if (playingIdRef.current === toastId) return;

    cancelAnimation(opacity);
    cancelAnimation(translateY);

    let exiting = false;
    playingIdRef.current = toastId;
    const enterHiddenY = -(HEIGHT_FALLBACK + topInset);

    const finish = () => {
      onDismissRef.current(toastId);
    };

    const runExit = () => {
      if (exiting) return;
      exiting = true;
      if (reduceMotion) {
        opacity.value = withTiming(0, { duration: OUT_MS, easing: EASE_EXIT }, (finished) => {
          if (finished) runOnJS(finish)();
        });
        return;
      }
      opacity.value = withTiming(0, { duration: OUT_MS, easing: EASE_EXIT });
      translateY.value = withTiming(
        -(barHeightRef.current + topInset),
        { duration: OUT_MS, easing: EASE_EXIT },
        (finished) => {
          if (finished) runOnJS(finish)();
        },
      );
    };

    exitRef.current = runExit;

    if (reduceMotion) {
      translateY.value = 0;
      opacity.value = withTiming(1, { duration: IN_MS, easing: EASE_ENTER });
    } else {
      translateY.value = enterHiddenY;
      opacity.value = withTiming(1, { duration: IN_MS, easing: EASE_ENTER });
      translateY.value = withTiming(0, {
        duration: IN_MS,
        easing: EASE_ENTER,
      });
    }

    const hide = setTimeout(runExit, HOLD_MS);

    return () => {
      clearTimeout(hide);
      cancelAnimation(opacity);
      cancelAnimation(translateY);
    };
  }, [opacity, reduceMotion, toastId, topInset, translateY]);

  const motion = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!toast) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      onLayout={(event) => {
        const next = Math.round(event.nativeEvent.layout.height);
        if (next > 0) barHeightRef.current = next;
      }}
      style={[styles.bar, { top, zIndex: 100 }, motion]}
    >
      <Text style={styles.message}>{toast.message}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        hitSlop={8}
        onPress={() => exitRef.current()}
        style={({ pressed }) => [styles.dismiss, pressed && styles.dismissPressed]}
      >
        <SymbolView
          name={{ ios: 'xmark', android: 'close', web: 'close' }}
          size={16}
          tintColor={colors.accentForeground}
          weight="semibold"
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.foreground,
    borderRadius: 16,
    paddingVertical: spacing.sm + 2,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    ...shadow.soft,
  },
  message: {
    ...typography.body,
    color: colors.accentForeground,
    flex: 1,
    textAlign: 'left',
  },
  dismiss: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissPressed: {
    opacity: 0.6,
  },
});
