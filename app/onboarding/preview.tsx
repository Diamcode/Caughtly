import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { BriefingCard } from '@/components/BriefingListRow';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { getToolInfo } from '@/constants/tools';
import { colors, spacing, typography } from '@/constants/theme';
import { usePrefs } from '@/context/PrefsProvider';
import { useUpdates } from '@/context/UpdatesProvider';
import type { Role, ToolId, Update } from '@/data/types';
import { roleLabel } from '@/data/updates';
import { compareBriefingUpdates } from '@/lib/briefing';
import { markOnboardingCompleted } from '@/lib/onboarding';

function toolList(ids: ToolId[]) {
  const names = ids.map((id) => getToolInfo(id)?.name ?? id);
  if (names.length === 0) return 'your tools';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function audience(roles: Role[]) {
  if (roles.length === 0) return 'you';
  if (roles.length === 1) return audienceOne(roles[0]);
  return `${audienceOne(roles[0])} and ${audienceOne(roles[1])}`;
}

function audienceOne(role: Role) {
  if (role === 'other') return 'you';
  if (role === 'product') return 'product';
  if (role === 'marketing') return 'marketing & content';
  return `${roleLabel(role).toLowerCase()}s`;
}

/** Prefer one card per selected tool, then fill up to 3. Then briefing order. */
function previewUpdates(
  items: Update[],
  tools: ToolId[],
  roles: Role[],
  limit = 3
): Update[] {
  const matched = items.filter((update) => tools.includes(update.toolId));
  const unique: Update[] = [];
  const seen = new Set<ToolId>();

  for (const update of matched) {
    if (seen.has(update.toolId)) continue;
    unique.push(update);
    seen.add(update.toolId);
    if (unique.length >= limit) {
      return unique.sort(compareBriefingUpdates(roles));
    }
  }

  for (const update of matched) {
    if (unique.some((item) => item.id === update.id)) continue;
    unique.push(update);
    if (unique.length >= limit) break;
  }

  return unique.sort(compareBriefingUpdates(roles));
}

export default function PreviewScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { updates, status } = useUpdates();
  const preview = useMemo(
    () => previewUpdates(updates, prefs.tools, prefs.roles, 3),
    [prefs.roles, prefs.tools, updates]
  );
  const waiting = preview.length === 0 && status === 'loading';
  const failed = preview.length === 0 && status === 'error';

  const onContinue = () => {
    setPrefs({ trackedTool: prefs.tools[0] ?? null });
    void markOnboardingCompleted()
      .catch(() => undefined)
      .then(() => {
        router.replace('/(tabs)/today');
      });
  };

  return (
    <Screen
      title="Here's what's changed for you"
      subtitle={`For ${audience(prefs.roles)} using ${toolList(prefs.tools)}`}
      edges={['left', 'right']}
      footer={<Button label="Continue" onPress={onContinue} />}
    >
      {waiting ? (
        <Text style={styles.status}>Loading updates…</Text>
      ) : null}
      {failed ? (
        <Text style={styles.status}>Couldn&apos;t load updates.</Text>
      ) : null}
      <View style={styles.list}>
        {preview.map((update) => (
          <BriefingCard key={update.id} update={update} roles={prefs.roles} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  status: {
    ...typography.body,
    color: colors.mutedForeground,
  },
});
