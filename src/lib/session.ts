import type { MultipleChoiceQuestion, PracticeItem } from '@/content/schema';
import { filterPracticeItems, itemsForMode, scoreQuiz, type PracticeFilter, type PracticeMode } from '@/lib/practice';
import { newId, type PracticeSession, type QuizAttempt } from '@/state/study-state';

export function buildSession(
  items: readonly PracticeItem[],
  mode: PracticeMode,
  filter: PracticeFilter,
  bookmarks: ReadonlySet<string>,
  at: string,
): PracticeSession | null {
  const selected = itemsForMode(filterPracticeItems(items, filter, bookmarks), mode);
  if (selected.length === 0) return null;
  return { id: newId(mode), mode, filter, itemIds: selected.map((i) => i.id), index: 0, answers: {}, startedAt: at };
}

/** Resolves session item IDs against the current bank, skipping anything no longer available. */
export function resolveItems<T extends PracticeItem>(items: readonly PracticeItem[], ids: readonly string[]): T[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  return ids.map((id) => byId.get(id)).filter((i): i is T => !!i);
}

export function buildAttempt(session: PracticeSession, questions: readonly MultipleChoiceQuestion[], at: string): QuizAttempt {
  const score = scoreQuiz(questions, session.answers);
  return {
    id: newId('attempt'),
    filter: session.filter,
    itemIds: questions.map((q) => q.id),
    answers: session.answers,
    correct: score.correct,
    total: score.total,
    missedIds: score.missedIds,
    finishedAt: at,
  };
}
