import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { CapybaraWelcome } from '@/components/Mascot/CapybaraWelcome';
import { Screen } from '@/components/Screen';
import { getToolColor, getToolInitials } from '@/constants/tools';
import { colors, fonts, radius, shadow, spacing, typography } from '@/constants/theme';
const ROWS: { toolId: keyof typeof TOOL_NAME; title: string }[][] = [
  [
    { toolId: 'claude', title: 'Projects can now share files' },
    { toolId: 'figma', title: 'Auto layout gets wrap support' },
  ],
  [
    { toolId: 'figma', title: 'Auto layout gets wrap support' },
    { toolId: 'cursor', title: 'Background agents now run in parallel' },
    { toolId: 'figma', title: 'Auto layout gets wrap support' },
  ],
  [
    { toolId: 'claude', title: 'Projects can now share files' },
    { toolId: 'chatgpt', title: 'Memory now works across projects' },
  ],
];

export default function WelcomeScreen() {
  return (
    <Screen
      scroll={false}
      style={styles.screen}
      footer={
        <Button
          label="Get started"
          onPress={() => router.push('/onboarding/role')}
        />
      }
    >
      <View style={styles.hero}>
        <View style={styles.wash} />
        <ChipRow items={ROWS[0]} />
        <ChipRow items={ROWS[1]} wide />
        <CapybaraWelcome width={176} />
        <ChipRow items={ROWS[2]} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>Only the AI updates that matter to you.</Text>
        <Text style={styles.subtitle}>
          A calm 2-minute briefing, filtered for your tools.
        </Text>
      </View>
    </Screen>
  );
}

function ChipRow({
  items,
  wide = false,
}: {
  items: { toolId: keyof typeof TOOL_NAME; title: string }[];
  wide?: boolean;
}) {
  return (
    <View style={[styles.row, wide && styles.rowWide]}>
      {items.map((item, index) => (
        <UpdateChip key={`${item.toolId}-${index}`} {...item} />
      ))}
    </View>
  );
}

function UpdateChip({
  toolId,
  title,
}: {
  toolId: keyof typeof TOOL_NAME;
  title: string;
}) {
  const color = getToolColor(toolId);
  return (
    <View style={styles.chip}>
      <View style={[styles.mark, { backgroundColor: color.tint }]}>
        <Text style={[styles.markText, { color: color.ink }]}>
          {getToolInitials(TOOL_NAME[toolId])}
        </Text>
      </View>
      <Text style={styles.chipTitle} numberOfLines={2}>
        {title}
      </Text>
    </View>
  );
}

const TOOL_NAME: Record<'chatgpt' | 'claude' | 'figma' | 'cursor', string> = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  figma: 'Figma',
  cursor: 'Cursor',
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 0,
    gap: 0,
  },
  hero: {
    flex: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  wash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 160,
    backgroundColor: 'rgba(237, 217, 193, 0.43)',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
  },
  rowWide: {
    alignSelf: 'stretch',
    marginHorizontal: -48,
    justifyContent: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 12,
    maxWidth: 220,
    ...shadow.soft,
  },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
  },
  chipTitle: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.foreground,
    width: 140,
  },
  copy: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 30,
    color: colors.foreground,
  },
  subtitle: {
    ...typography.body,
    color: colors.mutedForeground,
  },
});
