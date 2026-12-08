import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getDeviceVoices } from '@/lib/go-mode-audio';
import { pickVoice, rankVoices, type VoiceChoice } from '@/lib/voices';

/**
 * English voices installed on the device, most natural first, and the voice Go Mode will use.
 * The list is read again when the app comes back to the foreground, so a voice downloaded in
 * Settings shows up without restarting the app.
 */
export function useDeviceVoices(savedId: string | null) {
  const [choices, setChoices] = useState<VoiceChoice[] | null>(null);

  useEffect(() => {
    let active = true;
    let loaded = false;
    // Some browsers never report their voice list; fall back to the default voice after a moment.
    const timeout = setTimeout(() => {
      if (active && !loaded) setChoices([]);
    }, 3000);
    const load = () =>
      getDeviceVoices().then((voices) => {
        if (!active) return;
        loaded = true;
        clearTimeout(timeout);
        setChoices(rankVoices(voices));
      });
    load();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') load();
    });
    return () => {
      active = false;
      clearTimeout(timeout);
      sub.remove();
    };
  }, []);

  return { choices: choices ?? [], loaded: choices !== null, voice: pickVoice(choices ?? [], savedId) };
}
