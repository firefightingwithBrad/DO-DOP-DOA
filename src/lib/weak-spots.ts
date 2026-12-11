import type { MultipleChoiceQuestion, PracticeItem } from '@/content/schema';
import { filterPracticeItems, itemsForMode, type PracticeFilter } from '@/lib/practice';
import type { QuizAttempt } from '@/state/study-state';

/** How many weak-spot questions one review session holds. */
export const WEAK_SPOT_LIMIT = 20;
/** Correct answers in a row that take a question off the weak-spot list. */
export const CLEARED_AFTER_STREAK = 2;

export interface QuestionRecord {
  itemId: string;
  attempts: number;
  misses: number;
  /** Correct answers in a row, counting back from the latest attempt. */
  streak: number;
  lastMissedAt: string | null;
}

/**
 * Builds each question's answer record from saved quiz results (oldest first).
 * Uses only the quiz history the app already keeps, so no new data is stored.
 */
export function questionRecords(history: readonly QuizAttempt[]): Map<string, QuestionRecord> {
  const records = new Map<string, QuestionRecord>();
  const oldestFirst = [...history].sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  for (const attempt of oldestFirst) {
    const missed = new Set(attempt.missedIds);
    for (const itemId of attempt.itemIds) {
      const r = records.get(itemId) ?? { itemId, attempts: 0, misses: 0, streak: 0, lastMissedAt: null };
      r.attempts += 1;
      if (missed.has(itemId)) {
        r.misses += 1;
        r.streak = 0;
        r.lastMissedAt = attempt.finishedAt;
      } else {
        r.streak += 1;
      }
      records.set(itemId, r);
    }
  }
  return records;
}

export interface WeakSpot {
  item: MultipleChoiceQuestion;
  record: QuestionRecord;
}

/**
 * Reviewed quiz questions the learner has missed, most-missed first, within the given filter.
 * A question drops off once it has been answered correctly CLEARED_AFTER_STREAK times in a row.
 */
export function findWeakSpots(
  items: readonly PracticeItem[],
  history: readonly QuizAttempt[],
  filter: PracticeFilter = {},
  limit = WEAK_SPOT_LIMIT,
): WeakSpot[] {
  const records = questionRecords(history);
  const questions = itemsForMode(filterPracticeItems(items, { trackId: filter.trackId, readingId: filter.readingId }), 'quiz') as MultipleChoiceQuestion[];
  return questions
    .map((item) => ({ item, record: records.get(item.id) }))
    .filter((w): w is WeakSpot => !!w.record && w.record.misses > 0 && w.record.streak < CLEARED_AFTER_STREAK)
    .sort(
      (a, b) =>
        b.record.misses - a.record.misses ||
        b.record.misses / b.record.attempts - a.record.misses / a.record.attempts ||
        (b.record.lastMissedAt ?? '').localeCompare(a.record.lastMissedAt ?? ''),
    )
    .slice(0, limit);
}
