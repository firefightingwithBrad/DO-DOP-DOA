import type { PracticeItem, Reading, Source } from '@/content/schema';
import { curriculum } from '@/lib/curriculum';
import type { QuizAttempt } from '@/state/study-state';

/**
 * Per-chapter progress, worked out from data the app already stores (reading completion and
 * finished quizzes), so it needs no extra storage.
 */

/** Latest result for each question answered in a finished quiz: true = right, false = wrong. */
export function latestQuestionResults(history: readonly QuizAttempt[]): Map<string, boolean> {
  const results = new Map<string, boolean>();
  // quizHistory is newest first, so the first time a question is seen is its latest answer.
  for (const attempt of history) {
    const missed = new Set(attempt.missedIds);
    for (const id of attempt.itemIds) {
      if (results.has(id) || attempt.answers?.[id] === undefined) continue;
      results.set(id, !missed.has(id));
    }
  }
  return results;
}

export interface ChapterProgress {
  reading: Reading;
  read: boolean;
  /** Reviewed quiz questions for this chapter. */
  questions: number;
  /** Questions answered at least once. */
  practiced: number;
  /** Of the practiced questions, how many were right the last time. */
  correct: number;
  /** 0-100, rounded down so it only shows 100% when every question has been practiced. */
  coveragePercent: number;
  /** 0-100 latest-answer score, or null when nothing has been practiced yet. */
  scorePercent: number | null;
}

export interface BookProgress {
  source: Source;
  chapters: ChapterProgress[];
  readCount: number;
  questions: number;
  practiced: number;
  correct: number;
  coveragePercent: number;
  scorePercent: number | null;
}

const percentDown = (part: number, whole: number) => (whole === 0 ? 0 : Math.floor((part / whole) * 100));
const score = (correct: number, practiced: number) => (practiced === 0 ? null : Math.round((correct / practiced) * 100));

export function getChapterProgress(
  reading: Reading,
  items: readonly PracticeItem[],
  results: ReadonlyMap<string, boolean>,
  completed: ReadonlySet<string>,
): ChapterProgress {
  let questions = 0;
  let practiced = 0;
  let correct = 0;
  for (const item of items) {
    if (item.readingId !== reading.id || item.kind !== 'multipleChoice') continue;
    questions += 1;
    const result = results.get(item.id);
    if (result === undefined) continue;
    practiced += 1;
    if (result) correct += 1;
  }
  return {
    reading,
    read: completed.has(reading.id),
    questions,
    practiced,
    correct,
    coveragePercent: percentDown(practiced, questions),
    scorePercent: score(correct, practiced),
  };
}

/** Every book in curriculum order, each with its chapters in order. */
export function getBookProgress(
  items: readonly PracticeItem[],
  history: readonly QuizAttempt[],
  completed: ReadonlySet<string>,
  c = curriculum,
): BookProgress[] {
  const results = latestQuestionResults(history);
  return c.sources
    .map((source) => {
      const chapters = c.readings
        .filter((r) => r.sourceId === source.id)
        .sort((a, b) => a.unit - b.unit || (a.unitSuffix ?? '').localeCompare(b.unitSuffix ?? ''))
        .map((r) => getChapterProgress(r, items, results, completed));
      const sum = (pick: (ch: ChapterProgress) => number) => chapters.reduce((n, ch) => n + pick(ch), 0);
      const questions = sum((ch) => ch.questions);
      const practiced = sum((ch) => ch.practiced);
      const correct = sum((ch) => ch.correct);
      return {
        source,
        chapters,
        readCount: chapters.filter((ch) => ch.read).length,
        questions,
        practiced,
        correct,
        coveragePercent: percentDown(practiced, questions),
        scorePercent: score(correct, practiced),
      };
    })
    .filter((b) => b.chapters.length > 0);
}
