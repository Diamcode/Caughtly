import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '@/components/Screen';
import { colors, spacing, typography } from '@/constants/theme';

export default function BuildingScreen() {
  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace('/onboarding/preview');
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Screen scroll={false}>
      <View style={styles.center}>
        <Text style={styles.copy}>Building your briefing…</Text>
        <ActivityIndicator color={colors.foreground} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  copy: {
    ...typography.heading,
    color: colors.foreground,
  },
});
