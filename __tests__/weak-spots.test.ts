import fixtures from '@/content/practice/__fixtures__/practice-fixtures.json';
import { describeFilter, loadPracticeItems } from '@/lib/practice';
import { findWeakSpots, questionRecords } from '@/lib/weak-spots';
import type { QuizAttempt } from '@/state/study-state';

const bank = loadPracticeItems(fixtures);

function attempt(day: number, itemIds: string[], missedIds: string[]): QuizAttempt {
  return {
    id: `a${day}`,
    filter: {},
    itemIds,
    answers: {},
    correct: itemIds.length - missedIds.length,
    total: itemIds.length,
    missedIds,
    finishedAt: `2026-12-${String(day).padStart(2, '0')}T12:00:00.000Z`,
  };
}

const all = ['fixture-q-ch02', 'fixture-q-ch16', 'fixture-q-sec05'];

describe('weak spots', () => {
  it('is empty with no quiz history', () => {
    expect(findWeakSpots(bank, [])).toEqual([]);
  });

  it('ranks the most-missed reviewed questions first', () => {
    // Stored newest first, like the app's quiz history.
    const history = [attempt(3, all, ['fixture-q-ch16', 'fixture-q-sec05']), attempt(2, all, ['fixture-q-ch16']), attempt(1, all, ['fixture-q-ch16'])];
    expect(findWeakSpots(bank, history).map((w) => w.item.id)).toEqual(['fixture-q-ch16', 'fixture-q-sec05']);
    expect(questionRecords(history).get('fixture-q-ch16')).toMatchObject({ attempts: 3, misses: 3, streak: 0 });
  });

  it('drops a question after two correct answers in a row', () => {
    const history = [attempt(3, all, []), attempt(2, all, []), attempt(1, all, ['fixture-q-ch02'])];
    expect(findWeakSpots(bank, history)).toEqual([]);
    expect(findWeakSpots(bank, history.slice(1)).map((w) => w.item.id)).toEqual(['fixture-q-ch02']);
  });

  it('respects the track filter and never includes unreviewed or unknown questions', () => {
    const history = [attempt(1, [...all, 'fixture-q-in-review', 'gone'], [...all, 'fixture-q-in-review', 'gone'])];
    expect(findWeakSpots(bank, history).map((w) => w.item.id).sort()).toEqual(all);
    expect(findWeakSpots(bank, history, { trackId: 'driver-operator' }).map((w) => w.item.id)).toEqual(['fixture-q-ch02']);
  });

  it('labels weak-spot sessions', () => {
    expect(describeFilter({ weakSpots: true })).toBe('Weak spots');
  });
});
