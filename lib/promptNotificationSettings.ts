import { Alert, Linking, Platform } from 'react-native';

export const NOTIFICATIONS_OFF_MESSAGE =
  'Notifications are off for Caughtly in iOS Settings';

/**
 * iOS will not show the system prompt again after a denial.
 * Web Alert.alert drops button callbacks, so web uses window.confirm.
 */
export function promptNotificationSettings(): void {
  const openSettings = () => {
    void Linking.openSettings();
  };

  if (Platform.OS === 'web') {
    if (window.confirm(NOTIFICATIONS_OFF_MESSAGE)) openSettings();
    return;
  }

  Alert.alert(NOTIFICATIONS_OFF_MESSAGE, undefined, [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open Settings', onPress: openSettings },
  ]);
}
