import { Stack } from 'expo-router';

import { colors } from '@/constants/theme';

export default function SettingsStack() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
        headerBackTitle: 'Me',
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="role" options={{ title: 'What you do' }} />
      <Stack.Screen name="tools" options={{ title: 'Tools' }} />
      <Stack.Screen name="catch-up" options={{ title: 'Catch-up time' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
    </Stack>
  );
}
