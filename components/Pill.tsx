import { StyleSheet, Text, View, ViewStyle } from 'react-native';

import { colors, radius, spacing, typography } from '@/constants/theme';

type PillProps = {
  label: string;
  backgroundColor?: string;
  color?: string;
  style?: ViewStyle;
};

export function Pill({
  label,
  backgroundColor = colors.muted,
  color = colors.foreground,
  style,
}: PillProps) {
  return (
    <View style={[styles.pill, { backgroundColor }, style]}>
      <Text style={[styles.label, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.full,
  },
  label: {
    ...typography.label,
  },
});
