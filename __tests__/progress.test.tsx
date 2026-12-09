import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { getTrack, getTrackProgress, getTracks, getNextUnread } from '@/lib/curriculum';
import { StudyProvider, useStudy } from '@/state/StudyProvider';
import { createMemoryStorage, type KeyValueStorage } from '@/state/storage';
import { deserializeState, initialState, STORAGE_KEY, studyReducer } from '@/state/study-state';

const AT = '2026-12-07T12:00:00.000Z';
const totals = (completed: Set<string>) =>
  Object.fromEntries(getTracks().map((t) => [t.id, getTrackProgress(t, completed).completed]));

async function mount(storage: KeyValueStorage) {
  const wrapper = ({ children }: { children: ReactNode }) => <StudyProvider storage={storage}>{children}</StudyProvider>;
  return renderHook(() => useStudy(), { wrapper });
}

describe('shared reading completion', () => {
  it('counts IFSTA chapter 2 for Driver Operator and Pumper only', () => {
    const s = studyReducer(initialState, { type: 'setReadingComplete', readingId: 'ifsta-paad-4e-ch02', complete: true, at: AT });
    expect(totals(new Set(Object.keys(s.completedReadings)))).toEqual({
      'driver-operator': 1,
      'driver-operator-pumper': 1,
      'driver-operator-aerial': 0,
      'firefighter-1': 0,
      'firefighter-2': 0,
    });
  });

  it('counts CDL section 5 for Pumper and Aerial, and section 2 for all three', () => {
    let s = studyReducer(initialState, { type: 'setReadingComplete', readingId: 'co-cdl-2023-sec05', complete: true, at: AT });
    s = studyReducer(s, { type: 'setReadingComplete', readingId: 'co-cdl-2023-sec02', complete: true, at: AT });
    expect(totals(new Set(Object.keys(s.completedReadings)))).toEqual({
      'driver-operator': 1,
      'driver-operator-pumper': 2,
      'driver-operator-aerial': 2,
      'firefighter-1': 0,
      'firefighter-2': 0,
    });
  });

  it('keeps each track percentage based on its own assigned readings', () => {
    const done = new Set(['co-cdl-2023-sec02']);
    expect(getTrackProgress(getTrack('driver-operator')!, done)).toEqual({ completed: 1, total: 5, percent: 20 });
    expect(getTrackProgress(getTrack('driver-operator-pumper')!, done)).toEqual({ completed: 1, total: 16, percent: 6 });
    expect(getTrackProgress(getTrack('driver-operator-aerial')!, done)).toEqual({ completed: 1, total: 8, percent: 12 });
  });

  it('unmarking a reading updates every applicable total', () => {
    let s = studyReducer(initialState, { type: 'setReadingComplete', readingId: 'co-cdl-2023-sec11m', complete: true, at: AT });
    expect(totals(new Set(Object.keys(s.completedReadings)))).toEqual({
      'driver-operator': 1,
      'driver-operator-pumper': 1,
      'driver-operator-aerial': 1,
      'firefighter-1': 0,
      'firefighter-2': 0,
    });
    s = studyReducer(s, { type: 'setReadingComplete', readingId: 'co-cdl-2023-sec11m', complete: false, at: AT });
    expect(totals(new Set(Object.keys(s.completedReadings)))).toEqual({
      'driver-operator': 0,
      'driver-operator-pumper': 0,
      'driver-operator-aerial': 0,
      'firefighter-1': 0,
      'firefighter-2': 0,
    });
  });

  it('finds the next unread assignment, IFSTA first', () => {
    const track = getTrack('driver-operator')!;
    expect(getNextUnread(track, new Set())?.id).toBe('ifsta-paad-4e-ch01');
    expect(getNextUnread(track, new Set(['ifsta-paad-4e-ch01', 'ifsta-paad-4e-ch02', 'ifsta-paad-4e-ch03']))?.id).toBe('co-cdl-2023-sec02');
    expect(getNextUnread(track, new Set(track.readingIds))).toBeUndefined();
  });
});

describe('persistence across app restarts', () => {
  it('restores completion, notes, bookmarks and quiz history from device storage', async () => {
    const storage = createMemoryStorage();
    const first = await mount(storage);
    await waitFor(() => expect(first.result.current.hydrated).toBe(true));

    await act(async () => {
      first.result.current.dispatch({ type: 'setReadingComplete', readingId: 'ifsta-paad-4e-ch02', complete: true, at: AT });
      first.result.current.dispatch({ type: 'saveNote', readingId: 'ifsta-paad-4e-ch02', text: 'Review pump panel', at: AT });
      first.result.current.dispatch({ type: 'toggleBookmark', itemId: 'fixture-q-ch02', at: AT });
      first.result.current.dispatch({
        type: 'finishQuiz',
        attempt: { id: 'a1', filter: {}, itemIds: ['x'], answers: {}, correct: 0, total: 1, missedIds: ['x'], finishedAt: AT },
      });
    });
    await waitFor(() => expect(storage.data[STORAGE_KEY]).toContain('Review pump panel'));
    await first.unmount();

    // "Restart": a brand-new provider reading the same storage.
    const second = await mount(storage);
    await waitFor(() => expect(second.result.current.hydrated).toBe(true));
    const { state, completed } = second.result.current;
    expect(completed.has('ifsta-paad-4e-ch02')).toBe(true);
    expect(totals(completed)).toEqual({ 'driver-operator': 1, 'driver-operator-pumper': 1, 'driver-operator-aerial': 0, 'firefighter-1': 0, 'firefighter-2': 0 });
    expect(state.notes['ifsta-paad-4e-ch02'].text).toBe('Review pump panel');
    expect(state.bookmarks['fixture-q-ch02']).toBeDefined();
    expect(state.quizHistory.map((a) => a.id)).toEqual(['a1']);

    await act(async () => second.result.current.dispatch({ type: 'setReadingComplete', readingId: 'ifsta-paad-4e-ch02', complete: false, at: AT }));
    await waitFor(() => expect(deserializeState(storage.data[STORAGE_KEY]).completedReadings).toEqual({}));
    await second.unmount();

    const third = await mount(storage);
    await waitFor(() => expect(third.result.current.hydrated).toBe(true));
    expect(totals(third.result.current.completed)).toEqual({ 'driver-operator': 0, 'driver-operator-pumper': 0, 'driver-operator-aerial': 0, 'firefighter-1': 0, 'firefighter-2': 0 });
    await third.unmount();
  });

  it('falls back to a fresh state when stored data is corrupt or from another version', () => {
    expect(deserializeState('{not json')).toEqual(initialState);
    expect(deserializeState(JSON.stringify({ version: 99, completedReadings: { x: {} } }))).toEqual(initialState);
    expect(deserializeState(null)).toEqual(initialState);
  });
});
