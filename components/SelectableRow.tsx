import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { colors, radius, spacing, typography } from '@/constants/theme';

type SelectableRowProps = {
  title: string;
  detail?: string;
  selected: boolean;
  locked?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

export function SelectableRow({
  title,
  detail,
  selected,
  locked = false,
  disabled = false,
  onPress,
}: SelectableRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: selected && !locked, disabled: disabled || locked }}
      accessibilityHint={locked ? 'Locked on the free plan. Opens paywall.' : undefined}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        selected && !locked && styles.rowSelected,
        disabled && styles.rowDisabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      {locked ? (
        <SymbolView
          name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
          size={18}
          tintColor={colors.mutedForeground}
          weight="semibold"
        />
      ) : selected ? (
        <SymbolView
          name={{ ios: 'checkmark', android: 'check', web: 'check' }}
          size={18}
          tintColor={colors.accent}
          weight="semibold"
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.muted,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowSelected: {
    backgroundColor: colors.lavender,
    borderColor: colors.accentSoft,
  },
  rowDisabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.85,
  },
  copy: {
    flex: 1,
    gap: 4,
  },
  title: {
    ...typography.bodyBold,
    color: colors.foreground,
  },
  detail: {
    ...typography.caption,
    color: colors.mutedForeground,
  },
});
