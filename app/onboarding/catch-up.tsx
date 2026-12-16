import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TimePicker } from '@/components/TimePicker';
import { usePrefs } from '@/context/PrefsProvider';
import { promptNotificationSettings } from '@/lib/promptNotificationSettings';

export default function CatchUpScreen() {
  const { prefs, setPrefs } = usePrefs();
  const [time, setTime] = useState(prefs.catchUpTime || '09:00');
  const [busy, setBusy] = useState(false);

  const saveTime = (notifications: boolean) => {
    setPrefs({ catchUpTime: time, notifications });
  };

  const continueToBuilding = () => {
    router.push('/onboarding/building');
  };

  const onEnable = async () => {
    if (busy) return;
    setBusy(true);
    saveTime(false);
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      const granted = status === 'granted';
      saveTime(granted);
      if (!granted) promptNotificationSettings();
    } catch {
      saveTime(false);
      promptNotificationSettings();
    }
    continueToBuilding();
    setBusy(false);
  };

  const onSkip = () => {
    saveTime(false);
    continueToBuilding();
  };

  return (
    <Screen
      title="When should we catch you up?"
      subtitle="We'll remind you to check your briefing at this time."
      edges={['left', 'right']}
      footer={
        <>
          <Button
            label="Turn on notifications"
            disabled={busy}
            onPress={() => void onEnable()}
          />
          <Button label="Skip for now" variant="ghost" onPress={onSkip} />
        </>
      }
    >
      <View style={styles.picker}>
        <TimePicker value={time} onChange={setTime} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  picker: {
    alignItems: 'stretch',
  },
});
