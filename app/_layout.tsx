import {
  LibreBaskerville_400Regular,
  LibreBaskerville_700Bold,
} from '@expo-google-fonts/libre-baskerville';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import { BriefingUiProvider } from '@/context/BriefingUiProvider';
import { PrefsProvider } from '@/context/PrefsProvider';
import { SnackbarProvider } from '@/context/SnackbarProvider';
import { EntitlementProvider } from '@/lib/useEntitlement';
import { UpdatesProvider } from '@/context/UpdatesProvider';
import { colors } from '@/constants/theme';

SplashScreen.preventAutoHideAsync();

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const [loaded, error] = useFonts({
    LibreBaskerville_400Regular,
    LibreBaskerville_700Bold,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <EntitlementProvider>
    <PrefsProvider>
      <UpdatesProvider>
        <BriefingUiProvider>
          <SnackbarProvider>
          <GestureHandlerRootView style={{ flex: 1 }}>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.foreground,
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="onboarding" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="update/[id]"
              options={{ title: 'Update', presentation: 'card' }}
            />
            <Stack.Screen
              name="paywall"
              options={{ title: '', presentation: 'modal', headerShown: false }}
            />
          </Stack>
          </GestureHandlerRootView>
          </SnackbarProvider>
        </BriefingUiProvider>
      </UpdatesProvider>
    </PrefsProvider>
    </EntitlementProvider>
  );
}
