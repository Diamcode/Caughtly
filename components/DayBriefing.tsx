import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { BriefingCard } from '@/components/BriefingListRow';
import { UpdateCard } from '@/components/UpdateCard';
import { colors, spacing, typography } from '@/constants/theme';
import { useBriefingUi } from '@/context/BriefingUiProvider';
import type { Role, Update } from '@/data/types';
import type { DaySelection } from '@/lib/briefing';

type Variant = 'today' | 'calendar';

type DayBriefingProps = {
  iso: string;
  roles: Role[];
  selection: DaySelection;
  variant: Variant;
};

export function DayBriefing({ iso, roles, selection, variant }: DayBriefingProps) {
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
              roles={roles}
              onOpen={open}
            />
          ))}
        </View>
      ) : null}

      {selection.more.length > 0 ? (
        <MoreUpdates
          iso={iso}
          roles={roles}
          updates={selection.more}
          variant={variant}
          quiet={false}
        />
      ) : null}

      {selection.worthKnowing ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Worth knowing</Text>
          <Card
            update={selection.worthKnowing}
            variant={variant}
            roles={roles}
            onOpen={open}
          />
        </View>
      ) : null}
    </View>
  );
}

export function MoreUpdates({
  iso,
  roles,
  updates,
  variant,
  quiet,
}: {
  iso: string;
  roles: Role[];
  updates: Update[];
  variant: Variant;
  quiet: boolean;
}) {
  const { isExpanded, toggleExpanded } = useBriefingUi();
  const expanded = isExpanded(iso);
  const label = moreLabel(updates.length, quiet);

  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={expanded ? `Hide ${label}` : `Show ${label}`}
        onPress={() => toggleExpanded(iso)}
        style={({ pressed }) => [styles.showAll, pressed && styles.pressed]}
      >
        <Text style={styles.showAllText}>{label}</Text>
      </Pressable>
      {expanded ? (
        <View style={styles.mainStack}>
          {updates.map((update) => (
            <Card
              key={update.id}
              update={update}
              variant={variant}
              roles={roles}
              onOpen={(id) => router.push({ pathname: '/update/[id]', params: { id } })}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function moreLabel(count: number, quiet: boolean): string {
  if (quiet) {
    return count === 1
      ? '1 other update from your tools'
      : `${count} other updates from your tools`;
  }
  return count === 1 ? '1 more from your tools' : `${count} more from your tools`;
}

function Card({
  update,
  variant,
  roles,
  onOpen,
}: {
  update: Update;
  variant: Variant;
  roles: Role[];
  onOpen: (id: string) => void;
}) {
  const open = () => onOpen(update.id);

  if (variant === 'calendar') {
    return <UpdateCard update={update} onPress={open} />;
  }

  return <BriefingCard update={update} roles={roles} onPress={open} />;
}

const styles = StyleSheet.create({
  root: {
    gap: spacing.lg,
  },
  section: {
    gap: spacing.md,
    alignSelf: 'stretch',
  },
  mainStack: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.foreground,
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
});
