/** Answers, flashcards and Go Mode are saved as they happen, not when a session is finished. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { deserializeState, initialState, serializeState, STORAGE_KEY, studyReducer, type PracticeSession } from '@/state/study-state';

jest.mock('@/content/practice/reviewed.json', () => jest.requireActual('@/content/practice/__fixtures__/practice-fixtures.json'));

const AT = '2026-12-29T12:00:00.000Z';
const CH2 = '/practice?trackId=driver-operator-pumper';

const session: PracticeSession = {
  id: 'quiz-1',
  mode: 'quiz',
  filter: { trackId: 'driver-operator' },
  itemIds: ['fixture-q-ch02', 'fixture-q-sec05'],
  index: 0,
  answers: {},
  startedAt: AT,
};

beforeEach(async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem('first-in.unlocks.v1', JSON.stringify(['everything_unlock']));
});

const stored = async () => (await AsyncStorage.getItem(STORAGE_KEY)) ?? '';

/** Answers one question wrong, then closes the app without reaching "See results". */
async function leaveQuizEarly() {
  const app = await renderRouter('src/app', { initialUrl: CH2 });
  await screen.findByText('Start quiz');
  await act(async () => fireEvent.press(screen.getByText('Start quiz')));
  await screen.findByText('Question 1 of 2');
  await act(async () => fireEvent.press(screen.getByTestId('choice-a')));
  expect(await stored()).toContain('"fixture-q-ch02":"a"');
  await app.unmount();
}

test('leaving a quiz early keeps its answers in Progress after a restart', async () => {
  await leaveQuizEarly();
  await renderRouter('src/app', { initialUrl: '/progress' });
  expect(await screen.findByText('1 of 3 questions practiced')).toBeTruthy();
  expect(screen.getByTestId('overall-score')).toHaveTextContent('0%');
});

test('leaving a quiz early puts its misses in Weak Spots after a restart', async () => {
  await leaveQuizEarly();
  await renderRouter('src/app', { initialUrl: '/practice' });
  expect(await screen.findByTestId('weak-spot-count')).toHaveTextContent(/^1 question/);
});

test('flipping a flashcard counts it once, without changing the score', async () => {
  const app = await renderRouter('src/app', { initialUrl: CH2 });
  await screen.findByText('Start flashcards');
  await act(async () => fireEvent.press(screen.getByText('Start flashcards')));
  await screen.findByTestId('flashcard');
  expect(deserializeState(await stored()).cardsReviewed).toEqual({}); // only seen the front so far
  for (let i = 0; i < 3; i += 1) await act(async () => fireEvent.press(screen.getByTestId('flashcard')));
  expect(Object.keys(deserializeState(await stored()).cardsReviewed)).toHaveLength(1);
  await app.unmount();

  await renderRouter('src/app', { initialUrl: '/progress' });
  expect(await screen.findByTestId('overall-extras')).toHaveTextContent('1 flashcard reviewed');
  expect(screen.getByTestId('overall-practiced')).toHaveTextContent('0 of 3 questions practiced');
});

describe('question records', () => {
  const answer = (itemId: string, correct: boolean) => ({ type: 'answerQuestion' as const, itemId, choiceId: correct ? 'b' : 'a', correct, at: AT });

  it('counts each answer once: not again on a double tap, and not again when the quiz is finished', () => {
    let s = studyReducer(initialState, { type: 'startSession', session, at: AT });
    s = studyReducer(s, answer('fixture-q-ch02', false));
    s = studyReducer(s, answer('fixture-q-ch02', true));
    s = studyReducer(s, {
      type: 'finishQuiz',
      attempt: { id: 'a', filter: {}, itemIds: ['fixture-q-ch02'], answers: { 'fixture-q-ch02': 'a' }, correct: 0, total: 1, missedIds: ['fixture-q-ch02'], finishedAt: AT },
    });
    expect(s.questionStats['fixture-q-ch02']).toEqual({ attempts: 1, misses: 1, streak: 0, lastMissedAt: AT });
    expect(deserializeState(serializeState(s))).toEqual(s);
  });

  it('keeps records after the finished-quiz list passes its limit', () => {
    let s = studyReducer(initialState, { type: 'startSession', session, at: AT });
    s = studyReducer(s, answer('fixture-q-ch02', false));
    for (let i = 0; i < 150; i += 1) {
      s = studyReducer(s, { type: 'finishQuiz', attempt: { id: `a${i}`, filter: {}, itemIds: [], answers: {}, correct: 0, total: 0, missedIds: [], finishedAt: AT } });
    }
    expect(s.quizHistory).toHaveLength(100);
    expect(s.questionStats['fixture-q-ch02'].misses).toBe(1);
  });

  it('recovers an unfinished quiz saved by an older version, once', () => {
    const { questionStats: _s, cardsReviewed: _c, goModeHeard: _g, ...old } = {
      ...initialState,
      activeSession: { ...session, answers: { 'fixture-q-ch02': 'a', 'fixture-q-sec05': 'a', gone: 'a' } },
    };
    const updated = deserializeState(JSON.stringify(old));
    expect(updated.questionStats).toEqual({
      'fixture-q-ch02': { attempts: 1, misses: 1, streak: 0, lastMissedAt: AT },
      'fixture-q-sec05': { attempts: 1, misses: 0, streak: 1, lastMissedAt: null },
    });
    expect(deserializeState(serializeState(updated)).questionStats).toEqual(updated.questionStats);
  });

  it('drops damaged records instead of failing', () => {
    const raw = JSON.stringify({ ...initialState, questionStats: { bad: 'x', worse: { attempts: -1 }, ok: { attempts: 1, misses: 0, streak: 1, lastMissedAt: null } } });
    expect(Object.keys(deserializeState(raw).questionStats)).toEqual(['ok']);
  });

  it('keeps Go Mode apart from scores and marks the study day', () => {
    const s = studyReducer(initialState, { type: 'goModeHeard', itemId: 'fixture-q-ch02', at: AT });
    expect(s.goModeHeard).toEqual({ 'fixture-q-ch02': true });
    expect(s.questionStats).toEqual({});
    expect(Object.keys(s.studyDays)).toHaveLength(1);
  });
});
