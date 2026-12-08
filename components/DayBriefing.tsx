import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { BriefingCard } from '@/components/BriefingListRow';
import { UpdateCard } from '@/components/UpdateCard';
import { colors, spacing } from '@/constants/theme';
import { useBriefingUi } from '@/context/BriefingUiProvider';
import type { Role, Update } from '@/data/types';
import {
  extraUpdates,
  moreUpdatesTitle,
  type DaySelection,
} from '@/lib/briefing';

type Variant = 'today' | 'calendar';

type DayBriefingProps = {
  iso: string;
  roles: Role[];
  selection: DaySelection;
  variant: Variant;
};

export function DayBriefing({ iso, roles, selection, variant }: DayBriefingProps) {
  const extras = extraUpdates(selection);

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
              onOpen={(id) => router.push({ pathname: '/update/[id]', params: { id } })}
            />
          ))}
        </View>
      ) : null}

      {extras.length > 0 ? (
        <MoreUpdates
          iso={iso}
          roles={roles}
          updates={extras}
          variant={variant}
          afterCards={selection.main.length > 0}
        />
      ) : null}
    </View>
  );
}

export function MoreUpdates({
  iso,
  roles,
  updates,
  variant,
  afterCards = false,
}: {
  iso: string;
  roles: Role[];
  updates: Update[];
  variant: Variant;
  afterCards?: boolean;
}) {
  const { isExpanded, toggleExpanded } = useBriefingUi();
  const expanded = isExpanded(iso);
  const title = moreUpdatesTitle(updates.length, roles);

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    toggleExpanded(iso);
  };

  return (
    <View style={[styles.section, afterCards && styles.moreAfterCards]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={title}
        onPress={toggle}
        style={({ pressed }) => [styles.showAll, pressed && styles.pressed]}
      >
        <Text style={styles.showAllText}>{title}</Text>
        <SymbolView
          name={{
            ios: expanded ? 'chevron.up' : 'chevron.down',
            android: expanded ? 'expand_less' : 'expand_more',
            web: expanded ? 'expand_less' : 'expand_more',
          }}
          size={20}
          tintColor={colors.accent}
          weight="semibold"
        />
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
  moreAfterCards: {
    marginTop: spacing.md,
  },
  mainStack: {
    gap: spacing.md,
  },
  showAll: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  showAllText: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
    color: '#5C5854',
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
});
