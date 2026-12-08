import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatDateKey, formatTimeOfDay, getCountdown, getReminderStatus, getStudyStreak } from '@/lib/test-date';
import { useStudy } from '@/state/StudyProvider';
import { Body, Eyebrow, Heading, Icon, PressableCard, shared } from '@/ui/components';
import { colors, fonts, radius, spacing } from '@/ui/theme';

/** Current time, refreshed every `intervalMs`. */
function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

const pad = (n: number) => String(n).padStart(2, '0');

function Unit({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.unit}>
      <Text style={styles.unitValue}>{value}</Text>
      <Text style={styles.unitLabel}>{label}</Text>
    </View>
  );
}

const openSettings = () => router.push('/test-date');

/** Countdown to the test (or a prompt to set one) and today's study reminder. */
export function TestCountdown() {
  const { state } = useStudy();
  const now = useNow(1000);
  const { testDate, reminder, studyDays } = state;
  const status = getReminderStatus(reminder, studyDays, now);
  const streak = getStudyStreak(studyDays, now);

  const reminderLine =
    status.kind === 'due' ? (
      <View style={[shared.row, styles.reminderDue]} testID="reminder-due">
        <Icon name={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }} size={18} color={colors.gold} />
        <Body style={{ flex: 1, fontWeight: '700' }}>{"Time to study. You haven't studied yet today."}</Body>
      </View>
    ) : status.kind === 'done' ? (
      <Body style={[shared.small, { color: colors.success, fontWeight: '700' }]} testID="reminder-done">
        Studied today{streak > 1 ? ` · ${streak}-day streak` : ''}
      </Body>
    ) : status.kind === 'later' ? (
      <Body muted style={shared.small}>
        Study reminder at {formatTimeOfDay(status.time)}
        {streak > 0 ? ` · ${streak}-day streak` : ''}
      </Body>
    ) : null;

  if (!testDate) {
    return (
      <PressableCard accessibilityLabel="Set your test date and daily study reminder" onPress={openSettings} testID="countdown-card">
        <View style={[shared.row, { justifyContent: 'space-between' }]}>
          <View style={[shared.gapSm, { flex: 1 }]}>
            <Eyebrow>Test date</Eyebrow>
            <Body muted>Set your test date to start a countdown{reminder.enabled ? '' : ' and get daily study reminders'}.</Body>
          </View>
          <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} color={colors.textFaint} />
        </View>
        {reminderLine}
      </PressableCard>
    );
  }

  const c = getCountdown(testDate, now);
  const when = `${formatDateKey(testDate.date)} · ${formatTimeOfDay(testDate.time)}`;
  const label =
    c.phase === 'past'
      ? 'Test date has passed'
      : c.remainingMs === 0
        ? 'Test time'
        : `${c.days} days, ${c.hours} hours, ${c.minutes} minutes until your test`;

  return (
    <PressableCard accent={colors.red} accessibilityLabel={`${label}. ${when}. Edit test date and reminders.`} onPress={openSettings} testID="countdown-card">
      <View style={[shared.row, { justifyContent: 'space-between' }]}>
        <Eyebrow>{c.phase === 'today' ? 'Test day' : 'Countdown to test'}</Eyebrow>
        <Icon name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={16} color={colors.textFaint} />
      </View>
      {c.phase === 'past' ? (
        <Heading size="md">Your test date has passed. Tap to set a new one.</Heading>
      ) : c.remainingMs === 0 ? (
        <Heading size="lg">Good luck today!</Heading>
      ) : (
        <View style={styles.clock} accessible={false}>
          <Unit value={String(c.days)} label={c.days === 1 ? 'Day' : 'Days'} />
          <Unit value={pad(c.hours)} label="Hrs" />
          <Unit value={pad(c.minutes)} label="Min" />
          <Unit value={pad(c.seconds)} label="Sec" />
        </View>
      )}
      <Body muted style={shared.small}>
        {when}
      </Body>
      {reminderLine}
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  clock: { flexDirection: 'row', gap: spacing.sm },
  unit: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
  },
  unitValue: { color: colors.text, fontFamily: fonts.heading, fontSize: 32, lineHeight: 38, fontVariant: ['tabular-nums'] },
  unitLabel: { color: colors.textFaint, fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  reminderDue: {
    gap: spacing.sm,
    backgroundColor: colors.goldDeep,
    borderRadius: radius.sm,
    padding: spacing.md,
  },
});
