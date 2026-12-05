import { StyleSheet, Text } from 'react-native';

import { Screen } from '@/components/Screen';
import { colors, typography } from '@/constants/theme';

/** Placeholder for a future paywall. No purchase flow. */
export default function MorePaywallScreen() {
  return (
    <Screen
      title="More updates"
      subtitle="Extra updates from each tool will unlock here later."
    >
      <Text style={styles.body}>
        Nothing to buy yet. The updates already in your briefing stay available.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    ...typography.body,
    color: colors.foreground,
  },
});