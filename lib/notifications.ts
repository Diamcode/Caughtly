export const DAILY_BRIEFING_ID = 'caughtly.daily-briefing';

const FALLBACK_HOUR = 9;
const FALLBACK_MINUTE = 0;

export const DAILY_BRIEFING_BODY = 'Your Caughtly briefing is ready.';
export const DAILY_BRIEFING_TITLE = 'Caughtly';

const CATCH_UP_TIME = /^(\d{1,2}):(\d{2})$/;

export type NotificationSyncInput = {
  notificationsEnabled: boolean;
  permissionGranted: boolean;
  catchUpTime?: string;
};

export type NotificationSyncPlan =
  | { action: 'cancel'; identifier: string }
  | {
      action: 'reschedule';
      identifier: string;
      hour: number;
      minute: number;
      title: string;
      body: string;
    };

export function parseCatchUpTime(value: string | undefined): {
  hour: number;
  minute: number;
} {
  const match = value?.trim().match(CATCH_UP_TIME);
  if (!match) return { hour: FALLBACK_HOUR, minute: FALLBACK_MINUTE };
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) {
    return { hour: FALLBACK_HOUR, minute: FALLBACK_MINUTE };
  }
  return { hour, minute };
}

/** One daily local reminder, or none. Never stacks a second identifier. */
export function dailyBriefingSyncPlan(
  input: NotificationSyncInput
): NotificationSyncPlan {
  if (!input.notificationsEnabled || !input.permissionGranted) {
    return { action: 'cancel', identifier: DAILY_BRIEFING_ID };
  }
  const { hour, minute } = parseCatchUpTime(input.catchUpTime);
  return {
    action: 'reschedule',
    identifier: DAILY_BRIEFING_ID,
    hour,
    minute,
    title: DAILY_BRIEFING_TITLE,
    body: DAILY_BRIEFING_BODY,
  };
}

/** Turn the pref off only after the OS has denied permission. */
export async function turnOffNotificationsIfDenied(
  notificationsEnabled: boolean,
  turnOff: () => void
): Promise<void> {
  if (!notificationsEnabled) return;
  try {
    const Notifications = await import('expo-notifications');
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'denied') turnOff();
  } catch {
    // Web and Expo Go: skip rather than crash prefs load.
  }
}

export async function syncDailyBriefingNotification(
  notificationsEnabled: boolean,
  catchUpTime?: string
): Promise<void> {
  try {
    const Notifications = await import('expo-notifications');
    const { status } = await Notifications.getPermissionsAsync();
    const plan = dailyBriefingSyncPlan({
      notificationsEnabled,
      permissionGranted: status === 'granted',
      catchUpTime,
    });
    await Notifications.cancelScheduledNotificationAsync(plan.identifier);
    if (plan.action === 'cancel') return;
    await Notifications.scheduleNotificationAsync({
      identifier: plan.identifier,
      content: {
        title: plan.title,
        body: plan.body,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: plan.hour,
        minute: plan.minute,
      },
    });
  } catch {
    // Web and Expo Go gaps: skip rather than crash prefs load.
  }
}
