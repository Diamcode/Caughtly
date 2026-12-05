/**
 * iOS 26 draws a Liquid Glass capsule above the home indicator.
 * Safe-area bottom is only that indicator. expo-router and
 * react-native-screens do not export the capsule height.
 */
export const IOS_FLOATING_TAB_BAR_ALLOWANCE = 62;

const TABS_GROUP = '(tabs)';

export type TabBarInsetInput = {
  /** Undefined when BottomTabBarHeightContext has no provider. */
  contextHeight: number | undefined;
  segments: readonly string[];
  platform: string;
  iosVersion: number;
  safeBottom: number;
};

/**
 * JavaScript tabs report their bar through context.
 * Native tabs on iOS do not, so a screen inside (tabs) uses the safe area,
 * plus the floating capsule on iOS 26. Everywhere else stays 0.
 */
export function tabBarInset({
  contextHeight,
  segments,
  platform,
  iosVersion,
  safeBottom,
}: TabBarInsetInput): number {
  if (typeof contextHeight === 'number') return contextHeight;
  if (!segments.includes(TABS_GROUP)) return 0;
  if (platform === 'ios' && iosVersion >= 26) {
    return safeBottom + IOS_FLOATING_TAB_BAR_ALLOWANCE;
  }
  return safeBottom;
}
