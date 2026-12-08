import { useEffect, useState } from 'react';

import { getDeviceVoices } from '@/lib/go-mode-audio';
import { pickVoice, rankVoices, type VoiceChoice } from '@/lib/voices';

/** English voices installed on the device, most natural first, and the voice Go Mode will use. */
export function useDeviceVoices(savedId: string | null) {
  const [choices, setChoices] = useState<VoiceChoice[] | null>(null);

  useEffect(() => {
    let done = false;
    // Some browsers never report their voice list; fall back to the default voice after a moment.
    const timeout = setTimeout(() => {
      if (!done) setChoices([]);
    }, 3000);
    getDeviceVoices().then((voices) => {
      done = true;
      clearTimeout(timeout);
      setChoices(rankVoices(voices));
    });
    return () => {
      done = true;
      clearTimeout(timeout);
    };
  }, []);

  return { choices: choices ?? [], loaded: choices !== null, voice: pickVoice(choices ?? [], savedId) };
}
