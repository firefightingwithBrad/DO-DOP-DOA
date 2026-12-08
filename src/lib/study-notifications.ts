import * as Notifications from 'expo-notifications';

import { upcomingReminderDays, type DateKey, type ReminderSettings, type TestDate } from '@/lib/test-date';

/** Native builds: real local notifications. iOS keeps at most 64 pending, so schedule well under that. */
export const notificationsSupported = true;

const MAX_SCHEDULED = 45;
const REMINDER_TAG = 'study-reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function requestReminderPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Replaces our scheduled reminders with one per day from now until the day before the test,
 * skipping today once today's study is done. Called whenever the settings or study days change.
 */
export async function syncStudyReminders(opts: {
  reminder: ReminderSettings;
  testDate: TestDate | null;
  studyDays: Record<DateKey, true>;
  appName: string;
}): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.content.data?.tag === REMINDER_TAG)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!opts.reminder.enabled) return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;

  const days = upcomingReminderDays(opts.reminder, opts.testDate, opts.studyDays, new Date(), MAX_SCHEDULED);
  for (const date of days) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Time to study',
        body: opts.testDate ? 'Keep your streak going before test day.' : 'A few minutes of practice keeps it fresh.',
        data: { tag: REMINDER_TAG },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    });
  }
}
