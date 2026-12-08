import {
  addDays,
  buildReminderCalendar,
  daysBetween,
  formatDateKey,
  formatTimeOfDay,
  getCountdown,
  getReminderStatus,
  getStudyStreak,
  isDateKey,
  upcomingReminderDays,
} from '@/lib/test-date';
import { deserializeState, initialState, serializeState, studyReducer } from '@/state/study-state';

const local = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s);
const test = { date: '2027-01-12', time: '08:00' };

describe('test date countdown', () => {
  it('counts days, hours, minutes and seconds to the test start', () => {
    const c = getCountdown(test, local(2027, 1, 10, 6, 30, 15));
    expect(c).toMatchObject({ days: 2, hours: 1, minutes: 29, seconds: 45, calendarDays: 2, phase: 'upcoming' });
  });

  it('reports test day and stops at zero once the test has started', () => {
    expect(getCountdown(test, local(2027, 1, 12, 7, 0))).toMatchObject({ days: 0, hours: 1, phase: 'today' });
    expect(getCountdown(test, local(2027, 1, 12, 9, 0))).toMatchObject({ remainingMs: 0, phase: 'today' });
    expect(getCountdown(test, local(2027, 1, 13, 9, 0))).toMatchObject({ remainingMs: 0, phase: 'past' });
  });

  it('handles calendar math across months and validates dates', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-08', '2027-01-12')).toBe(35);
    expect(isDateKey('2027-02-29')).toBe(false);
    expect(isDateKey('2028-02-29')).toBe(true);
    expect(formatDateKey('2027-01-12')).toBe('Tue, Jan 12, 2027');
    expect(formatTimeOfDay('19:05')).toBe('7:05 PM');
    expect(formatTimeOfDay('00:30')).toBe('12:30 AM');
  });
});

describe('daily study reminder', () => {
  const reminder = { enabled: true, time: '19:00' };

  it('is quiet before the reminder time, due after it, and done once studied', () => {
    expect(getReminderStatus(reminder, {}, local(2027, 1, 5, 12))).toEqual({ kind: 'later', time: '19:00' });
    expect(getReminderStatus(reminder, {}, local(2027, 1, 5, 19, 1))).toEqual({ kind: 'due' });
    expect(getReminderStatus(reminder, { '2027-01-05': true }, local(2027, 1, 5, 20))).toEqual({ kind: 'done' });
    expect(getReminderStatus({ ...reminder, enabled: false }, {}, local(2027, 1, 5, 20))).toEqual({ kind: 'off' });
  });

  it('counts a streak through yesterday when today is not done yet', () => {
    const days = { '2027-01-03': true, '2027-01-04': true, '2027-01-05': true } as const;
    expect(getStudyStreak(days, local(2027, 1, 5, 9))).toBe(3);
    expect(getStudyStreak(days, local(2027, 1, 6, 9))).toBe(3);
    expect(getStudyStreak(days, local(2027, 1, 7, 9))).toBe(0);
  });

  it('schedules one reminder a day through the day before the test, skipping today once studied', () => {
    const days = upcomingReminderDays(reminder, test, {}, local(2027, 1, 9, 12));
    expect(days.map((d) => d.toString())).toEqual([local(2027, 1, 9, 19), local(2027, 1, 10, 19), local(2027, 1, 11, 19)].map((d) => d.toString()));
    expect(upcomingReminderDays(reminder, test, { '2027-01-09': true }, local(2027, 1, 9, 12))).toHaveLength(2);
    expect(upcomingReminderDays(reminder, null, {}, local(2027, 1, 9, 20), 5)).toHaveLength(5);
    expect(upcomingReminderDays({ ...reminder, enabled: false }, test, {}, local(2027, 1, 9, 12))).toEqual([]);
  });
});

describe('calendar reminder file', () => {
  it('repeats daily until the day before the test and adds the test with an alert', () => {
    const ics = buildReminderCalendar({ appName: 'Driver Operator Study', reminder: { enabled: true, time: '19:00' }, test, now: local(2026, 12, 8, 10), url: 'https://example.test/app/' });
    expect(ics).toContain('DTSTART:20261208T190000');
    expect(ics).toContain('DTEND:20261208T193000');
    expect(ics).toContain('RRULE:FREQ=DAILY;UNTIL=20270111T235959');
    expect(ics).toContain('DTSTART:20270112T080000');
    expect(ics).toContain('TRIGGER:-P1D');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('starts tomorrow once today’s reminder time has passed, and repeats forever with no test date', () => {
    const ics = buildReminderCalendar({ appName: 'App', reminder: { enabled: true, time: '07:00' }, test: null, now: local(2026, 12, 8, 10) });
    expect(ics).toContain('DTSTART:20261209T070000');
    expect(ics).toContain('RRULE:FREQ=DAILY\r\n');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });
});

describe('stored test date and reminder', () => {
  it('records a study day for study actions but not for settings changes', () => {
    const at = local(2027, 1, 5, 9).toISOString();
    let s = studyReducer(initialState, { type: 'setReminder', reminder: { enabled: true, time: '18:30' } });
    expect(s.studyDays).toEqual({});
    s = studyReducer(s, { type: 'openReading', readingId: 'ifsta-paad-4e-ch02', at });
    expect(s.studyDays).toEqual({ '2027-01-05': true });
  });

  it('round-trips through storage and loads older saved data without the new fields', () => {
    const s = studyReducer(initialState, { type: 'setTestDate', testDate: test });
    expect(deserializeState(serializeState(s)).testDate).toEqual(test);
    const old = JSON.parse(serializeState(initialState));
    delete old.testDate;
    delete old.reminder;
    delete old.studyDays;
    const loaded = deserializeState(JSON.stringify(old));
    expect(loaded.testDate).toBeNull();
    expect(loaded.reminder).toEqual(initialState.reminder);
    expect(deserializeState(JSON.stringify({ ...old, testDate: { date: 'soon', time: '8' } })).testDate).toBeNull();
  });
});
