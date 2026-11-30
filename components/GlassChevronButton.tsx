import { Pressable, StyleSheet } from 'react-native';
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
  const material = direction === 'left' ? 'chevron_left' : 'chevron_right';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.hit,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <SymbolView
        name={{ ios: 'chevron.left', android: material, web: material }}
        size={18}
        weight="semibold"
        tintColor={disabled ? colors.mutedForeground : colors.foreground}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.full,
    backgroundColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.35,
  },
});
