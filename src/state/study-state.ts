import type { PracticeFilter, PracticeMode } from '@/lib/practice';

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
}

export const initialState: StudyState = {
  version: STATE_VERSION,
  completedReadings: {},
  notes: {},
  bookmarks: {},
  quizHistory: [],
  activeSession: null,
  lastActivity: null,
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
  | { type: 'reset' };

export function studyReducer(state: StudyState, action: StudyAction): StudyState {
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
    };
  } catch {
    return initialState;
  }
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
