import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { DayBriefing, MoreUpdates } from '@/components/DayBriefing';
import { GlassChevronButton } from '@/components/GlassChevronButton';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import { Screen } from '@/components/Screen';
import {
  colors,
  radius,
  shadow,
  spacing,
  typography,
} from '@/constants/theme';
import { usePrefs } from '@/context/PrefsProvider';
import { useEntitlement } from '@/lib/useEntitlement';
import { useUpdates } from '@/context/UpdatesProvider';
import { firstUpdateIso } from '@/data/updates';
import { dayHasCards, selectDay } from '@/lib/briefing';
import {
  canAdvanceMonth,
  canRetreatMonth,
  isSelectableIso,
  todayIso,
  toIso,
} from '@/lib/dates';
import { activeTools } from '@/lib/prefs';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function CalendarScreen() {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(12, 0, 0, 0);
    return d;
  });
  const [selectedIso, setSelectedIso] = useState(() => todayIso());
  const { prefs } = usePrefs();
  const { isPro } = useEntitlement();

  const today = todayIso();
  const { updates, status, error, refreshing, retry, refresh } = useUpdates();
  const catalogLoading = updates.length === 0 && status === 'loading';
  const catalogError = updates.length === 0 && status === 'error';
  const followed = useMemo(
    () => activeTools(prefs, isPro),
    [isPro, prefs.tools, prefs.trackedTool]
  );
  const daysWithUpdates = useMemo(() => {
    const dates = new Set<string>();
    const seen = new Set<string>();
    for (const update of updates) {
      if (seen.has(update.publishedAt)) continue;
      seen.add(update.publishedAt);
      const day = selectDay(updates, update.publishedAt, {
        roles: prefs.roles,
        pickedTools: followed,
      });
      if (dayHasCards(day)) dates.add(update.publishedAt);
    }
    return dates;
  }, [followed, prefs.roles, updates]);

  const cells = useMemo(() => buildMonthCells(cursor), [cursor]);

  const selection = useMemo(
    () =>
      selectDay(updates, selectedIso, {
        roles: prefs.roles,
        pickedTools: followed,
      }),
    [followed, prefs.roles, selectedIso, updates]
  );

  const monthLabel = cursor.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const earliestIso = firstUpdateIso(updates);
  const canGoForward = canAdvanceMonth(cursor);
  const canGoBack = canRetreatMonth(cursor, earliestIso);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Text style={styles.hero}>Calendar</Text>
      <Text style={styles.sub}>
        Look back anytime. Today is as far ahead as it goes.
      </Text>

      {catalogLoading ? (
        <View style={styles.loading}>
          <LoadingIndicator size={40} />
        </View>
      ) : null}
      {catalogError ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Couldn&apos;t load updates</Text>
          <Text style={styles.emptyBody}>
            {error ?? 'Check your connection and try again.'}
          </Text>
          <Button label="Try again" onPress={retry} />
        </View>
      ) : null}

      <View style={styles.calCard}>
        <View style={styles.calHeader}>
          <GlassChevronButton
            direction="left"
            disabled={!canGoBack}
            accessibilityLabel="Previous month"
            onPress={() =>
              setCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
            }
          />
          <Text style={styles.monthTitle}>{monthLabel}</Text>
          <GlassChevronButton
            direction="right"
            disabled={!canGoForward}
            accessibilityLabel="Next month"
            onPress={() =>
              setCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
            }
          />
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS.map((d, i) => (
            <View key={`${d}-${i}`} style={styles.weekdaySlot}>
              <Text style={styles.weekday}>{d}</Text>
            </View>
          ))}
        </View>

        <View style={styles.grid}>
          {chunkWeeks(cells).map((week, weekIndex) => (
            <View key={`week-${weekIndex}`} style={styles.weekRow}>
              {week.map((cell, dayIndex) => {
                if (!cell) {
                  return (
                    <View
                      key={`empty-${weekIndex}-${dayIndex}`}
                      style={styles.daySlot}
                    />
                  );
                }

                const iso = toIso(cell);
                const selectable = isSelectableIso(iso, earliestIso);
                const hasUpdates = selectable && daysWithUpdates.has(iso);
                const isSelected = selectedIso === iso;
                const isToday = iso === today;

                return (
                  <Pressable
                    key={iso}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !selectable }}
                    disabled={!selectable}
                    onPress={() => setSelectedIso(iso)}
                    style={styles.daySlot}
                  >
                    <View
                      style={[
                        styles.dayDot,
                        hasUpdates && styles.dayMarked,
                        isSelected && styles.daySelected,
                        isToday && !isSelected && styles.dayToday,
                        !selectable && styles.dayDisabled,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          hasUpdates && !isSelected && styles.dayTextEmphasis,
                          isSelected && styles.dayTextSelected,
                          !selectable && styles.dayTextDisabled,
                        ]}
                      >
                        {cell.getDate()}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {catalogLoading || catalogError ? null : selectedIso ? (
        <View style={styles.daySection}>
          <Text style={styles.daySectionTitle}>
            {formatLong(selectedIso)}
          </Text>
          {selection.main.length === 0 && selection.worthKnowing == null ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No updates this day</Text>
              <Text style={styles.emptyBody}>
                Your streak of curiosity still counts — check another day.
              </Text>
              {selection.more.length > 0 ? (
                <MoreUpdates
                  iso={selectedIso}
                  roles={prefs.roles}
                  updates={selection.more}
                  variant="calendar"
                />
              ) : null}
            </View>
          ) : (
            <DayBriefing
              iso={selectedIso}
              roles={prefs.roles}
              selection={selection}
              variant="calendar"
            />
          )}
        </View>
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Pick a day</Text>
          <Text style={styles.emptyBody}>
            Highlighted dates have updates in the fake dataset.
          </Text>
        </View>
      )}
    </Screen>
  );
}

function buildMonthCells(monthStart: Date) {
  const year = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day, 12));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function chunkWeeks(cells: (Date | null)[]) {
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

function formatLong(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

const styles = StyleSheet.create({
  hero: {
    ...typography.displaySmall,
    color: colors.foreground,
  },
  sub: {
    ...typography.body,
    color: colors.mutedForeground,
    marginTop: -spacing.sm,
  },
  status: {
    ...typography.body,
    color: colors.mutedForeground,
  },
  loading: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  calCard: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.md,
    ...shadow.soft,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthTitle: {
    ...typography.displaySmall,
    fontSize: 22,
    lineHeight: 28,
    color: colors.foreground,
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weekday: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
    textAlign: 'center',
    includeFontPadding: false,
    color: colors.mutedForeground,
  },
  grid: {
    gap: 2,
  },
  weekdaySlot: {
    flex: 1,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySlot: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayMarked: {
    backgroundColor: colors.lavender,
  },
  daySelected: {
    backgroundColor: colors.foreground,
  },
  dayToday: {
    borderWidth: 1.5,
    borderColor: colors.foreground,
  },
  dayDisabled: {
    opacity: 0.35,
  },
  dayTextDisabled: {
    color: colors.mutedForeground,
  },
  dayText: {
    fontSize: 16,
    lineHeight: 18,
    fontWeight: '500',
    textAlign: 'center',
    includeFontPadding: false,
    color: colors.mutedForeground,
  },
  dayTextEmphasis: {
    color: colors.foreground,
    fontWeight: '600',
  },
  dayTextSelected: {
    color: colors.accentForeground,
    fontWeight: '700',
  },
  daySection: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  daySectionTitle: {
    ...typography.heading,
    color: colors.foreground,
  },
  empty: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadow.soft,
  },
  emptyTitle: {
    ...typography.displaySmall,
    fontSize: 22,
    lineHeight: 28,
    color: colors.foreground,
  },
  emptyBody: {
    ...typography.body,
    color: colors.mutedForeground,
  },
});
