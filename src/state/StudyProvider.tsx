import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';

import { deviceStorage, type KeyValueStorage } from '@/state/storage';
import {
  completedSet,
  deserializeState,
  initialState,
  serializeState,
  STORAGE_KEY,
  studyReducer,
  type StudyAction,
  type StudyState,
} from '@/state/study-state';

interface StudyContextValue {
  state: StudyState;
  hydrated: boolean;
  completed: Set<string>;
  dispatch: (action: StudyAction) => void;
}

const StudyContext = createContext<StudyContextValue | null>(null);

export function StudyProvider({ children, storage = deviceStorage }: { children: ReactNode; storage?: KeyValueStorage }) {
  const [state, dispatch] = useReducer(studyReducer, initialState);
  const [hydrated, setHydrated] = useState(false);
  const storageRef = useRef(storage);

  useEffect(() => {
    let cancelled = false;
    storageRef.current
      .getItem(STORAGE_KEY)
      .then((json) => {
        if (!cancelled) dispatch({ type: 'hydrate', state: deserializeState(json) });
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    storageRef.current.setItem(STORAGE_KEY, serializeState(state)).catch(() => undefined);
  }, [state, hydrated]);

  const value = useMemo(
    () => ({ state, hydrated, completed: completedSet(state), dispatch }),
    [state, hydrated],
  );
  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used inside <StudyProvider>');
  return ctx;
}

export const nowIso = () => new Date().toISOString();
