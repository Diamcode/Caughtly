import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { TimePicker } from '@/components/TimePicker';
import { usePrefs } from '@/context/PrefsProvider';
import { spacing } from '@/constants/theme';

export default function EditCatchUpScreen() {
  const { prefs, setPrefs } = usePrefs();

  return (
    <Screen
      title="When should we catch you up?"
      subtitle="We'll send a short briefing at this time."
      edges={['left', 'right']}
    >
      <View style={styles.picker}>
        <TimePicker
          value={prefs.catchUpTime}
          onChange={(catchUpTime) => setPrefs({ catchUpTime })}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  picker: {
    paddingTop: spacing.sm,
  },
});
