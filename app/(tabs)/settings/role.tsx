import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SelectableRow } from '@/components/SelectableRow';
import { usePrefs } from '@/context/PrefsProvider';
import { spacing } from '@/constants/theme';
import type { Role } from '@/data/types';
import { useSnackbar } from '@/context/SnackbarProvider';
import { confirmBriefingChange } from '@/lib/confirmBriefingChange';
import { briefingPrefsChanged, MAX_ROLES, ROLE_OPTIONS } from '@/lib/prefs';
import { useEntitlement } from '@/lib/useEntitlement';

export default function EditRoleScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { isPro } = useEntitlement();
  const { showSnackbar } = useSnackbar();
  const [draft, setDraft] = useState<Role[] | null>(null);
  const chosen = draft ?? prefs.roles;

  const save = () => {
    if (sameRoles(chosen, prefs.roles)) {
      router.back();
      return;
    }
    const apply = () => {
      setPrefs({ roles: chosen });
      showSnackbar('Roles updated');
      router.back();
    };
    if (briefingPrefsChanged(prefs, { ...prefs, roles: chosen }, isPro)) {
      confirmBriefingChange(apply);
      return;
    }
    apply();
  };

  return (
    <Screen
      title="What do you do?"
      subtitle="Pick up to 2"
      edges={['left', 'right']}
      footer={<Button label="Save" onPress={save} />}
    >
      <View style={styles.list}>
        {ROLE_OPTIONS.map((option) => {
          const selected = chosen.includes(option.id);
          const disabled = !selected && chosen.length >= MAX_ROLES;
          return (
            <SelectableRow
              key={option.id}
              title={option.label}
              selected={selected}
              disabled={disabled}
              onPress={() => setDraft(toggleRole(chosen, option.id))}
            />
          );
        })}
      </View>
    </Screen>
  );
}

function toggleRole(current: Role[], id: Role): Role[] {
  if (current.includes(id)) {
    if (current.length === 1) return current;
    return current.filter((role) => role !== id);
  }
  if (current.length >= MAX_ROLES) return current;
  return [...current, id];
}

function sameRoles(a: Role[], b: Role[]): boolean {
  return a.length === b.length && a.every((role, index) => role === b[index]);
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
});
