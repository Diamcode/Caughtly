import { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import type { Edge } from 'react-native-safe-area-context';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SelectableRow } from '@/components/SelectableRow';
import { getToolInfo } from '@/constants/tools';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { ToolId } from '@/data/types';

type PaywallViewProps = {
  selectedTools: ToolId[];
  edges?: Edge[];
  onStartTrial: () => void;
  onConfirmFree: (tracked: ToolId) => void;
};

export function PaywallView({
  selectedTools,
  edges,
  onStartTrial,
  onConfirmFree,
}: PaywallViewProps) {
  const insets = useSafeAreaInsets();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [picked, setPicked] = useState<ToolId | null>(null);
  const n = selectedTools.length;

  const closeSheet = () => {
    setSheetOpen(false);
    setPicked(null);
  };

  return (
    <>
      <Screen
        title={`You picked ${n} tools. Free tracks 1.`}
        subtitle="Unlock every tool you picked, or keep one on the free plan."
        edges={edges}
        footer={
          <>
            <Button
              label={`Track all ${n} – start free trial`}
              onPress={onStartTrial}
            />
            <Button
              label="Maybe later"
              variant="ghost"
              onPress={() => setSheetOpen(true)}
            />
          </>
        }
      >
        <View style={styles.chips}>
          {selectedTools.map((id, index) => {
            const name = getToolInfo(id)?.name ?? id;
            const isFree = index === 0;
            return (
              <View
                key={id}
                style={[styles.chip, isFree && styles.chipFree]}
              >
                <Text style={styles.chipName}>{name}</Text>
                {isFree ? (
                  <Text style={styles.chipMeta}>Free</Text>
                ) : (
                  <View style={styles.chipPro}>
                    <SymbolView
                      name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
                      size={12}
                      tintColor={colors.mutedForeground}
                      weight="semibold"
                    />
                    <Text style={styles.chipMeta}>Pro</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </Screen>

      <Modal
        visible={sheetOpen}
        transparent
        animationType="slide"
        onRequestClose={closeSheet}
      >
        <View style={styles.sheetRoot}>
          <Pressable style={styles.overlay} onPress={closeSheet} />
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, spacing.lg) },
            ]}
          >
            <Text style={styles.sheetTitle}>
              Pick the one tool to track for free
            </Text>
            <View style={styles.sheetList}>
              {selectedTools.map((id) => {
                const tool = getToolInfo(id);
                return (
                  <SelectableRow
                    key={id}
                    title={tool?.name ?? id}
                    detail={tool?.subtitle}
                    selected={picked === id}
                    onPress={() => setPicked(id)}
                  />
                );
              })}
            </View>
            <Button
              label="Confirm"
              disabled={picked == null}
              onPress={() => {
                if (!picked) return;
                onConfirmFree(picked);
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.muted,
  },
  chipFree: {
    backgroundColor: colors.lavender,
    borderColor: colors.accentSoft,
  },
  chipName: {
    ...typography.bodyBold,
    color: colors.foreground,
  },
  chipMeta: {
    ...typography.caption,
    color: colors.mutedForeground,
  },
  chipPro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  sheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(26, 25, 24, 0.4)',
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  sheetTitle: {
    ...typography.heading,
    color: colors.foreground,
  },
  sheetList: {
    gap: spacing.sm,
  },
});
