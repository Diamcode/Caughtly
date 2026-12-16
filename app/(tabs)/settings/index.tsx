import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import { MoreMenu } from '@/components/MoreMenu';
import { Screen } from '@/components/Screen';
import { usePrefs } from '@/context/PrefsProvider';
import { useUpdates } from '@/context/UpdatesProvider';
import {
  colors,
  radius,
  shadow,
  spacing,
  typography,
} from '@/constants/theme';
import { rolesLabel } from '@/data/updates';
import { countFollowedUpdatesThisWeek } from '@/lib/briefing';
import { turnOffNotificationsIfDenied } from '@/lib/notifications';
import { activeTools, catchUpTimeLabel, toolNames } from '@/lib/prefs';
import { useEntitlement } from '@/lib/useEntitlement';

export default function SettingsScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { isPro } = useEntitlement();
  const { updates } = useUpdates();

  useFocusEffect(
    useCallback(() => {
      void turnOffNotificationsIfDenied(prefs.notifications, () => {
        setPrefs({ notifications: false });
      });
    }, [prefs.notifications, setPrefs])
  );
  const weekCount = countFollowedUpdatesThisWeek(
    updates,
    activeTools(prefs, isPro)
  );
  const rolesText = prefs.roles.length === 0 ? '' : rolesLabel(prefs.roles);

  return (
    <Screen tabClearance>
      <View style={styles.topRow}>
        {rolesText ? (
          <View style={styles.namePill}>
            <Text style={styles.nameText}>{rolesText}</Text>
          </View>
        ) : (
          <View />
        )}
        <MoreMenu />
      </View>

      <Text style={styles.hero}>Your Caughtly</Text>
      <Text style={styles.sub}>
        Change how Caughtly filters and delivers updates.
      </Text>

      <View style={styles.insightCard}>
        <Text style={styles.insightTitle}>Your week</Text>
        <View style={styles.statRow}>
          <View style={[styles.stat, { backgroundColor: colors.lavender }]}>
            <Text style={styles.statValue}>{weekCount}</Text>
            <Text style={styles.statLabel}>UPDATES THIS WEEK</Text>
          </View>
          <View style={[styles.stat, { backgroundColor: colors.mist }]}>
            <Text style={styles.statValue}>{prefs.tools.length}</Text>
            <Text style={styles.statLabel}>TOOLS FOLLOWED</Text>
          </View>
        </View>
      </View>

      <View style={styles.prefs}>
        <PrefRow
          label="What you do"
          value={rolesLabel(prefs.roles)}
          onPress={() => router.push('/settings/role')}
        />
        <PrefRow
          label="Tools"
          value={toolNames(prefs.tools)}
          onPress={() => router.push('/settings/tools')}
        />
        <PrefRow
          label="Catch-up time"
          value={catchUpTimeLabel(prefs.catchUpTime)}
          onPress={() => router.push('/settings/catch-up')}
        />
        <PrefRow
          label="Notifications"
          value={prefs.notifications ? 'On' : 'Off'}
          last
          onPress={() => router.push('/settings/notifications')}
        />
      </View>
    </Screen>
  );
}

function PrefRow({
  label,
  value,
  last,
  onPress,
}: {
  label: string;
  value: string;
  last?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.prefRow,
        !last && styles.prefBorder,
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={styles.prefCopy}>
        <Text style={styles.prefLabel}>{label}</Text>
        <Text style={styles.prefValue}>{value}</Text>
      </View>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        size={14}
        tintColor={colors.mutedForeground}
        weight="semibold"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  namePill: {
    backgroundColor: colors.card,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    ...shadow.soft,
  },
  nameText: {
    ...typography.bodyBold,
    color: colors.foreground,
  },
  hero: {
    ...typography.displaySmall,
    color: colors.foreground,
    marginTop: spacing.sm,
  },
  sub: {
    ...typography.body,
    color: colors.mutedForeground,
    marginTop: -spacing.sm,
  },
  insightCard: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow.soft,
  },
  insightTitle: {
    ...typography.displaySmall,
    fontSize: 22,
    lineHeight: 28,
    color: colors.foreground,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stat: {
    flex: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  statValue: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.foreground,
  },
  statLabel: {
    ...typography.label,
    color: colors.mutedForeground,
  },
  prefs: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadow.soft,
  },
  prefRow: {
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  prefCopy: {
    flex: 1,
    gap: 4,
  },
  prefBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  prefLabel: {
    ...typography.caption,
    color: colors.mutedForeground,
  },
  prefValue: {
    ...typography.body,
    color: colors.foreground,
  },
});
