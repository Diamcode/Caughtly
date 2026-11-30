import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Capybara } from '@/components/Mascot/Capybara';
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
        <Capybara mood="chill" size={220} />
        <Text style={styles.copy}>Building your briefing…</Text>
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
