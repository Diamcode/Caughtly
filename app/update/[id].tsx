import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { getToolColor, getToolInitials } from '@/constants/tools';
import { useBriefingUi } from '@/context/BriefingUiProvider';
import { usePrefs } from '@/context/PrefsProvider';
import { useUpdates } from '@/context/UpdatesProvider';
import {
  formatTimeAgo,
  getUpdateById,
} from '@/data/updates';
import {
  forYouLine,
  nextInBriefing,
  selectDay,
} from '@/lib/briefing';
import { activeTools } from '@/lib/prefs';
import { useEntitlement } from '@/lib/useEntitlement';

export default function UpdateDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { prefs } = usePrefs();
  const { isPro } = useEntitlement();
  const { isExpanded } = useBriefingUi();
  const { updates, status, retry } = useUpdates();
  const roles = prefs.roles;
  const updateId = typeof id === 'string' ? id : '';
  const update = getUpdateById(updates, updateId);
  const pickedTools = useMemo(() => activeTools(prefs, isPro), [isPro, prefs]);

  if (!update) {
    if (status === 'loading') {
      return (
        <Screen title="Update" edges={['left', 'right']}>
          <Text style={styles.muted}>Loading updates…</Text>
        </Screen>
      );
    }
    if (status === 'error') {
      return (
        <Screen title="Update" edges={['left', 'right']}>
          <Text style={styles.muted}>Check your connection and try again.</Text>
          <View style={styles.retry}>
            <Button label="Try again" onPress={retry} />
          </View>
        </Screen>
      );
    }
    return (
      <Screen title="Not found" edges={['left', 'right']}>
        <Text style={styles.muted}>This update isn't available anymore.</Text>
      </Screen>
    );
  }

  const forYou = forYouLine(update, roles);
  const timeAgo = formatTimeAgo(update.publishedAt);
  const { ink } = getToolColor(update.toolId);
  const selection = selectDay(updates, update.publishedAt, {
    roles,
    pickedTools,
  });
  const next = nextInBriefing(selection, update.id, {
    expanded: isExpanded(update.publishedAt),
  });

  const copyPrompt = async () => {
    if (!update.prompt) return;
    await Clipboard.setStringAsync(update.prompt);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const openSource = () => {
    WebBrowser.openBrowserAsync(update.sourceUrl);
  };

  return (
    <>
      <Stack.Screen options={{ title: update.toolName }} />
      <Screen edges={['left', 'right']}>
        <View style={styles.meta}>
          <View style={[styles.chip, { backgroundColor: ink }]}>
            <Text style={styles.chipText}>
              {getToolInitials(update.toolName)}
            </Text>
          </View>
          <Text style={styles.tool}>{update.toolName}</Text>
          <Text style={styles.dot}>·</Text>
          <Text style={styles.time}>{timeAgo}</Text>
        </View>

        <Text style={styles.title}>{update.title}</Text>

        <View style={styles.section}>
          <Text style={styles.label}>For you</Text>
          <Text style={styles.forYou}>{forYou}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>What changed</Text>
          {update.changes.map((item) => (
            <View key={item} style={styles.bulletRow}>
              <Text style={styles.bullet}>·</Text>
              <Text style={styles.bulletText}>{item}</Text>
            </View>
          ))}
        </View>

        {update.steps && update.steps.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.label}>Try this</Text>
            {update.steps.map((step, i) => (
              <View key={step} style={styles.bulletRow}>
                <Text style={styles.stepNum}>{i + 1}.</Text>
                <Text style={styles.bulletText}>{step}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {update.prompt ? (
          <View style={styles.section}>
            <Text style={styles.label}>Prompt</Text>
            <View style={styles.promptBox}>
              <Text style={styles.promptText}>{update.prompt}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={copyPrompt}
              style={({ pressed }) => [
                styles.copyBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.copyBtnText}>Copy prompt</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="link"
          onPress={openSource}
          style={({ pressed }) => [styles.source, pressed && styles.pressed]}
        >
          <Text style={styles.sourceText}>Official source →</Text>
        </Pressable>

        {next ? (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/update/[id]',
                params: { id: next.id },
              })
            }
            style={({ pressed }) => [
              styles.nextBlock,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.nextLabel}>Next</Text>
            <Text style={styles.nextTitle} numberOfLines={2}>
              {next.title}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.nextBlock}>
            <Text style={styles.nextLabel}>Next</Text>
            <Text style={styles.nextDone}>You&apos;re at the end of this briefing.</Text>
          </View>
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    color: '#FFFFFF',
  },
  tool: {
    ...typography.bodyBold,
    color: colors.foreground,
  },
  dot: {
    color: colors.mutedForeground,
  },
  time: {
    ...typography.caption,
    color: colors.mutedForeground,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.4,
    color: colors.foreground,
    marginTop: spacing.sm,
  },
  section: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  label: {
    ...typography.label,
    color: colors.mutedForeground,
  },
  forYou: {
    fontSize: 18,
    lineHeight: 28,
    color: colors.foreground,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: spacing.sm,
  },
  bullet: {
    ...typography.body,
    color: colors.mutedForeground,
    width: 12,
  },
  stepNum: {
    ...typography.bodyBold,
    color: colors.mutedForeground,
    width: 22,
  },
  bulletText: {
    ...typography.body,
    flex: 1,
    color: colors.foreground,
  },
  promptBox: {
    backgroundColor: colors.muted,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  promptText: {
    ...typography.body,
    color: colors.foreground,
  },
  copyBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    backgroundColor: colors.foreground,
  },
  copyBtnText: {
    ...typography.bodyBold,
    color: colors.accentForeground,
  },
  source: {
    marginTop: spacing.lg,
    paddingVertical: spacing.sm,
  },
  sourceText: {
    ...typography.bodyBold,
    color: colors.foreground,
    textDecorationLine: 'underline',
  },
  nextBlock: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: 6,
  },
  nextLabel: {
    ...typography.label,
    color: colors.mutedForeground,
  },
  nextTitle: {
    ...typography.heading,
    color: colors.foreground,
  },
  nextDone: {
    ...typography.body,
    color: colors.mutedForeground,
  },
  muted: {
    ...typography.body,
    color: colors.mutedForeground,
  },
  retry: {
    marginTop: spacing.lg,
    alignSelf: 'stretch',
  },
  pressed: {
    opacity: 0.75,
  },
});
