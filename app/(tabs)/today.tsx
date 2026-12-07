import { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { Button } from '@/components/Button';
import { DayBriefing, MoreUpdates } from '@/components/DayBriefing';
import { DateJumpMenu } from '@/components/DateJumpMenu';
import { GlassChevronButton } from '@/components/GlassChevronButton';
import { Capybara } from '@/components/Mascot/Capybara';
import { OutlinedNumeral } from '@/components/OutlinedNumeral';
import { usePrefs } from '@/context/PrefsProvider';
import { useUpdates } from '@/context/UpdatesProvider';
import {
  colors,
  fonts,
  spacing,
  typography,
} from '@/constants/theme';
import type { Role, ToolId } from '@/data/types';
import { roleLabel } from '@/data/updates';
import { selectDay } from '@/lib/briefing';
import {
  buildSwipePages,
  todayIso,
  todayPageIndex,
  type SwipePage,
} from '@/lib/dates';
import { activeTools } from '@/lib/prefs';
import { useEntitlement } from '@/lib/useEntitlement';
import { useTabBarInset } from '@/lib/useTabBarInset';

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { prefs } = usePrefs();
  const { isPro } = useEntitlement();
  const pages = useMemo(() => buildSwipePages(), []);
  const todayIndex = todayPageIndex();
  const listRef = useRef<FlatList<SwipePage>>(null);
  const [pagerHeight, setPagerHeight] = useState(0);
  const [pageIndex, setPageIndex] = useState(todayIndex);
  const pageIndexRef = useRef(todayIndex);
  const arrowTargetRef = useRef<number | null>(null);

  const page = pages[pageIndex];
  const atStart = pageIndex === 0;
  const atEnd = pageIndex === pages.length - 1;

  const applyIndex = useCallback(
    (index: number, haptic: boolean) => {
      const next = Math.max(0, Math.min(pages.length - 1, index));
      if (next === pageIndexRef.current) return;
      pageIndexRef.current = next;
      setPageIndex(next);
      if (haptic) void Haptics.selectionAsync();
    },
    [pages.length]
  );

  const goTo = useCallback(
    (index: number, animated = true) => {
      const next = Math.max(0, Math.min(pages.length - 1, index));
      if (next === pageIndexRef.current) return;
      const busy = arrowTargetRef.current != null;
      arrowTargetRef.current = next;
      listRef.current?.scrollToOffset({
        offset: next * width,
        animated: animated && !busy,
      });
      applyIndex(next, true);
    },
    [applyIndex, pages.length, width]
  );

  const indexFromOffset = (x: number) =>
    Math.round(x / Math.max(width, 1));

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (arrowTargetRef.current != null) return;
    applyIndex(indexFromOffset(e.nativeEvent.contentOffset.x), true);
  };

  const onScrollSettle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const target = arrowTargetRef.current;
    const landed = indexFromOffset(e.nativeEvent.contentOffset.x);
    if (target != null) {
      if (landed !== target) {
        listRef.current?.scrollToOffset({
          offset: target * width,
          animated: false,
        });
      }
      arrowTargetRef.current = null;
      applyIndex(target, false);
      return;
    }
    applyIndex(landed, false);
  };

  const pageStyle = [
    styles.page,
    { width },
    pagerHeight > 0 ? { height: pagerHeight } : null,
  ];

  const renderPage = ({ item }: { item: SwipePage }) => {
    if (item.kind === 'archive') {
      return (
        <View style={pageStyle}>
          <View style={styles.quietWrap}>
            <View style={styles.mascotQuiet}>
              <Capybara mood="chill" size={160} />
            </View>
            <Text style={styles.heroCentered}>That’s as far as Today goes.</Text>
            <Text style={styles.quietSub}>
              Want an older briefing? Pick a day in Calendar.
            </Text>
            <View style={styles.archiveCta}>
              <Button
                label="Open calendar"
                onPress={() => router.navigate('/calendar')}
              />
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={pageStyle}>
        <DayBody iso={item.iso} roles={prefs.roles} tools={activeTools(prefs, isPro)} />
      </View>
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.dateHeader}>
        <GlassChevronButton
          direction="left"
          disabled={atStart}
          accessibilityLabel="Previous day"
          onPress={() => goTo(pageIndexRef.current - 1)}
        />
        <DateJumpMenu
          pages={pages}
          currentKey={page.key}
          onJump={(index) => goTo(index)}
        >
          <View style={styles.dateCenter}>
            {page.kind === 'archive' ? (
              <>
                <Text style={styles.weekday}>Earlier</Text>
                <Text style={styles.fullDate}>Use Calendar for older days</Text>
              </>
            ) : (
              <>
                <Text style={styles.weekday}>
                  {page.date.toLocaleDateString('en-US', { weekday: 'long' })}
                </Text>
                <Text style={styles.fullDate}>
                  {page.date.toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </Text>
              </>
            )}
          </View>
        </DateJumpMenu>
        <GlassChevronButton
          direction="right"
          disabled={atEnd}
          accessibilityLabel="Next day"
          onPress={() => goTo(pageIndexRef.current + 1)}
        />
      </View>

      <FlatList
        ref={listRef}
        data={pages}
        keyExtractor={(item) => item.key}
        renderItem={renderPage}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces
        initialScrollIndex={todayIndex}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onScrollSettle}
        onScrollToIndexFailed={({ index }) => {
          requestAnimationFrame(() => {
            listRef.current?.scrollToIndex({ index, animated: false });
          });
        }}
        style={styles.pager}
        onLayout={(event) => {
          const next = Math.round(event.nativeEvent.layout.height);
          setPagerHeight((current) => (current === next ? current : next));
        }}
      />
    </View>
  );
}

function DayBody({
  iso,
  roles,
  tools,
}: {
  iso: string;
  roles: Role[];
  tools: ToolId[];
}) {
  const { updates, status, error, refreshing, retry, refresh } = useUpdates();
  const tabBarInset = useTabBarInset();
  const bottomPad = spacing.xl + tabBarInset;
  const selection = useMemo(
    () => selectDay(updates, iso, { roles, pickedTools: tools }),
    [iso, roles, tools, updates]
  );
  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={refresh}
      tintColor={colors.foreground}
    />
  );

  if (updates.length === 0 && status === 'loading') {
    return (
      <View style={styles.quietWrap}>
        <Text style={styles.heroCentered}>Loading updates…</Text>
      </View>
    );
  }

  if (updates.length === 0 && status === 'error') {
    return (
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.shortContent, { paddingBottom: bottomPad }]}
        refreshControl={refreshControl}
        nestedScrollEnabled
      >
        <View style={styles.quietWrap}>
          <Text style={styles.heroCentered}>Couldn&apos;t load updates</Text>
          <Text style={styles.quietSub}>
            {error ?? 'Check your connection and try again.'}
          </Text>
          <View style={styles.archiveCta}>
            <Button label="Try again" onPress={retry} />
          </View>
        </View>
      </ScrollView>
    );
  }

  const quiet = selection.main.length === 0 && selection.worthKnowing == null;
  if (quiet) {
    const isToday = iso === todayIso();
    return (
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.shortContent, { paddingBottom: bottomPad }]}
        refreshControl={refreshControl}
        nestedScrollEnabled
      >
        <View style={styles.quietWrap}>
          <View style={styles.mascotQuiet}>
            <Capybara mood="chill" size={200} />
          </View>
          <Text style={styles.heroCentered}>
            {isToday ? 'Nothing new today.' : 'Nothing new this day.'}
          </Text>
          <Text style={styles.quietSub}>
            {isToday ? 'Go touch grass' : 'Try another day, or pick one in Calendar.'}
          </Text>
          {selection.more.length > 0 ? (
            <MoreUpdates
              iso={iso}
              roles={roles}
              updates={selection.more}
              variant="today"
              quiet
            />
          ) : null}
        </View>
      </ScrollView>
    );
  }

  const mainCount = selection.main.length;

  return (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={[styles.dayContent, { paddingBottom: bottomPad }]}
      refreshControl={refreshControl}
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.mascotBlock}>
        <View style={styles.mascotWorking}>
          <Capybara mood="working" size={120} />
        </View>
        {mainCount > 0 ? (
          <View style={styles.heroCount}>
            <OutlinedNumeral value={String(mainCount)} />
            <Text style={styles.heroCentered}>
              {mainCount === 1 ? 'thing changed for you' : 'things changed for you'}
            </Text>
          </View>
        ) : (
          <Text style={styles.heroCentered}>{heroLine(roles, 0)}</Text>
        )}
      </View>

      <DayBriefing iso={iso} roles={roles} selection={selection} variant="today" />
    </ScrollView>
  );
}

function heroLine(roles: Role[], mainCount: number): string {
  if (mainCount === 0) {
    if (roles.length === 1 && roles[0] === 'other') return 'Nothing in your top briefing.';
    if (roles.length === 1) {
      return `Nothing aimed at ${aimedAt(roles[0])} in your tools.`;
    }
    return 'Nothing aimed at you in your tools.';
  }
  if (mainCount === 1) return '1 thing changed for you';
  return `${mainCount} things changed for you`;
}

function aimedAt(role: Role): string {
  if (role === 'designer') return 'designers';
  if (role === 'engineer') return 'engineers';
  if (role === 'founder') return 'founders';
  if (role === 'marketing') return 'marketing and content';
  if (role === 'product') return 'product';
  return roleLabel(role).toLowerCase();
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  pager: {
    flex: 1,
  },
  fill: {
    flex: 1,
  },
  shortContent: {
    flexGrow: 1,
  },
  dayContent: {
    paddingHorizontal: spacing.lg,
  },
  page: {
    flex: 1,
  },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  dateCenter: {
    alignItems: 'center',
    gap: 4,
  },
  weekday: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 42,
    letterSpacing: -0.5,
    color: colors.foreground,
  },
  fullDate: {
    ...typography.caption,
    color: colors.mutedForeground,
  },
  mascotBlock: {
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    gap: spacing.md,
    overflow: 'visible',
  },
  heroCount: {
    alignItems: 'center',
    marginTop: spacing.sm,
    gap: spacing.sm,
    overflow: 'visible',
  },
  mascotWorking: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotQuiet: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  heroCentered: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.4,
    color: colors.foreground,
    textAlign: 'center',
  },
  quietWrap: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  quietSub: {
    ...typography.body,
    color: colors.mutedForeground,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  archiveCta: {
    marginTop: spacing.lg,
    alignSelf: 'stretch',
  },
});
