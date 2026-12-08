import { useEffect, useState, useSyncExternalStore } from 'react';

import { GoModeEngine, type GoEngineInput } from '@/lib/go-mode-engine';
import { createGoAudioSession, speak, stopSpeaking } from '@/lib/go-mode-audio';

export type { GoPhase, GoPlayerState } from '@/lib/go-mode-engine';

/** React binding for the Go Mode engine. Leaving the screen ends Go Mode and releases audio. */
export function useGoModePlayer(input: GoEngineInput & { appName: string }) {
  const { appName, ...engineInput } = input;
  const [engine] = useState(() => new GoModeEngine({ speak, stopSpeaking, createSession: () => createGoAudioSession(appName) }));

  useEffect(() => {
    engine.setInput(engineInput);
  });

  useEffect(() => () => engine.stop(), [engine]);

  const state = useSyncExternalStore(engine.subscribe, engine.getState, engine.getState);
  return { state, engine };
}
