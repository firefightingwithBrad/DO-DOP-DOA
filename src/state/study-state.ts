import { DEFAULT_GO_MODE_SETTINGS, parseGoModeSettings, type GoModeSettings } from '@/lib/go-mode';
import type { PracticeFilter, PracticeMode } from '@/lib/practice';
import {
  DEFAULT_REMINDER_TIME,
  isDateKey,
  isTimeOfDay,
  toDateKey,
  type DateKey,
  type ReminderSettings,
  type TestDate,
} from '@/lib/test-date';

/** Everything the learner creates is stored on the device under one versioned key. */
export const STORAGE_KEY = 'driver-operator-study/state';
export const STATE_VERSION = 1;
export const MAX_QUIZ_HISTORY = 100;

export interface PracticeSession {
  id: string;
  mode: PracticeMode;
  filter: PracticeFilter;
  itemIds: string[];
  index: number;
  /** Quiz answers by question id (choice id). Unused for flashcards. */
  answers: Record<string, string>;
  startedAt: string;
}

export interface QuizAttempt {
  id: string;
  filter: PracticeFilter;
  itemIds: string[];
  answers: Record<string, string>;
  correct: number;
  total: number;
  missedIds: string[];
  finishedAt: string;
}

export type LastActivity =
  | { kind: 'reading'; readingId: string; trackId?: string; at: string }
  | { kind: 'practice'; sessionId: string; mode: PracticeMode; at: string };

export interface StudyState {
  version: typeof STATE_VERSION;
  /** Keyed by edition-specific reading ID, so completion is shared by every track that assigns it. */
  completedReadings: Record<string, { completedAt: string }>;
  notes: Record<string, { text: string; updatedAt: string }>;
  bookmarks: Record<string, { savedAt: string }>;
  quizHistory: QuizAttempt[];
  activeSession: PracticeSession | null;
  lastActivity: LastActivity | null;
  /** Optional test date for the countdown. */
  testDate: TestDate | null;
  /** Daily study reminder (in-app on every platform, plus notifications on native builds). */
  reminder: ReminderSettings;
  /** Local days with any study activity, used to quiet the reminder once today's study is done. */
  studyDays: Record<DateKey, true>;
  /** Go Mode (audio quizzing) choices, remembered between sessions. */
  goMode: GoModeSettings;
}

export const initialState: StudyState = {
  version: STATE_VERSION,
  completedReadings: {},
  notes: {},
  bookmarks: {},
  quizHistory: [],
  activeSession: null,
  lastActivity: null,
  testDate: null,
  reminder: { enabled: false, time: DEFAULT_REMINDER_TIME },
  studyDays: {},
  goMode: DEFAULT_GO_MODE_SETTINGS,
};

export type StudyAction =
  | { type: 'hydrate'; state: StudyState }
  | { type: 'setReadingComplete'; readingId: string; complete: boolean; at: string }
  | { type: 'openReading'; readingId: string; trackId?: string; at: string }
  | { type: 'saveNote'; readingId: string; text: string; at: string }
  | { type: 'toggleBookmark'; itemId: string; at: string }
  | { type: 'startSession'; session: PracticeSession; at: string }
  | { type: 'resumeSession'; at: string }
  | { type: 'setSessionIndex'; index: number }
  | { type: 'answerQuestion'; itemId: string; choiceId: string }
  | { type: 'finishQuiz'; attempt: QuizAttempt }
  | { type: 'endSession' }
  | { type: 'setTestDate'; testDate: TestDate | null }
  | { type: 'setReminder'; reminder: ReminderSettings }
  | { type: 'setGoMode'; settings: GoModeSettings }
  | { type: 'goModeListened'; at: string }
  | { type: 'reset' };

/** Actions that count as studying for the daily reminder. */
const STUDY_ACTIONS = new Set<StudyAction['type']>(['setReadingComplete', 'openReading', 'saveNote', 'startSession', 'resumeSession', 'answerQuestion', 'finishQuiz', 'goModeListened']);

const MAX_STUDY_DAYS = 400;

function markStudyDay(state: StudyState, at: string): StudyState {
  const day = toDateKey(new Date(at));
  if (state.studyDays[day]) return state;
  const days = [...Object.keys(state.studyDays), day].sort().slice(-MAX_STUDY_DAYS);
  return { ...state, studyDays: Object.fromEntries(days.map((d) => [d, true as const])) };
}

export function studyReducer(state: StudyState, action: StudyAction): StudyState {
  const next = applyAction(state, action);
  if (next !== state && STUDY_ACTIONS.has(action.type)) {
    const at = 'at' in action ? action.at : action.type === 'finishQuiz' ? action.attempt.finishedAt : new Date().toISOString();
    return markStudyDay(next, at);
  }
  return next;
}

function applyAction(state: StudyState, action: StudyAction): StudyState {
  switch (action.type) {
    case 'hydrate':
      return action.state;
    case 'setReadingComplete': {
      const completedReadings = { ...state.completedReadings };
      if (action.complete) completedReadings[action.readingId] = { completedAt: action.at };
      else delete completedReadings[action.readingId];
      return { ...state, completedReadings };
    }
    case 'openReading':
      return {
        ...state,
        lastActivity: { kind: 'reading', readingId: action.readingId, trackId: action.trackId, at: action.at },
      };
    case 'saveNote': {
      const notes = { ...state.notes };
      if (action.text.trim()) notes[action.readingId] = { text: action.text, updatedAt: action.at };
      else delete notes[action.readingId];
      return { ...state, notes };
    }
    case 'toggleBookmark': {
      const bookmarks = { ...state.bookmarks };
      if (bookmarks[action.itemId]) delete bookmarks[action.itemId];
      else bookmarks[action.itemId] = { savedAt: action.at };
      return { ...state, bookmarks };
    }
    case 'startSession':
      return {
        ...state,
        activeSession: action.session,
        lastActivity: { kind: 'practice', sessionId: action.session.id, mode: action.session.mode, at: action.at },
      };
    case 'resumeSession':
      if (!state.activeSession) return state;
      return {
        ...state,
        lastActivity: {
          kind: 'practice',
          sessionId: state.activeSession.id,
          mode: state.activeSession.mode,
          at: action.at,
        },
      };
    case 'setSessionIndex':
      if (!state.activeSession) return state;
      return { ...state, activeSession: { ...state.activeSession, index: action.index } };
    case 'answerQuestion':
      if (!state.activeSession || state.activeSession.answers[action.itemId]) return state;
      return {
        ...state,
        activeSession: {
          ...state.activeSession,
          answers: { ...state.activeSession.answers, [action.itemId]: action.choiceId },
        },
      };
    case 'finishQuiz':
      return {
        ...state,
        quizHistory: [action.attempt, ...state.quizHistory].slice(0, MAX_QUIZ_HISTORY),
        activeSession: null,
        lastActivity: state.lastActivity?.kind === 'practice' ? null : state.lastActivity,
      };
    case 'endSession':
      return {
        ...state,
        activeSession: null,
        lastActivity: state.lastActivity?.kind === 'practice' ? null : state.lastActivity,
      };
    case 'setTestDate':
      return { ...state, testDate: action.testDate };
    case 'setReminder':
      return { ...state, reminder: action.reminder };
    case 'setGoMode':
      return { ...state, goMode: action.settings };
    case 'goModeListened':
      // Only marks today as a study day (see studyReducer); nothing else to store.
      return { ...state };
    case 'reset':
      return initialState;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Parses stored JSON defensively: unknown or corrupt data falls back to a fresh state. */
export function deserializeState(json: string | null): StudyState {
  if (!json) return initialState;
  try {
    const parsed: unknown = JSON.parse(json);
    if (!isRecord(parsed) || parsed.version !== STATE_VERSION) return initialState;
    return {
      version: STATE_VERSION,
      completedReadings: isRecord(parsed.completedReadings) ? (parsed.completedReadings as StudyState['completedReadings']) : {},
      notes: isRecord(parsed.notes) ? (parsed.notes as StudyState['notes']) : {},
      bookmarks: isRecord(parsed.bookmarks) ? (parsed.bookmarks as StudyState['bookmarks']) : {},
      quizHistory: Array.isArray(parsed.quizHistory) ? (parsed.quizHistory as QuizAttempt[]) : [],
      activeSession: isRecord(parsed.activeSession) ? (parsed.activeSession as unknown as PracticeSession) : null,
      lastActivity: isRecord(parsed.lastActivity) ? (parsed.lastActivity as unknown as LastActivity) : null,
      testDate: parseTestDate(parsed.testDate),
      reminder: parseReminder(parsed.reminder),
      studyDays: isRecord(parsed.studyDays)
        ? Object.fromEntries(Object.keys(parsed.studyDays).filter(isDateKey).map((d) => [d, true as const]))
        : {},
      goMode: parseGoModeSettings(parsed.goMode),
    };
  } catch {
    return initialState;
  }
}

function parseTestDate(v: unknown): TestDate | null {
  if (!isRecord(v) || !isDateKey(v.date) || !isTimeOfDay(v.time)) return null;
  return { date: v.date, time: v.time };
}

function parseReminder(v: unknown): ReminderSettings {
  if (!isRecord(v)) return initialState.reminder;
  return { enabled: v.enabled === true, time: isTimeOfDay(v.time) ? v.time : DEFAULT_REMINDER_TIME };
}

export function serializeState(state: StudyState): string {
  return JSON.stringify(state);
}

export function completedSet(state: StudyState): Set<string> {
  return new Set(Object.keys(state.completedReadings));
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
