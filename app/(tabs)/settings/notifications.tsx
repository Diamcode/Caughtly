import { StyleSheet, View } from 'react-native';
import * as Notifications from 'expo-notifications';

import { Screen } from '@/components/Screen';
import { SelectableRow } from '@/components/SelectableRow';
import { spacing } from '@/constants/theme';
import { usePrefs } from '@/context/PrefsProvider';
import { useSnackbar } from '@/context/SnackbarProvider';
import { promptNotificationSettings } from '@/lib/promptNotificationSettings';

export default function EditNotificationsScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { showSnackbar } = useSnackbar();

  const turnOn = async () => {
    const wasOn = prefs.notifications;
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      const granted = status === 'granted';
      setPrefs({ notifications: granted });
      if (granted && !wasOn) showSnackbar('Notifications turned on');
      if (!granted) promptNotificationSettings();
    } catch {
      setPrefs({ notifications: false });
      promptNotificationSettings();
    }
  };

  const turnOff = () => {
    if (!prefs.notifications) return;
    setPrefs({ notifications: false });
    showSnackbar('Notifications turned off');
  };

  return (
    <Screen
      title="Stay in the loop"
      subtitle="We'll remind you when your briefing is ready."
      edges={['left', 'right']}
    >
      <View style={styles.list}>
        <SelectableRow
          title="On"
          detail="Ask for permission, then remind you at catch-up time."
          selected={prefs.notifications}
          onPress={() => void turnOn()}
        />
        <SelectableRow
          title="Off"
          detail="No briefing reminders."
          selected={!prefs.notifications}
          onPress={turnOff}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
});
