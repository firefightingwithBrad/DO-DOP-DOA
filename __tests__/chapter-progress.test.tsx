import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { loadPracticeItems } from '@/lib/practice';
import { getBookProgress, getOverallProgress, groupBooksByProgram } from '@/lib/chapter-progress';
import { statsFromSavedQuizzes } from '@/lib/question-stats';
import { initialState, serializeState, STORAGE_KEY, type QuizAttempt } from '@/state/study-state';
import fixtures from '@/content/practice/__fixtures__/practice-fixtures.json';

jest.mock('@/content/practice/reviewed.json', () => jest.requireActual('@/content/practice/__fixtures__/practice-fixtures.json'));

const items = loadPracticeItems(fixtures);

const attempt = (id: string, finishedAt: string, answers: Record<string, string>, missedIds: string[], itemIds = Object.keys(answers)): QuizAttempt => ({
  id,
  filter: {},
  itemIds,
  answers,
  correct: itemIds.length - missedIds.length,
  total: itemIds.length,
  missedIds,
  finishedAt,
});

// Newest first, like quizHistory.
const history: QuizAttempt[] = [
  attempt('new', '2026-12-10T10:00:00Z', { 'fixture-q-ch02': 'b' }, []),
  attempt('old', '2026-12-09T10:00:00Z', { 'fixture-q-ch02': 'a', 'fixture-q-sec05': 'b' }, ['fixture-q-ch02', 'fixture-q-sec05', 'fixture-q-ch16'], [
    'fixture-q-ch02',
    'fixture-q-sec05',
    'fixture-q-ch16',
  ]),
];

const stats = statsFromSavedQuizzes(history, null, items);

describe('statsFromSavedQuizzes', () => {
  it('keeps the newest answer and ignores unanswered questions', () => {
    expect(stats['fixture-q-ch02']).toEqual({ attempts: 2, misses: 1, streak: 1, lastMissedAt: '2026-12-09T10:00:00Z' });
    expect(stats['fixture-q-sec05']).toMatchObject({ misses: 1, streak: 0 });
    expect(stats['fixture-q-ch16']).toBeUndefined();
  });
});

describe('getBookProgress', () => {
  it('rolls chapters up into books with coverage and score', () => {
    const books = getBookProgress(items, stats, new Set(['ifsta-paad-4e-ch02']));
    const paad = books.find((b) => b.source.id === 'ifsta-paad-4e')!;
    const ch02 = paad.chapters.find((c) => c.reading.id === 'ifsta-paad-4e-ch02')!;
    expect(ch02).toMatchObject({ read: true, questions: 1, practiced: 1, correct: 1, coveragePercent: 100, scorePercent: 100 });
    const ch16 = paad.chapters.find((c) => c.reading.id === 'ifsta-paad-4e-ch16')!;
    expect(ch16).toMatchObject({ read: false, questions: 1, practiced: 0, scorePercent: null, coveragePercent: 0 });
    expect(paad).toMatchObject({ readCount: 1, questions: 2, practiced: 1, coveragePercent: 50, scorePercent: 100 });

    const cdl = books.find((b) => b.source.id === 'co-cdl-2023')!;
    expect(cdl).toMatchObject({ questions: 1, practiced: 1, correct: 0, scorePercent: 0 });
    // Unreviewed items never count.
    const ch01 = paad.chapters.find((c) => c.reading.id === 'ifsta-paad-4e-ch01')!;
    expect(ch01.questions).toBe(0);
  });

  it('lists every book in curriculum order, Firefighter first', () => {
    const books = getBookProgress(items, {}, new Set());
    expect(books.map((b) => b.source.id).slice(0, 2)).toEqual(['ifsta-eff1-8e', 'ifsta-eff2-8e']);
    expect(books.every((b) => b.scorePercent === null)).toBe(true);
  });
});

describe('grouping and overall', () => {
  it('puts books under the same programs as Home, and totals everything', () => {
    const books = getBookProgress(items, stats, new Set(['ifsta-paad-4e-ch02']));
    const groups = groupBooksByProgram(books);
    expect(groups.map((g) => [g.program.id, g.books.map((b) => b.source.id)])).toEqual([
      ['firefighter', ['ifsta-eff1-8e', 'ifsta-eff2-8e']],
      ['driver-operator', ['ifsta-paad-4e', 'co-cdl-2023']],
    ]);
    expect(getOverallProgress(books)).toMatchObject({ readCount: 1, questions: 3, practiced: 2, coveragePercent: 66, scorePercent: 50 });
  });
});

test('progress tab shows each book and opens to its chapters', async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem(
    STORAGE_KEY,
    serializeState({ ...initialState, questionStats: stats, completedReadings: { 'ifsta-paad-4e-ch02': { completedAt: '2026-12-09T10:00:00Z' } } }),
  );
  await renderRouter('src/app', { initialUrl: '/progress' });
  await screen.findByText('By chapter');

  expect(screen.getByTestId('book-summary-ifsta-paad-4e')).toHaveTextContent('1 of 19 chapters read · 1 of 2 questions');
  expect(screen.getByTestId('book-score-ifsta-paad-4e')).toHaveTextContent('100%');
  expect(screen.getByTestId('book-score-co-cdl-2023')).toHaveTextContent('0%');
  expect(screen.getByTestId('overall-score')).toHaveTextContent('50%');
  expect(screen.getByTestId('overall-practiced')).toHaveTextContent('2 of 3 questions practiced');
  expect(screen.queryByTestId('chapter-progress-ifsta-paad-4e-ch02')).toBeNull();

  await act(async () => fireEvent.press(screen.getByLabelText(/^IFSTA\. /)));
  expect(screen.getByLabelText(/Chapter 2.*Read\. 1 of 1 questions practiced, scoring 100%/)).toBeTruthy();
  expect(screen.getByLabelText(/Chapter 16.*Not read\. 0 of 1 questions practiced, no score yet/)).toBeTruthy();
});
