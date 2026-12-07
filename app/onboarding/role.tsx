import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { defaultToolsForRoles } from '@/constants/tools';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { usePrefs } from '@/context/PrefsProvider';
import type { Role } from '@/data/types';
import { MAX_ROLES, ROLE_OPTIONS } from '@/lib/prefs';

export default function RoleScreen() {
  const { setPrefs } = usePrefs();
  const [selected, setSelected] = useState<Role[]>([]);

  const continueEnabled = selected.length > 0;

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
            if (selected.length === 0) return;
            setPrefs({
              roles: selected,
              tools: defaultToolsForRoles(selected),
            });
            router.push('/onboarding/tools');
          }}
        />
      }
    >
      <View style={styles.list}>
        {ROLE_OPTIONS.map((role) => {
          const isSelected = selected.includes(role.id);
          const disabled = !isSelected && selected.length >= MAX_ROLES;
          return (
            <Pressable
              key={role.id}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled }}
              disabled={disabled}
              onPress={() => {
                setSelected((current) => {
                  if (current.includes(role.id)) {
                    if (current.length === 1) return current;
                    return current.filter((id) => id !== role.id);
                  }
                  if (current.length >= MAX_ROLES) return current;
                  return [...current, role.id];
                });
              }}
              style={({ pressed }) => [
                styles.chip,
                isSelected && styles.chipSelected,
                disabled && styles.chipDisabled,
                pressed && !disabled && styles.pressed,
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
    backgroundColor: 'transparent',
  },
  chipSelected: {
    backgroundColor: colors.foreground,
    borderColor: colors.foreground,
  },
  chipDisabled: {
    opacity: 0.4,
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
