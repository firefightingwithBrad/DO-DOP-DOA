/**
 * Test date countdown and daily study reminder helpers. Everything here is pure and works in
 * the device's local time zone, so it can be unit tested with a fixed "now".
 */

/** A calendar day in local time, written YYYY-MM-DD. */
export type DateKey = string;
/** A local time of day, written HH:MM (24-hour). */
export type TimeOfDay = string;

export interface TestDate {
  date: DateKey;
  time: TimeOfDay;
}

export interface ReminderSettings {
  enabled: boolean;
  time: TimeOfDay;
}

export const DEFAULT_TEST_TIME: TimeOfDay = '08:00';
export const DEFAULT_REMINDER_TIME: TimeOfDay = '19:00';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const pad = (n: number) => String(n).padStart(2, '0');

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== 'string') return false;
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

export function isTimeOfDay(value: unknown): value is TimeOfDay {
  return typeof value === 'string' && TIME_RE.test(value);
}

export function toDateKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toTimeOfDay(d: Date): TimeOfDay {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The local Date for a day and time of day. */
export function atLocalTime(date: DateKey, time: TimeOfDay = '00:00'): Date {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, mo - 1, d, h, mi, 0, 0);
}

export function addDays(date: DateKey, days: number): DateKey {
  const d = atLocalTime(date);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/** Whole calendar days from one day to another (negative when `to` is earlier). */
export function daysBetween(from: DateKey, to: DateKey): number {
  // Noon avoids off-by-one errors on daylight saving changes.
  const a = atLocalTime(from, '12:00').getTime();
  const b = atLocalTime(to, '12:00').getTime();
  return Math.round((b - a) / 86_400_000);
}

export interface Countdown {
  /** Milliseconds left, never negative. */
  remainingMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** Calendar days until the test day: 0 on test day, negative afterwards. */
  calendarDays: number;
  phase: 'upcoming' | 'today' | 'past';
}

export function getCountdown(test: TestDate, now: Date): Countdown {
  const target = atLocalTime(test.date, test.time);
  const remainingMs = Math.max(0, target.getTime() - now.getTime());
  const totalSeconds = Math.floor(remainingMs / 1000);
  const calendarDays = daysBetween(toDateKey(now), test.date);
  return {
    remainingMs,
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    calendarDays,
    phase: calendarDays > 0 ? 'upcoming' : calendarDays === 0 ? 'today' : 'past',
  };
}

/** "7:00 PM" style label for a time of day. */
export function formatTimeOfDay(time: TimeOfDay): string {
  const [h, m] = time.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${pad(m)} ${suffix}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Tue, Jan 12, 2027" style label for a day. */
export function formatDateKey(date: DateKey): string {
  const d = atLocalTime(date);
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export type ReminderStatus =
  | { kind: 'off' }
  | { kind: 'done' }
  | { kind: 'later'; time: TimeOfDay }
  | { kind: 'due' };

/** What the in-app reminder should say right now. */
export function getReminderStatus(reminder: ReminderSettings, studyDays: Record<DateKey, true>, now: Date): ReminderStatus {
  if (!reminder.enabled) return { kind: 'off' };
  if (studyDays[toDateKey(now)]) return { kind: 'done' };
  if (toTimeOfDay(now) < reminder.time) return { kind: 'later', time: reminder.time };
  return { kind: 'due' };
}

/** Consecutive study days ending today (or yesterday, if today has no study yet). */
export function getStudyStreak(studyDays: Record<DateKey, true>, now: Date): number {
  let day = toDateKey(now);
  if (!studyDays[day]) day = addDays(day, -1);
  let streak = 0;
  while (studyDays[day]) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

/**
 * The days a daily reminder should fire on, from today (or tomorrow once today's time has
 * passed or today's study is done) through the day before the test, capped at `limit`.
 * With no test date it covers the next `limit` days.
 */
export function upcomingReminderDays(
  reminder: ReminderSettings,
  test: TestDate | null,
  studyDays: Record<DateKey, true>,
  now: Date,
  limit = 60,
): Date[] {
  if (!reminder.enabled) return [];
  const today = toDateKey(now);
  const startToday = !studyDays[today] && toTimeOfDay(now) < reminder.time;
  let day = startToday ? today : addDays(today, 1);
  const out: Date[] = [];
  while (out.length < limit && (!test || daysBetween(day, test.date) > 0)) {
    out.push(atLocalTime(day, reminder.time));
    day = addDays(day, 1);
  }
  return out;
}

const icsDate = (date: DateKey) => date.replace(/-/g, '');
const icsDateTime = (date: DateKey, time: TimeOfDay) => `${icsDate(date)}T${time.replace(':', '')}00`;
const icsStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

/**
 * An iCalendar file with a repeating daily study reminder (with an alert) that stops the day
 * before the test, plus the test itself with an alert the evening before. Times are "floating"
 * local times, so the calendar app shows them in the phone's own time zone.
 */
export function buildReminderCalendar(opts: {
  appName: string;
  reminder: ReminderSettings;
  test: TestDate | null;
  now: Date;
  url?: string;
}): string {
  const { appName, reminder, test, now, url } = opts;
  const stamp = icsStamp(now);
  const today = toDateKey(now);
  const start = toTimeOfDay(now) < reminder.time ? today : addDays(today, 1);
  const endTime = toTimeOfDay(new Date(atLocalTime(today, reminder.time).getTime() + 30 * 60_000));
  const uidBase = `${stamp}-${Math.random().toString(36).slice(2, 10)}@driver-operator-study`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${icsText(appName)}//Study reminders//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];

  const lastReminderDay = test ? addDays(test.date, -1) : null;
  if (!lastReminderDay || daysBetween(start, lastReminderDay) >= 0) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:daily-${uidBase}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsDateTime(start, reminder.time)}`,
      `DTEND:${icsDateTime(start, endTime < reminder.time ? '23:59' : endTime)}`,
      lastReminderDay ? `RRULE:FREQ=DAILY;UNTIL=${icsDate(lastReminderDay)}T235959` : 'RRULE:FREQ=DAILY',
      `SUMMARY:${icsText(`Study: ${appName}`)}`,
      `DESCRIPTION:${icsText(`Daily study reminder${test ? ` until your test on ${formatDateKey(test.date)}` : ''}.${url ? `\nOpen the app: ${url}` : ''}`)}`,
      ...(url ? [`URL:${url}`] : []),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsText('Time to study')}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  }

  if (test && daysBetween(today, test.date) >= 0) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:test-${uidBase}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsDateTime(test.date, test.time)}`,
      `DTEND:${icsDateTime(test.date, test.time)}`,
      `SUMMARY:${icsText('Driver Operator test')}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsText('Your test is tomorrow')}`,
      'TRIGGER:-P1D',
      'END:VALARM',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
