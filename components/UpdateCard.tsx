import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Update } from '@/data/types';
import { getToolColor, getToolInitials } from '@/constants/tools';
import { colors, radius, shadow, spacing, typography } from '@/constants/theme';

type UpdateCardProps = {
  update: Update;
  onPress: () => void;
};

/** Compact card used on Calendar — shares tool colors with the briefing. */
export function UpdateCard({ update, onPress }: UpdateCardProps) {
  const { tint, ink } = getToolColor(update.toolId);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={[styles.edge, { backgroundColor: tint }]} />
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: ink }]}>
          <Text style={styles.iconLetter}>
            {getToolInitials(update.toolName)}
          </Text>
        </View>
        <View style={styles.body}>
          <Text style={[styles.tool, { color: ink }]}>{update.toolName}</Text>
          <Text style={styles.title} numberOfLines={2}>
            {update.title}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadow.soft,
  },
  pressed: {
    opacity: 0.92,
  },
  edge: {
    height: 3,
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
  },
  icon: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLetter: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  body: {
    flex: 1,
    gap: 4,
  },
  tool: {
    ...typography.label,
  },
  title: {
    ...typography.heading,
    color: colors.foreground,
  },
});
