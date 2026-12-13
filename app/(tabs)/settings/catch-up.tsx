import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { TimePicker } from '@/components/TimePicker';
import { usePrefs } from '@/context/PrefsProvider';
import { useSnackbar } from '@/context/SnackbarProvider';
import { spacing } from '@/constants/theme';
import { catchUpTimeLabel } from '@/lib/prefs';

export default function EditCatchUpScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { showSnackbar } = useSnackbar();
  const snackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (snackTimer.current) clearTimeout(snackTimer.current);
    },
    []
  );

  return (
    <Screen
      title="When should we catch you up?"
      subtitle="We'll send a short briefing at this time."
      edges={['left', 'right']}
    >
      <View style={styles.picker}>
        <TimePicker
          value={prefs.catchUpTime}
          onChange={(catchUpTime) => {
            if (catchUpTime === prefs.catchUpTime) return;
            setPrefs({ catchUpTime });
            if (snackTimer.current) clearTimeout(snackTimer.current);
            snackTimer.current = setTimeout(() => {
              showSnackbar(`Catch-up time set to ${catchUpTimeLabel(catchUpTime)}`);
              snackTimer.current = null;
            }, 600);
          }}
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
