import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { BriefingCard } from '@/components/BriefingListRow';
import { UpdateCard } from '@/components/UpdateCard';
import { colors, spacing, typography } from '@/constants/theme';
import { useBriefingUi } from '@/context/BriefingUiProvider';
import type { Role, Update } from '@/data/types';
import { PAYWALL_ENABLED, type DaySelection, type ToolMore } from '@/lib/briefing';

type Variant = 'today' | 'calendar';

type DayBriefingProps = {
  iso: string;
  role: Role;
  selection: DaySelection;
  variant: Variant;
};

export function DayBriefing({ iso, role, selection, variant }: DayBriefingProps) {
  const { isExpanded, toggleExpanded } = useBriefingUi();

  const open = (id: string) => {
    router.push({ pathname: '/update/[id]', params: { id } });
  };

  return (
    <View style={styles.root}>
      {selection.main.length > 0 ? (
        <View style={styles.mainStack}>
          {selection.main.map((update) => (
            <Card
              key={update.id}
              update={update}
              variant={variant}
              role={role}
              full
              onOpen={open}
            />
          ))}
        </View>
      ) : null}

      {selection.more.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>More from your tools</Text>
          {selection.more.map((group) => (
            <ToolMoreGroup
              key={group.toolId}
              group={group}
              role={role}
              variant={variant}
              expanded={isExpanded(iso, group.toolId)}
              onToggle={() => toggleExpanded(iso, group.toolId)}
              onOpen={open}
            />
          ))}
        </View>
      ) : null}

      {selection.worthKnowing ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Worth knowing</Text>
          <Card
            update={selection.worthKnowing}
            variant={variant}
            role={role}
            full
            onOpen={open}
          />
        </View>
      ) : null}
    </View>
  );
}

function ToolMoreGroup({
  group,
  role,
  variant,
  expanded,
  onToggle,
  onOpen,
}: {
  group: ToolMore;
  role: Role;
  variant: Variant;
  expanded: boolean;
  onToggle: () => void;
  onOpen: (id: string) => void;
}) {
  const hidden = group.rest.length;
  const showRest = expanded && !PAYWALL_ENABLED;

  return (
    <View style={styles.group}>
      <Text style={styles.toolLabel}>{group.toolName}</Text>
      <View style={styles.compactStack}>
        {group.preview.map((update) => (
          <Card
            key={update.id}
            update={update}
            variant={variant}
            role={role}
            full={variant === 'calendar'}
            onOpen={onOpen}
          />
        ))}
        {showRest
          ? group.rest.map((update) => (
              <Card
                key={update.id}
                update={update}
                variant={variant}
                role={role}
                full={variant === 'calendar'}
                onOpen={onOpen}
              />
            ))
          : null}
      </View>
      {hidden > 0 && PAYWALL_ENABLED ? (
        <View style={styles.locked}>
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.faded}
          >
            {group.rest.map((update) => (
              <Card
                key={update.id}
                update={update}
                variant={variant}
                role={role}
                full={variant === 'calendar'}
                onOpen={onOpen}
                locked
              />
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={unlockLabel(hidden, group.toolName)}
            onPress={() => router.push('/more-paywall')}
            style={({ pressed }) => [styles.showAll, pressed && styles.pressed]}
          >
            <Text style={styles.showAllText}>
              {unlockLabel(hidden, group.toolName)}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {hidden > 0 && !PAYWALL_ENABLED ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            expanded
              ? `Show fewer ${group.toolName} updates`
              : `Show all ${group.toolName} updates`
          }
          onPress={onToggle}
          style={({ pressed }) => [styles.showAll, pressed && styles.pressed]}
        >
          <Text style={styles.showAllText}>
            {expanded ? 'Show less' : 'Show all'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Card({
  update,
  variant,
  role,
  full,
  locked = false,
  onOpen,
}: {
  update: Update;
  variant: Variant;
  role: Role;
  full: boolean;
  locked?: boolean;
  onOpen: (id: string) => void;
}) {
  const open = locked ? undefined : () => onOpen(update.id);

  if (variant === 'calendar') {
    return (
      <View pointerEvents={locked ? 'none' : 'auto'}>
        <UpdateCard update={update} onPress={open ?? (() => {})} />
      </View>
    );
  }

  if (full) {
    return (
      <BriefingCard
        update={update}
        role={role}
        onPress={open ?? (() => {})}
      />
    );
  }

  return (
    <BriefingCard
      compact
      stretch
      update={update}
      onPress={open}
    />
  );
}

function unlockLabel(count: number, toolName: string): string {
  const noun = count === 1 ? 'update' : 'updates';
  return `Unlock ${count} more ${toolName} ${noun}`;
}

const styles = StyleSheet.create({
  root: {
    gap: spacing.lg,
  },
  section: {
    gap: spacing.md,
  },
  group: {
    gap: spacing.sm,
  },
  mainStack: {
    gap: spacing.md,
  },
  compactStack: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.foreground,
  },
  toolLabel: {
    ...typography.label,
    color: colors.mutedForeground,
  },
  showAll: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
  },
  showAllText: {
    ...typography.bodyBold,
    color: colors.foreground,
  },
  pressed: {
    opacity: 0.7,
  },
  locked: {
    gap: spacing.sm,
  },
  faded: {
    opacity: 0.4,
    gap: spacing.sm,
  },
});
