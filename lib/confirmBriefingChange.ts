import { Alert } from 'react-native';

/** Native confirm before a role or tracked-tool change rewrites the briefing. */
export function confirmBriefingChange(onConfirm: () => void): void {
  Alert.alert(
    'Change your briefing?',
    'Today and Calendar will show a different set of cards. Updates already on this device stay saved.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Change', onPress: onConfirm },
    ]
  );
}
