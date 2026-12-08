import type { DateKey, ReminderSettings, TestDate } from '@/lib/test-date';

/**
 * A web app added to the iPhone home screen cannot schedule local notifications. Real pushes
 * there would need Web Push and a server, which this offline, server-free app does not have, so
 * the web build relies on the in-app reminder and the calendar (.ics) reminder instead.
 */
export const notificationsSupported = false;

export async function requestReminderPermission(): Promise<boolean> {
  return false;
}

export async function syncStudyReminders(_opts: {
  reminder: ReminderSettings;
  testDate: TestDate | null;
  studyDays: Record<DateKey, true>;
  appName: string;
}): Promise<void> {}
