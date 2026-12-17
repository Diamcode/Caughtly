import { Link, Stack } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { Screen } from '@/components/Screen';
import { colors, typography } from '@/constants/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <Screen title="Not found" edges={['left', 'right']}>
        <Text style={styles.body}>This page doesn't exist.</Text>
        <Link href="/" style={styles.link}>
          Go home
        </Link>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  body: {
    ...typography.body,
    color: colors.mutedForeground,
  },
  link: {
    ...typography.bodyBold,
    color: colors.accent,
    marginTop: 8,
  },
});
