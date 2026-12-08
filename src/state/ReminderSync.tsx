import { useEffect } from 'react';
import { AppState } from 'react-native';

import { APP_NAME } from '@/config/brand';
import { syncStudyReminders } from '@/lib/study-notifications';
import { toDateKey } from '@/lib/test-date';
import { useStudy } from '@/state/StudyProvider';

/**
 * Keeps scheduled native notifications in step with the reminder settings, test date and
 * today's study. Does nothing on web, which has no local notifications.
 */
export function ReminderSync() {
  const { state, hydrated } = useStudy();
  const { reminder, testDate, studyDays } = state;
  const studiedToday = !!studyDays[toDateKey(new Date())];

  useEffect(() => {
    if (!hydrated) return;
    const sync = () => syncStudyReminders({ reminder, testDate, studyDays, appName: APP_NAME }).catch(() => undefined);
    sync();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') sync();
    });
    return () => sub.remove();
    // studiedToday (not the whole studyDays map) decides whether today's alert is skipped.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, reminder.enabled, reminder.time, testDate?.date, studiedToday]);

  return null;
}
