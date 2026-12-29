import type { PracticeItem } from '@/content/schema';
import type { PracticeSession, QuizAttempt } from '@/state/study-state';

/** One question's saved answer record. Updated the moment an answer is submitted. */
export interface QuestionStat {
  attempts: number;
  misses: number;
  /** Correct answers in a row, counting back from the latest. 0 means the latest answer was wrong. */
  streak: number;
  lastMissedAt: string | null;
}

/** Keyed by question id. A question with no entry has never been answered. */
export type QuestionStats = Readonly<Record<string, QuestionStat>>;

export function recordAnswer(stats: QuestionStats, itemId: string, correct: boolean, at: string): QuestionStats {
  const prev = stats[itemId] ?? { attempts: 0, misses: 0, streak: 0, lastMissedAt: null };
  return {
    ...stats,
    [itemId]: {
      attempts: prev.attempts + 1,
      misses: prev.misses + (correct ? 0 : 1),
      streak: correct ? prev.streak + 1 : 0,
      lastMissedAt: correct ? prev.lastMissedAt : at,
    },
  };
}

/**
 * Builds the records for people updating from a version that only kept finished quizzes.
 * Also recovers answers from a quiz that was left early and is still saved on the device.
 */
export function statsFromSavedQuizzes(
  history: readonly QuizAttempt[],
  activeSession: PracticeSession | null,
  items: readonly PracticeItem[],
): QuestionStats {
  let stats: QuestionStats = {};
  const oldestFirst = [...history].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  for (const attempt of oldestFirst) {
    const missed = new Set(attempt.missedIds);
    for (const id of attempt.itemIds) {
      if (attempt.answers?.[id] === undefined) continue;
      stats = recordAnswer(stats, id, !missed.has(id), attempt.finishedAt);
    }
  }
  if (activeSession?.mode === 'quiz') {
    const byId = new Map(items.map((i) => [i.id, i]));
    for (const [id, choiceId] of Object.entries(activeSession.answers ?? {})) {
      const item = byId.get(id);
      if (item?.kind === 'multipleChoice') stats = recordAnswer(stats, id, choiceId === item.answerId, activeSession.startedAt);
    }
  }
  return stats;
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** Reads saved records defensively, dropping any damaged entry. */
export function parseQuestionStats(raw: Record<string, unknown>): QuestionStats {
  const stats: Record<string, QuestionStat> = {};
  for (const [id, value] of Object.entries(raw)) {
    if (typeof value !== 'object' || value === null) continue;
    const { attempts, misses, streak, lastMissedAt } = value as Record<string, unknown>;
    if (!isCount(attempts) || attempts === 0 || !isCount(misses) || !isCount(streak)) continue;
    stats[id] = { attempts, misses, streak, lastMissedAt: typeof lastMissedAt === 'string' ? lastMissedAt : null };
  }
  return stats;
}
