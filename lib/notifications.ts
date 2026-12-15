export const DAILY_BRIEFING_ID = 'caughtly.daily-briefing';

export const DAILY_BRIEFING_HOUR = 9;
export const DAILY_BRIEFING_MINUTE = 30;
export const DAILY_BRIEFING_BODY = 'Your Caughtly briefing is ready.';
export const DAILY_BRIEFING_TITLE = 'Caughtly';

export type NotificationSyncInput = {
  notificationsEnabled: boolean;
  permissionGranted: boolean;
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

/** One daily local reminder, or none. Never stacks a second identifier. */
export function dailyBriefingSyncPlan(
  input: NotificationSyncInput
): NotificationSyncPlan {
  if (!input.notificationsEnabled || !input.permissionGranted) {
    return { action: 'cancel', identifier: DAILY_BRIEFING_ID };
  }
  return {
    action: 'reschedule',
    identifier: DAILY_BRIEFING_ID,
    hour: DAILY_BRIEFING_HOUR,
    minute: DAILY_BRIEFING_MINUTE,
    title: DAILY_BRIEFING_TITLE,
    body: DAILY_BRIEFING_BODY,
  };
}

export async function syncDailyBriefingNotification(
  notificationsEnabled: boolean
): Promise<void> {
  try {
    const Notifications = await import('expo-notifications');
    const { status } = await Notifications.getPermissionsAsync();
    const plan = dailyBriefingSyncPlan({
      notificationsEnabled,
      permissionGranted: status === 'granted',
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
