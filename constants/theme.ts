/**
 * Calm pastel system — cream canvas, lilac accents, soft mist.
 * Tuned to be clearly distinct from the earlier warm-ochre pass.
 */
export const colors = {
  background: '#F7F5F0',
  backgroundWarm: '#FAF8F5',
  foreground: '#1A1918',
  muted: '#EEEBE6',
  mutedForeground: '#8A857C',
  border: '#E5E1DA',
  card: '#FFFFFF',
  accent: '#6E5B9A',
  accentSoft: '#EBE4FF',
  accentForeground: '#FFFFFF',
  lavender: '#EBE4FF',
  blush: '#FFE8EF',
  mist: '#E8F1F8',
  sage: '#E8F3EA',
  peach: '#FFE8D6',
  cream: '#FBF3EA',
  butter: '#FFF3C9',
  sky: '#D9F0FF',
  danger: '#DC2626',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const fonts = {
  display: 'LibreBaskerville_400Regular',
  displayBold: 'LibreBaskerville_700Bold',
  sans: 'System',
};

export const typography = {
  display: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 42,
    letterSpacing: -0.5,
  },
  displaySmall: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.3,
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.4,
  },
  heading: {
    fontSize: 17,
    fontWeight: '600' as const,
    lineHeight: 24,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 24,
  },
  bodyBold: {
    fontSize: 16,
    fontWeight: '600' as const,
    lineHeight: 24,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
    lineHeight: 18,
  },
  label: {
    fontSize: 11,
    fontWeight: '600' as const,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },
};

export const radius = {
  sm: 12,
  md: 18,
  lg: 24,
  xl: 32,
  full: 9999,
};

export const shadow = {
  soft: {
    shadowColor: '#8A7E9A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  pill: {
    shadowColor: '#8A7E9A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
};

/** Icon + label row of the tab bar, excluding the home indicator. */
export const tabBarContentHeight = 56;

/** Extra bottom padding so the last list items aren’t tight against the tab bar */
export const tabBarClearance = tabBarContentHeight + spacing.md;

export function tabScreenBottomPad(bottomInset: number) {
  return bottomInset + tabBarContentHeight + spacing.md;
}
