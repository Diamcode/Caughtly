import { Pressable, StyleSheet, View } from 'react-native';
import {
  GlassView,
  isGlassEffectAPIAvailable,
} from 'expo-glass-effect';
import { SymbolView } from 'expo-symbols';

import { colors, radius } from '@/constants/theme';

const SIZE = 44;

type GlassChevronButtonProps = {
  direction: 'left' | 'right';
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel: string;
};

export function GlassChevronButton({
  direction,
  onPress,
  disabled = false,
  accessibilityLabel,
}: GlassChevronButtonProps) {
  const glass = isGlassEffectAPIAvailable();
  const chevron = (
    <SymbolView
      name={direction === 'left' ? 'chevron.left' : 'chevron.right'}
      size={18}
      weight="semibold"
      tintColor={disabled ? colors.mutedForeground : colors.foreground}
    />
  );

  const button = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.hit}
    >
      {chevron}
    </Pressable>
  );

  if (!glass) {
    return <View style={styles.fallback}>{button}</View>;
  }

  return (
    <GlassView
      glassEffectStyle="regular"
      colorScheme="light"
      style={styles.glass}
    >
      {button}
    </GlassView>
  );
}

const styles = StyleSheet.create({
  glass: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  fallback: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.full,
    backgroundColor: colors.muted,
    overflow: 'hidden',
  },
  hit: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
