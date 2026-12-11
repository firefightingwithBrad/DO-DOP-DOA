import cdlDrafts from '@/content/practice/drafts/co-cdl-2023.json';
import ff1Drafts from '@/content/practice/drafts/ifsta-eff1-8e.json';
import ff2Drafts from '@/content/practice/drafts/ifsta-eff2-8e.json';
import ifstaDrafts from '@/content/practice/drafts/ifsta-paad-4e.json';
import reviewedContent from '@/content/practice/reviewed.json';
import { validatePracticeItems, type MultipleChoiceQuestion, type PracticeItem } from '@/content/schema';
import { curriculum, getTrack, unitNumber } from '@/lib/curriculum';

export interface LoadOptions {
  /**
   * Show draft/in-review items. Only ever true in development builds, and only when
   * EXPO_PUBLIC_SHOW_UNREVIEWED=1 is set. Production always shows reviewed items only.
   */
  includeUnreviewed?: boolean;
}

/** Validates raw practice content and drops anything that is not approved for learners. */
export function loadPracticeItems(raw: unknown, options: LoadOptions = {}): PracticeItem[] {
  const items = validatePracticeItems(raw, curriculum);
  return items.filter((item) =>
    item.reviewStatus === 'reviewed' || (options.includeUnreviewed === true && item.reviewStatus !== 'retired'),
  );
}

export function shouldIncludeUnreviewed(): boolean {
  const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
  return isDev && process.env.EXPO_PUBLIC_SHOW_UNREVIEWED === '1';
}

/**
 * Every practice file the app ships. Draft files hold unreviewed items: they are validated
 * like everything else but filtered out unless review mode is on (dev builds only).
 * Approve items with `npm run review -- approve ...`, which moves them into reviewed.json.
 */
export const allPracticeContent: unknown[] = [
  ...(reviewedContent as unknown[]),
  ...(ifstaDrafts as unknown[]),
  ...(cdlDrafts as unknown[]),
  ...(ff1Drafts as unknown[]),
  ...(ff2Drafts as unknown[]),
];

/** The practice bank used by the app. */
export const practiceItems: PracticeItem[] = loadPracticeItems(allPracticeContent, {
  includeUnreviewed: shouldIncludeUnreviewed(),
});

export type PracticeMode = 'flashcards' | 'quiz';

export interface PracticeFilter {
  trackId?: string;
  readingId?: string;
  bookmarkedOnly?: boolean;
  /** Marks a weak-spot review session (questions chosen from quiz history, see weak-spots.ts). */
  weakSpots?: boolean;
}

export function filterPracticeItems(
  items: readonly PracticeItem[],
  filter: PracticeFilter,
  bookmarks: ReadonlySet<string> = new Set(),
): PracticeItem[] {
  const track = filter.trackId ? getTrack(filter.trackId) : undefined;
  if (filter.trackId && !track) return [];
  return items.filter((item) => {
    if (track && !track.readingIds.includes(item.readingId)) return false;
    if (filter.readingId && item.readingId !== filter.readingId) return false;
    if (filter.bookmarkedOnly && !bookmarks.has(item.id)) return false;
    return true;
  });
}

export function itemsForMode(items: readonly PracticeItem[], mode: PracticeMode): PracticeItem[] {
  return items.filter((i) => (mode === 'flashcards' ? i.kind === 'flashcard' : i.kind === 'multipleChoice'));
}

export interface QuizScore {
  total: number;
  correct: number;
  percent: number;
  missedIds: string[];
  unansweredIds: string[];
}

/** Scores a quiz. Unanswered questions count as missed. */
export function scoreQuiz(
  questions: readonly MultipleChoiceQuestion[],
  answers: Readonly<Record<string, string>>,
): QuizScore {
  let correct = 0;
  const missedIds: string[] = [];
  const unansweredIds: string[] = [];
  for (const q of questions) {
    const answer = answers[q.id];
    if (answer === undefined) unansweredIds.push(q.id);
    if (answer === q.answerId) correct += 1;
    else missedIds.push(q.id);
  }
  const total = questions.length;
  return { total, correct, percent: total ? Math.round((correct / total) * 100) : 0, missedIds, unansweredIds };
}

export function describeFilter(filter: PracticeFilter): string {
  const parts: string[] = [];
  if (filter.weakSpots) parts.push('Weak spots');
  if (filter.bookmarkedOnly) parts.push('Bookmarked');
  if (filter.trackId) parts.push(getTrack(filter.trackId)?.name ?? filter.trackId);
  if (filter.readingId) {
    const reading = curriculum.readings.find((r) => r.id === filter.readingId);
    const source = curriculum.sources.find((s) => s.id === reading?.sourceId);
    if (reading && source) parts.push(`${source.shortName} ${source.unitLabel} ${unitNumber(reading)}`);
  }
  return parts.length ? parts.join(' · ') : 'All tracks';
}
