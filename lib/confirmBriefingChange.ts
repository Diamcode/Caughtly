import { Alert, Platform } from 'react-native';

const TITLE = 'Change your briefing?';
const MESSAGE =
  'Today and Calendar will show a different set of cards. Updates already on this device stay saved.';

/**
 * Confirm before Settings changes role or tracked tools.
 * Web Alert.alert drops button callbacks, so web uses window.confirm.
 * iOS and Android keep the native alert. The paywall does not call this.
 */
export function confirmBriefingChange(onConfirm: () => void): void {
  if (Platform.OS === 'web') {
    if (window.confirm(`${TITLE}\n\n${MESSAGE}`)) onConfirm();
    return;
  }

  Alert.alert(TITLE, MESSAGE, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Change', onPress: onConfirm },
  ]);
}
