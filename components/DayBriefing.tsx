import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import { BriefingCard } from '@/components/BriefingListRow';
import { UpdateCard } from '@/components/UpdateCard';
import { colors, spacing, typography } from '@/constants/theme';
import { useBriefingUi } from '@/context/BriefingUiProvider';
import type { Role, Update } from '@/data/types';
import { worthKnowingTitle, type DaySelection } from '@/lib/briefing';

type Variant = 'today' | 'calendar';

type DayBriefingProps = {
  iso: string;
  roles: Role[];
  selection: DaySelection;
  variant: Variant;
};

export function DayBriefing({ iso, roles, selection, variant }: DayBriefingProps) {
  const [worthOpen, setWorthOpen] = useState(true);
  const open = (id: string) => {
    router.push({ pathname: '/update/[id]', params: { id } });
  };
  const toggleWorth = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setWorthOpen((open) => !open);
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
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: worthOpen }}
            accessibilityLabel={worthKnowingTitle(roles)}
            onPress={toggleWorth}
            style={({ pressed }) => [styles.worthHeader, pressed && styles.pressed]}
          >
            <Text style={styles.sectionTitle}>{worthKnowingTitle(roles)}</Text>
            <SymbolView
              name={{
                ios: worthOpen ? 'chevron.up' : 'chevron.down',
                android: worthOpen ? 'expand_less' : 'expand_more',
                web: worthOpen ? 'expand_less' : 'expand_more',
              }}
              size={18}
              tintColor={colors.foreground}
              weight="semibold"
            />
          </Pressable>
          {worthOpen ? (
            <Card
              update={selection.worthKnowing}
              variant={variant}
              roles={roles}
              onOpen={open}
            />
          ) : null}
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
  const copy = moreCopy(updates.length, quiet);

  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={expanded ? copy.hide : copy.title}
        onPress={() => toggleExpanded(iso)}
        style={({ pressed }) => [styles.showAll, pressed && styles.pressed]}
      >
        <Text style={styles.showAllText}>{copy.title}</Text>
        <Text style={styles.showAllSub}>{copy.sub}</Text>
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

function moreCopy(count: number, quiet: boolean): { title: string; hide: string; sub: string } {
  const noun = count === 1 ? 'other update' : 'other updates';
  const phrase = `${count} ${noun} from your tools`;
  return {
    title: `Show ${phrase}`,
    hide: `Hide ${phrase}`,
    sub: quiet ? 'Nothing in your top briefing' : 'Outside your top briefing',
  };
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
    flex: 1,
  },
  worthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  showAll: {
    alignSelf: 'stretch',
    paddingVertical: spacing.xs,
    gap: 2,
  },
  showAllText: {
    ...typography.bodyBold,
    color: colors.foreground,
  },
  showAllSub: {
    ...typography.caption,
    color: colors.mutedForeground,
  },
  pressed: {
    opacity: 0.7,
  },
});
