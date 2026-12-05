import { useContext } from 'react';
import { Platform } from 'react-native';
import { useSegments } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabBarInset } from '@/lib/tabBarInset';

export { IOS_FLOATING_TAB_BAR_ALLOWANCE } from '@/lib/tabBarInset';

/**
 * Do not call useBottomTabBarHeight: it throws when the context is missing.
 * Hooks stay unconditional so settings stack screens and other tabs share one path.
 */
export function useTabBarInset(): number {
  const contextHeight = useContext(BottomTabBarHeightContext);
  const segments = useSegments();
  const { bottom } = useSafeAreaInsets();
  return tabBarInset({
    contextHeight,
    segments,
    platform: Platform.OS,
    iosVersion: Number(Platform.Version),
    safeBottom: bottom,
  });
}
