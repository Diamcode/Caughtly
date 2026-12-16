import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Screen } from '@/components/Screen';
import { TimePicker } from '@/components/TimePicker';
import { usePrefs } from '@/context/PrefsProvider';
import { useSnackbar } from '@/context/SnackbarProvider';
import { spacing } from '@/constants/theme';
import { catchUpTimeLabel } from '@/lib/prefs';

export default function EditCatchUpScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { showSnackbar } = useSnackbar();
  const [draft, setDraft] = useState(prefs.catchUpTime);
  const draftRef = useRef(draft);
  const savedRef = useRef(prefs.catchUpTime);
  draftRef.current = draft;

  // Prefs hydrate after the first paint. Follow that saved time until the user picks one.
  useEffect(() => {
    const saved = prefs.catchUpTime;
    setDraft((current) => (current === savedRef.current ? saved : current));
    savedRef.current = saved;
  }, [prefs.catchUpTime]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        const next = draftRef.current;
        if (next === savedRef.current) return;
        savedRef.current = next;
        setPrefs({ catchUpTime: next });
        showSnackbar(`Catch-up time set to ${catchUpTimeLabel(next)}`);
      };
    }, [setPrefs, showSnackbar])
  );

  return (
    <Screen
      title="When should we catch you up?"
      subtitle="We'll remind you to check your briefing at this time."
      edges={['left', 'right']}
    >
      <View style={styles.picker}>
        <TimePicker value={draft} onChange={setDraft} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  picker: {
    paddingTop: spacing.sm,
  },
});
