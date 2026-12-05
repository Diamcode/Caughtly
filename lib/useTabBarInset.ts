import { useContext } from 'react';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';

/**
 * Height of the tab bar inside a tab screen, including the home indicator.
 * Screens outside the tabs (onboarding, paywall) have no provider, so this is 0.
 * Do not call useBottomTabBarHeight: it throws when the context is missing.
 */
export function useTabBarInset(): number {
  return useContext(BottomTabBarHeightContext) ?? 0;
}
