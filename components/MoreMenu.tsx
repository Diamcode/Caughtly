import { Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import { colors, radius, shadow } from '@/constants/theme';

export function MoreMenu() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="More"
      onPress={() => router.replace('/onboarding/welcome')}
      style={({ pressed }) => [styles.gearBtn, pressed && styles.pressed]}
    >
      <SymbolView
        name={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
        size={18}
        tintColor={colors.foreground}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gearBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.soft,
  },
  pressed: {
    opacity: 0.85,
  },
});
