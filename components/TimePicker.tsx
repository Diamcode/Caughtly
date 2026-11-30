import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/constants/theme';
import { catchUpTimeLabel, parseCatchUpTime } from '@/lib/prefs';

type TimePickerProps = {
  value: string;
  onChange: (value: string) => void;
};

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function TimePicker({ value, onChange }: TimePickerProps) {
  const { hours, minutes } = parseCatchUpTime(value);

  const bump = (dh: number, dm: number) => {
    const nextHours = (hours + dh + 24) % 24;
    const nextMinutes = (minutes + dm + 60) % 60;
    onChange(`${pad(nextHours)}:${pad(nextMinutes)}`);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.time}>{catchUpTimeLabel(value)}</Text>
      <View style={styles.row}>
        <Stepper label="− Hour" onPress={() => bump(-1, 0)} />
        <Stepper label="+ Hour" onPress={() => bump(1, 0)} />
      </View>
      <View style={styles.row}>
        <Stepper label="− 15 min" onPress={() => bump(0, -15)} />
        <Stepper label="+ 15 min" onPress={() => bump(0, 15)} />
      </View>
    </View>
  );
}

function Stepper({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed]}
    >
      <Text style={styles.stepLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  time: {
    ...typography.title,
    color: colors.foreground,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignSelf: 'stretch',
  },
  step: {
    flex: 1,
    alignItems: 'center',
    borderRadius: radius.full,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.85,
  },
  stepLabel: {
    ...typography.bodyBold,
    color: colors.foreground,
  },
});
