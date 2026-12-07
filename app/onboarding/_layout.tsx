import { Stack } from 'expo-router';

import { OnboardingProgress } from '@/components/OnboardingProgress';
import { colors } from '@/constants/theme';

function progressOptions(step: number) {
  return {
    title: '',
    headerTitle: () => <OnboardingProgress step={step} />,
    headerTitleAlign: 'center' as const,
  };
}

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        headerShadowVisible: false,
        headerBackTitle: 'Back',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen
        name="splash"
        options={{
          headerShown: false,
          gestureEnabled: false,
          animation: 'none',
          contentStyle: { backgroundColor: colors.accent },
        }}
      />
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="role" options={progressOptions(1)} />
      <Stack.Screen name="tools" options={progressOptions(2)} />
      <Stack.Screen name="catch-up" options={progressOptions(3)} />
      <Stack.Screen name="building" options={{ headerShown: false }} />
      <Stack.Screen name="preview" options={progressOptions(4)} />
      <Stack.Screen name="paywall" options={{ title: '', headerTitle: () => null }} />
    </Stack>
  );
}
