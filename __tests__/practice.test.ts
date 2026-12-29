import fixtures from '@/content/practice/__fixtures__/practice-fixtures.json';
import reviewed from '@/content/practice/reviewed.json';
import type { MultipleChoiceQuestion } from '@/content/schema';
import { allPracticeContent, filterPracticeItems, itemsForMode, loadPracticeItems, practiceItems, scoreQuiz } from '@/lib/practice';
import { buildAttempt, buildSession, resolveItems } from '@/lib/session';
import { initialState, studyReducer } from '@/state/study-state';

const AT = '2026-12-07T12:00:00.000Z';
const bank = loadPracticeItems(fixtures);
const ids = (items: { id: string }[]) => items.map((i) => i.id).sort();

describe('review gating', () => {
  it('approved IFSTA items appear in quiz and flashcard modes for every chapter', () => {
    for (let ch = 1; ch <= 19; ch++) {
      const readingId = `ifsta-paad-4e-ch${String(ch).padStart(2, '0')}`;
      const chapter = filterPracticeItems(practiceItems, { readingId });
      expect(itemsForMode(chapter, 'quiz').length).toBeGreaterThanOrEqual(30);
    }
    expect(itemsForMode(practiceItems, 'flashcards').length).toBeGreaterThan(0);
  });

  it('hides unreviewed items by default (production behavior)', () => {
    expect(ids(bank)).toEqual(['fixture-card-sec05', 'fixture-card-shared-ch02', 'fixture-q-ch02', 'fixture-q-ch16', 'fixture-q-sec05']);
    expect(bank.every((i) => i.reviewStatus === 'reviewed')).toBe(true);
  });

  it('only shows draft and in-review items when explicitly allowed, never retired ones', () => {
    const preview = loadPracticeItems(fixtures, { includeUnreviewed: true });
    expect(ids(preview)).toContain('fixture-card-draft');
    expect(ids(preview)).toContain('fixture-q-in-review');
    expect(ids(preview)).not.toContain('fixture-card-retired');
  });

  it('the app bank shows reviewed content only, even though drafts ship in the bundle', () => {
    expect(allPracticeContent.length).toBeGreaterThanOrEqual((reviewed as unknown[]).length);
    expect(practiceItems).toEqual(loadPracticeItems(reviewed));
    expect(practiceItems.every((i) => i.reviewStatus === 'reviewed')).toBe(true);
  });
});

describe('filters', () => {
  it('filters by track using shared readings', () => {
    expect(ids(filterPracticeItems(bank, { trackId: 'driver-operator' }))).toEqual(['fixture-card-shared-ch02', 'fixture-q-ch02']);
    expect(ids(filterPracticeItems(bank, { trackId: 'driver-operator-pumper' }))).toEqual([
      'fixture-card-sec05',
      'fixture-card-shared-ch02',
      'fixture-q-ch02',
      'fixture-q-sec05',
    ]);
    expect(ids(filterPracticeItems(bank, { trackId: 'driver-operator-aerial' }))).toEqual(['fixture-card-sec05', 'fixture-q-ch16', 'fixture-q-sec05']);
  });

  it('filters by reading, by mode and by bookmarks', () => {
    expect(ids(filterPracticeItems(bank, { readingId: 'co-cdl-2023-sec05' }))).toEqual(['fixture-card-sec05', 'fixture-q-sec05']);
    expect(ids(filterPracticeItems(bank, { trackId: 'driver-operator', readingId: 'co-cdl-2023-sec05' }))).toEqual([]);
    expect(ids(itemsForMode(bank, 'flashcards'))).toEqual(['fixture-card-sec05', 'fixture-card-shared-ch02']);
    expect(ids(filterPracticeItems(bank, { bookmarkedOnly: true }, new Set(['fixture-q-ch16'])))).toEqual(['fixture-q-ch16']);
  });

  it('returns nothing for an unknown track (empty state)', () => {
    expect(filterPracticeItems(bank, { trackId: 'nope' })).toEqual([]);
  });
});

describe('quiz scoring and sessions', () => {
  const questions = itemsForMode(bank, 'quiz') as MultipleChoiceQuestion[];

  it('scores correct, wrong and unanswered questions', () => {
    const score = scoreQuiz(questions, { 'fixture-q-ch02': 'b', 'fixture-q-ch16': 'b' });
    expect(score).toEqual({
      total: 3,
      correct: 1,
      percent: 33,
      missedIds: ['fixture-q-ch16', 'fixture-q-sec05'],
      unansweredIds: ['fixture-q-sec05'],
    });
    expect(scoreQuiz([], {})).toMatchObject({ total: 0, percent: 0 });
  });

  it('runs a filtered quiz end to end and records history', () => {
    const session = buildSession(bank, 'quiz', { trackId: 'driver-operator-pumper' }, new Set(), AT)!;
    expect(session.itemIds).toEqual(['fixture-q-ch02', 'fixture-q-sec05']);
    let s = studyReducer(initialState, { type: 'startSession', session, at: AT });
    expect(s.lastActivity).toMatchObject({ kind: 'practice', mode: 'quiz' });

    s = studyReducer(s, { type: 'answerQuestion', itemId: 'fixture-q-ch02', choiceId: 'a', correct: false, at: AT });
    s = studyReducer(s, { type: 'answerQuestion', itemId: 'fixture-q-ch02', choiceId: 'b', correct: true, at: AT }); // first answer locks
    s = studyReducer(s, { type: 'setSessionIndex', index: 1 });
    s = studyReducer(s, { type: 'answerQuestion', itemId: 'fixture-q-sec05', choiceId: 'a', correct: true, at: AT });

    const attempt = buildAttempt(s.activeSession!, resolveItems(bank, s.activeSession!.itemIds), AT);
    expect(attempt).toMatchObject({ correct: 1, total: 2, missedIds: ['fixture-q-ch02'] });
    s = studyReducer(s, { type: 'finishQuiz', attempt });
    expect(s.activeSession).toBeNull();
    expect(s.lastActivity).toBeNull();
    expect(s.quizHistory[0].id).toBe(attempt.id);
  });

  it('builds a bookmarked queue and returns null when nothing matches', () => {
    const session = buildSession(bank, 'flashcards', { bookmarkedOnly: true }, new Set(['fixture-card-sec05', 'fixture-q-ch02']), AT)!;
    expect(session.itemIds).toEqual(['fixture-card-sec05']);
    expect(buildSession(bank, 'flashcards', { trackId: 'driver-operator-aerial', readingId: 'ifsta-paad-4e-ch16' }, new Set(), AT)).toBeNull();
    expect(buildSession([], 'quiz', {}, new Set(), AT)).toBeNull();
  });

  it('toggles bookmarks on and off', () => {
    let s = studyReducer(initialState, { type: 'toggleBookmark', itemId: 'x', at: AT });
    expect(s.bookmarks.x).toBeDefined();
    s = studyReducer(s, { type: 'toggleBookmark', itemId: 'x', at: AT });
    expect(s.bookmarks.x).toBeUndefined();
  });
});
