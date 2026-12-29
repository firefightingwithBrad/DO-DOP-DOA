import type { PracticeItem, Program, Reading, Source } from '@/content/schema';
import { curriculum } from '@/lib/curriculum';
import type { QuestionStats } from '@/lib/question-stats';

/** Per-chapter progress, worked out from reading completion and the saved answer for each question. */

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
  stats: QuestionStats,
  completed: ReadonlySet<string>,
): ChapterProgress {
  let questions = 0;
  let practiced = 0;
  let correct = 0;
  for (const item of items) {
    if (item.readingId !== reading.id || item.kind !== 'multipleChoice') continue;
    questions += 1;
    const stat = stats[item.id];
    if (!stat) continue;
    practiced += 1;
    if (stat.streak > 0) correct += 1;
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
  stats: QuestionStats,
  completed: ReadonlySet<string>,
  c = curriculum,
): BookProgress[] {
  return c.sources
    .map((source) => {
      const chapters = c.readings
        .filter((r) => r.sourceId === source.id)
        .sort((a, b) => a.unit - b.unit || (a.unitSuffix ?? '').localeCompare(b.unitSuffix ?? ''))
        .map((r) => getChapterProgress(r, items, stats, completed));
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

export interface ProgramBooks {
  program: Program;
  books: BookProgress[];
}

/**
 * Books grouped under the program that assigns them (Firefighter, Driver Operator), matching
 * Home. A book goes under the first program, in curriculum order, with a track that uses it.
 */
export function groupBooksByProgram(books: readonly BookProgress[], c = curriculum): ProgramBooks[] {
  const programFor = (sourceId: string) => {
    const readingIds = new Set(c.readings.filter((r) => r.sourceId === sourceId).map((r) => r.id));
    const programIds = new Set(c.tracks.filter((t) => t.readingIds.some((id) => readingIds.has(id))).map((t) => t.program));
    return c.programs.find((p) => programIds.has(p.id))?.id;
  };
  const groups = c.programs.map((program) => ({ program, books: [] as BookProgress[] }));
  const other: BookProgress[] = [];
  for (const book of books) {
    const group = groups.find((g) => g.program.id === programFor(book.source.id));
    (group ? group.books : other).push(book);
  }
  const result = groups.filter((g) => g.books.length > 0);
  if (other.length) result.push({ program: { id: 'other', name: 'Other' }, books: other });
  return result;
}

export interface OverallProgress {
  readCount: number;
  chapters: number;
  questions: number;
  practiced: number;
  coveragePercent: number;
  scorePercent: number | null;
}

export function getOverallProgress(books: readonly BookProgress[]): OverallProgress {
  const sum = (pick: (b: BookProgress) => number) => books.reduce((n, b) => n + pick(b), 0);
  const practiced = sum((b) => b.practiced);
  const questions = sum((b) => b.questions);
  return {
    readCount: sum((b) => b.readCount),
    chapters: sum((b) => b.chapters.length),
    questions,
    practiced,
    coveragePercent: percentDown(practiced, questions),
    scorePercent: score(sum((b) => b.correct), practiced),
  };
}
