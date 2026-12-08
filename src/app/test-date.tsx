import { useState } from 'react';
import { Switch, View } from 'react-native';

import { APP_NAME } from '@/config/brand';
import { appUrl, calendarExportSupported, exportCalendarFile } from '@/lib/calendar-export';
import { notificationsSupported, requestReminderPermission } from '@/lib/study-notifications';
import { buildReminderCalendar, DEFAULT_TEST_TIME, formatDateKey, formatTimeOfDay, toDateKey } from '@/lib/test-date';
import { useStudy } from '@/state/StudyProvider';
import { Body, Button, Card, Eyebrow, Heading, Screen, shared } from '@/ui/components';
import { DateTimeField } from '@/ui/DateTimeField';
import { colors } from '@/ui/theme';

export default function TestDateScreen() {
  const { state, dispatch } = useStudy();
  const { testDate, reminder } = state;
  const today = toDateKey(new Date());
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [calendarSaved, setCalendarSaved] = useState(false);

  const setReminderEnabled = async (enabled: boolean) => {
    setPermissionDenied(false);
    if (enabled && notificationsSupported) {
      const granted = await requestReminderPermission();
      if (!granted) setPermissionDenied(true);
    }
    dispatch({ type: 'setReminder', reminder: { ...reminder, enabled } });
  };

  const addToCalendar = () => {
    const ics = buildReminderCalendar({ appName: APP_NAME, reminder, test: testDate, now: new Date(), url: appUrl() });
    exportCalendarFile(ics, 'study-reminder.ics');
    setCalendarSaved(true);
  };

  return (
    <Screen>
      <Card style={shared.gapMd}>
        <Eyebrow>Test date</Eyebrow>
        <Body muted>Optional. Set it to see a countdown on the Study tab.</Body>
        <View style={[shared.row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }]}>
          <Body>Date</Body>
          <DateTimeField
            mode="date"
            testID="test-date-input"
            accessibilityLabel="Test date"
            value={testDate?.date ?? ''}
            minimumDate={today}
            onChange={(date) => dispatch({ type: 'setTestDate', testDate: { date, time: testDate?.time ?? DEFAULT_TEST_TIME } })}
          />
        </View>
        {testDate ? (
          <>
            <View style={[shared.row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }]}>
              <Body>Start time</Body>
              <DateTimeField
                mode="time"
                testID="test-time-input"
                accessibilityLabel="Test start time"
                value={testDate.time}
                onChange={(time) => dispatch({ type: 'setTestDate', testDate: { ...testDate, time } })}
              />
            </View>
            <Body muted style={shared.small}>
              {formatDateKey(testDate.date)} at {formatTimeOfDay(testDate.time)}
            </Body>
            <Button label="Remove test date" variant="ghost" onPress={() => dispatch({ type: 'setTestDate', testDate: null })} />
          </>
        ) : null}
      </Card>

      <Card style={shared.gapMd}>
        <Eyebrow>Daily study reminder</Eyebrow>
        <View style={[shared.row, { justifyContent: 'space-between', gap: 12 }]}>
          <Heading size="sm" style={{ flex: 1 }}>
            Remind me every day
          </Heading>
          <Switch
            testID="reminder-switch"
            accessibilityLabel="Remind me to study every day"
            value={reminder.enabled}
            onValueChange={setReminderEnabled}
            trackColor={{ true: colors.red, false: colors.border }}
            thumbColor={colors.white}
            {...{ activeThumbColor: colors.white }}
          />
        </View>
        {reminder.enabled ? (
          <View style={[shared.row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }]}>
            <Body>Time</Body>
            <DateTimeField
              mode="time"
              testID="reminder-time-input"
              accessibilityLabel="Reminder time"
              value={reminder.time}
              onChange={(time) => dispatch({ type: 'setReminder', reminder: { ...reminder, time } })}
            />
          </View>
        ) : null}

        {notificationsSupported ? (
          <Body muted style={shared.small}>
            {permissionDenied
              ? 'Notifications are turned off for this app. Turn them on in Settings to get the daily alert.'
              : `You get a notification at ${formatTimeOfDay(reminder.time)} each day${testDate ? ' until your test' : ''}, skipped on days you have already studied.`}
          </Body>
        ) : (
          <Body muted style={shared.small}>
            {
              "The Study tab shows the reminder when you open the app. A web app on the iPhone home screen can't send notifications on its own, so to get an alert even when the app is closed, add the reminder to your calendar."
            }
          </Body>
        )}

        {calendarExportSupported && reminder.enabled ? (
          <View style={shared.gapSm}>
            <Button
              label="Add daily reminder to Calendar"
              variant="secondary"
              icon={{ ios: 'calendar.badge.plus', android: 'event', web: 'event' }}
              onPress={addToCalendar}
              testID="add-to-calendar"
            />
            <Body muted style={shared.small}>
              {calendarSaved
                ? 'Open the downloaded file and tap Add All. If you change the time or test date later, delete the old event and add it again.'
                : `Adds a ${formatTimeOfDay(reminder.time)} alert every day${testDate ? `, ending the day before your test, plus the test itself` : ''}.`}
            </Body>
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}
