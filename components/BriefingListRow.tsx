import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import type { Role, Update } from '@/data/types';
import { cardTakeaway } from '@/lib/briefing';
import { formatTimeAgo } from '@/data/updates';
import { getToolColor, getToolInitials } from '@/constants/tools';
import { colors, fonts, radius, shadow, spacing, typography } from '@/constants/theme';

type CompactCardProps = {
  compact: true;
  stretch?: boolean;
  update: Pick<Update, 'toolId' | 'toolName' | 'title'>;
  role?: never;
  onPress?: () => void;
};

type FullCardProps = {
  compact?: false;
  update: Update;
  roles: Role[];
  onPress: () => void;
};

type BriefingCardProps = CompactCardProps | FullCardProps;

function ToolChip({ toolId, toolName }: { toolId: Update['toolId']; toolName: string }) {
  const { tint, ink } = getToolColor(toolId);
  return (
    <View style={[styles.chip, { backgroundColor: tint }]}>
      <Text style={[styles.chipText, { color: ink }]}>
        {getToolInitials(toolName)}
      </Text>
    </View>
  );
}

/** Soft white update card — matches the original Today mock. */
export function BriefingCard(props: BriefingCardProps) {
  if (props.compact) {
    return <CompactBriefingCard {...props} />;
  }

  const { update, roles, onPress } = props;
  const timeAgo = formatTimeAgo(update.publishedAt, update.publishedHour);
  const isBig = update.impact === 'Big';
  const takeaway = cardTakeaway(update, roles);

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <Pressable
      accessibilityRole="button"
      onPress={handlePress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.metaRow}>
        <View style={styles.toolRow}>
          <ToolChip toolId={update.toolId} toolName={update.toolName} />
          <Text style={styles.toolName}>{update.toolName}</Text>
          <Text style={styles.time}>· {timeAgo}</Text>
        </View>
        <Text style={[styles.impact, isBig && styles.impactBig]}>
          {update.impact}
        </Text>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {update.title}
      </Text>

      <View style={[styles.takeawayRow, isBig && styles.takeawayAccent]}>
        <Text
          style={styles.takeaway}
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          {takeaway.personalized ? (
            <Text style={styles.takeawayLabel}>For you: </Text>
          ) : null}
          {takeaway.text}
        </Text>
      </View>
    </Pressable>
  );
}

function CompactBriefingCard({
  update,
  onPress,
  stretch = false,
}: {
  update: CompactCardProps['update'];
  onPress?: () => void;
  stretch?: boolean;
}) {
  const cardStyle = [
    styles.card,
    styles.compactCard,
    stretch && styles.compactStretch,
  ];
  const body = (
    <View style={styles.toolRow}>
      <ToolChip toolId={update.toolId} toolName={update.toolName} />
      <Text style={styles.compactTitle} numberOfLines={1}>
        {update.title}
      </Text>
    </View>
  );

  if (!onPress) {
    return (
      <View style={cardStyle} pointerEvents="none">
        {body}
      </View>
    );
  }

  const handlePress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <Pressable
      accessibilityRole="button"
      onPress={handlePress}
      style={({ pressed }) => [...cardStyle, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

type CaughtUpBlockProps = {
  quiet?: boolean;
};

export function CaughtUpBlock({ quiet = false }: CaughtUpBlockProps) {
  return (
    <View style={styles.caughtUp}>
      <Text style={styles.caughtUpEmoji}>{quiet ? '🌿' : '☕'}</Text>
      <Text style={styles.caughtUpTitle}>
        {quiet
          ? "Nothing new for you today. You're good."
          : "That's everything for today."}
      </Text>
      <Text style={styles.caughtUpSub}>Next briefing tomorrow at 8:00.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: spacing.md + 4,
    gap: 8,
    ...shadow.soft,
  },
  pressed: {
    opacity: 0.85,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  chip: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  toolName: {
    ...typography.bodyBold,
    fontSize: 14,
    color: colors.foreground,
  },
  time: {
    ...typography.caption,
    color: colors.mutedForeground,
  },
  impact: {
    ...typography.label,
    color: colors.mutedForeground,
    textTransform: 'none',
    letterSpacing: 0.2,
  },
  impactBig: {
    color: colors.accentForeground,
    backgroundColor: colors.foreground,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  compactCard: {
    padding: spacing.sm + 2,
    gap: 0,
    maxWidth: 220,
  },
  compactStretch: {
    maxWidth: '100%',
    alignSelf: 'stretch',
  },
  compactTitle: {
    ...typography.heading,
    fontSize: 14,
    lineHeight: 18,
    color: colors.foreground,
    flexShrink: 1,
  },
  title: {
    ...typography.heading,
    fontSize: 17,
    lineHeight: 24,
    color: colors.foreground,
  },
  takeawayRow: {
    marginTop: 0,
  },
  takeawayAccent: {
    borderLeftWidth: 2,
    borderLeftColor: colors.accent,
    paddingLeft: 10,
  },
  takeaway: {
    ...typography.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.mutedForeground,
  },
  takeawayLabel: {
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  caughtUp: {
    marginTop: spacing.xl,
    backgroundColor: colors.cream,
    borderRadius: 20,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  caughtUpEmoji: {
    fontSize: 40,
    marginBottom: 4,
  },
  caughtUpTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 30,
    textAlign: 'center',
    color: colors.foreground,
  },
  caughtUpSub: {
    ...typography.body,
    textAlign: 'center',
    color: colors.mutedForeground,
  },
});
