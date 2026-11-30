import { type ReactNode } from 'react';
import { Pressable } from 'react-native';
import { router } from 'expo-router';

import type { SwipePage } from '@/lib/dates';

type DateJumpMenuProps = {
  children: ReactNode;
  pages: SwipePage[];
  currentKey: string;
  onJump: (index: number) => void;
};

export function DateJumpMenu({ children }: DateJumpMenuProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Choose a date"
      onPress={() => router.navigate('/calendar')}
    >
      {children}
    </Pressable>
  );
}
