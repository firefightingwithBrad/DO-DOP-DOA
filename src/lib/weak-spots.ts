import type { MultipleChoiceQuestion, PracticeItem } from '@/content/schema';
import { filterPracticeItems, itemsForMode, type PracticeFilter } from '@/lib/practice';
import type { QuestionStat, QuestionStats } from '@/lib/question-stats';

/** How many weak-spot questions one review session holds. */
export const WEAK_SPOT_LIMIT = 20;
/** Correct answers in a row that take a question off the weak-spot list. */
export const CLEARED_AFTER_STREAK = 2;

export interface WeakSpot {
  item: MultipleChoiceQuestion;
  record: QuestionStat;
}

/**
 * Reviewed quiz questions the learner has missed, most-missed first, within the given filter.
 * A question drops off once it has been answered correctly CLEARED_AFTER_STREAK times in a row.
 */
export function findWeakSpots(
  items: readonly PracticeItem[],
  stats: QuestionStats,
  filter: PracticeFilter = {},
  limit = WEAK_SPOT_LIMIT,
): WeakSpot[] {
  const questions = itemsForMode(filterPracticeItems(items, { trackId: filter.trackId, readingId: filter.readingId }), 'quiz') as MultipleChoiceQuestion[];
  return questions
    .map((item) => ({ item, record: stats[item.id] }))
    .filter((w): w is WeakSpot => !!w.record && w.record.misses > 0 && w.record.streak < CLEARED_AFTER_STREAK)
    .sort(
      (a, b) =>
        b.record.misses - a.record.misses ||
        b.record.misses / b.record.attempts - a.record.misses / a.record.attempts ||
        (b.record.lastMissedAt ?? '').localeCompare(a.record.lastMissedAt ?? ''),
    )
    .slice(0, limit);
}
