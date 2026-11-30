import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import {
  Button,
  Divider,
  Host,
  Menu,
} from '@expo/ui/swift-ui';
import { buttonStyle, frame, opacity } from '@expo/ui/swift-ui/modifiers';

import type { SwipePage } from '@/lib/dates';

type DateJumpMenuProps = {
  children: ReactNode;
  pages: SwipePage[];
  currentKey: string;
  onJump: (index: number) => void;
};

function formatDay(date: Date) {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function DateJumpMenu({
  children,
  pages,
  currentKey,
  onJump,
}: DateJumpMenuProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  const dayPages = pages
    .map((page, index) => ({ page, index }))
    .filter(
      (entry): entry is { page: Extract<SwipePage, { kind: 'day' }>; index: number } =>
        entry.page.kind === 'day'
    )
    .reverse();

  const openCalendar = () => {
    router.navigate('/calendar');
  };

  return (
    <View
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize((current) =>
          current.width === width && current.height === height
            ? current
            : { width, height }
        );
      }}
    >
      <View pointerEvents="none">{children}</View>
      {size.width > 0 ? (
        <Host style={styles.hit} colorScheme="light">
          <Menu
            label="Choose a date"
            modifiers={[
              buttonStyle('plain'),
              frame({ width: size.width, height: size.height }),
              opacity(0.02),
            ]}
          >
            <Menu label="Jump to a day" systemImage="calendar.day.timeline.leading">
              {dayPages.map(({ page, index }) =>
                page.key === currentKey ? (
                  <Button
                    key={page.iso}
                    label={formatDay(page.date)}
                    systemImage="checkmark"
                    onPress={() => onJump(index)}
                  />
                ) : (
                  <Button
                    key={page.iso}
                    label={formatDay(page.date)}
                    onPress={() => onJump(index)}
                  />
                )
              )}
            </Menu>
            <Divider />
            <Button
              label="Open Calendar"
              systemImage="calendar"
              onPress={openCalendar}
            />
          </Menu>
        </Host>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hit: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
