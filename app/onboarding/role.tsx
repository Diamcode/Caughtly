import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { ROLE_TOOL_DEFAULTS } from '@/constants/tools';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { usePrefs } from '@/context/PrefsProvider';
import type { Role } from '@/data/types';
import { ROLE_OPTIONS } from '@/lib/prefs';

export default function RoleScreen() {
  const { setPrefs } = usePrefs();
  const [selected, setSelected] = useState<Role | null>(null);

  const continueEnabled = selected != null;

  return (
    <Screen
      title="What's your role?"
      subtitle="We'll filter AI tool updates so they match how you work."
      edges={['left', 'right']}
      footer={
        <Button
          label="Continue"
          disabled={!continueEnabled}
          onPress={() => {
            if (!selected) return;
            setPrefs({ role: selected, tools: ROLE_TOOL_DEFAULTS[selected] });
            router.push('/onboarding/tools');
          }}
        />
      }
    >
      <View style={styles.list}>
        {ROLE_OPTIONS.map((role) => {
          const isSelected = selected === role.id;
          return (
            <Pressable
              key={role.id}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelected(role.id)}
              style={({ pressed }) => [
                styles.chip,
                isSelected && styles.chipSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                {role.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.muted,
  },
  chipSelected: {
    backgroundColor: colors.foreground,
    borderColor: colors.foreground,
  },
  chipText: {
    ...typography.body,
    color: colors.foreground,
  },
  chipTextSelected: {
    color: colors.accentForeground,
  },
  pressed: {
    opacity: 0.85,
  },
});
