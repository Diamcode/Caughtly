import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '@/components/Screen';
import { SelectableRow } from '@/components/SelectableRow';
import { usePrefs } from '@/context/PrefsProvider';
import { spacing } from '@/constants/theme';
import { confirmBriefingChange } from '@/lib/confirmBriefingChange';
import { ROLE_OPTIONS } from '@/lib/prefs';

export default function EditRoleScreen() {
  const { prefs, setPrefs } = usePrefs();

  return (
    <Screen
      title="What's your role?"
      subtitle="We'll filter AI tool updates so they match how you work."
      edges={['left', 'right']}
    >
      <View style={styles.list}>
        {ROLE_OPTIONS.map((option) => (
          <SelectableRow
            key={option.id}
            title={option.label}
            selected={prefs.role === option.id}
            onPress={() => {
              if (option.id === prefs.role) {
                router.back();
                return;
              }
              confirmBriefingChange(() => {
                setPrefs({ role: option.id });
                router.back();
              });
            }}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
});
