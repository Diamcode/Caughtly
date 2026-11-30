import { StyleSheet, View } from 'react-native';

import { colors } from '@/constants/theme';

type OnboardingProgressProps = {
  step: number;
  total?: number;
};

export function OnboardingProgress({ step, total = 4 }: OnboardingProgressProps) {
  const pct = Math.min(1, Math.max(0, step / total));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: step }}
      style={styles.track}
    >
      <View style={[styles.fill, { width: `${pct * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 3,
    width: 160,
    borderRadius: 99,
    backgroundColor: colors.muted,
    overflow: 'hidden',
  },
  fill: {
    height: 3,
    borderRadius: 99,
    backgroundColor: colors.accent,
  },
});
