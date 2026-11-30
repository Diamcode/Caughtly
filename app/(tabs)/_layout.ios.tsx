import { NativeTabs } from 'expo-router/native-tabs';

import { colors } from '@/constants/theme';

export default function TabLayout() {
  return (
    <NativeTabs
      tintColor={colors.accent}
      iconColor={{
        default: colors.mutedForeground,
        selected: colors.accent,
      }}
      labelStyle={{
        default: { color: colors.mutedForeground, fontSize: 11, fontWeight: '600' },
        selected: { color: colors.accent, fontSize: 11, fontWeight: '600' },
      }}
      backgroundColor={colors.card}
      shadowColor="transparent"
      disableTransparentOnScrollEdge
      minimizeBehavior="never"
    >
      <NativeTabs.Trigger name="today">
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'sun.max', selected: 'sun.max.fill' }}
          md={{ default: 'wb_sunny', selected: 'wb_sunny' }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="calendar">
        <NativeTabs.Trigger.Label>Calendar</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'calendar', selected: 'calendar' }}
          md={{ default: 'calendar_month', selected: 'calendar_month' }}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>Me</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person', selected: 'person.fill' }}
          md={{ default: 'person', selected: 'person' }}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
