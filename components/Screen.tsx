import { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, spacing, typography } from '@/constants/theme';
import { useTabBarInset } from '@/lib/useTabBarInset';

type ScreenProps = {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
  footer?: ReactNode;
  /** Extra bottom space so content clears the tab bar */
  tabClearance?: boolean;
  edges?: Edge[];
  refreshing?: boolean;
  onRefresh?: () => void;
};

/** Soft full-screen shell with optional title + footer CTA area. */
export function Screen({
  title,
  subtitle,
  children,
  scroll = true,
  style,
  footer,
  tabClearance = false,
  edges = ['top', 'left', 'right'],
  refreshing = false,
  onRefresh,
}: ScreenProps) {
  const content = (
    <>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {children}
    </>
  );

  const tabBarInset = useTabBarInset();
  const padBottom = (tabClearance ? spacing.md : spacing.xl) + tabBarInset;

  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: padBottom },
            style,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.accent}
              />
            ) : undefined
          }
        >
          {content}
        </ScrollView>
      ) : (
        <View
          style={[
            styles.content,
            styles.flex,
            { paddingBottom: padBottom },
            style,
          ]}
        >
          {content}
        </View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: spacing.lg + tabBarInset }]}>
          {footer}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  title: {
    ...typography.displaySmall,
    color: colors.foreground,
  },
  subtitle: {
    ...typography.body,
    color: colors.mutedForeground,
    marginBottom: spacing.sm,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
});
