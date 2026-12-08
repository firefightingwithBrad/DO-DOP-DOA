import * as Speech from 'expo-speech';

import type { GoAudioSession, SpeakOptions } from '@/lib/go-mode-audio.types';
import type { DeviceVoice } from '@/lib/voices';

export type { GoAudioSession, SpeakOptions } from '@/lib/go-mode-audio.types';

/**
 * Web build: speech uses the browser's speechSynthesis. Browsers do not keep it running with the
 * screen locked, so the web version works with the page open (the native apps keep going locked).
 */
export function createGoAudioSession(): GoAudioSession {
  return {
    async start() {},
    setNowPlaying() {},
    setPaused() {},
    async stop() {
      await Speech.stop().catch(() => undefined);
    },
  };
}

export function speak(text: string, options: SpeakOptions): void {
  Speech.speak(text, {
    rate: options.rate,
    voice: options.voice,
    language: 'en-US',
    onDone: options.onDone,
    onStopped: options.onStopped,
    onError: () => options.onDone(),
  });
}

export function stopSpeaking(): Promise<void> {
  return Speech.stop();
}

/**
 * Safari only lets a page speak after speech starts inside a tap. Call this from the Start
 * button's press handler so the first real question (spoken after navigation) is allowed.
 */
export function primeSpeech(): void {
  try {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (synth && typeof SpeechSynthesisUtterance !== 'undefined') synth.speak(new SpeechSynthesisUtterance(' '));
  } catch {
    // Speech is unavailable; the player screen shows a note and its own Start button.
  }
}

/** Voices installed on this device (or browser). */
export async function getDeviceVoices(): Promise<DeviceVoice[]> {
  try {
    return await Speech.getAvailableVoicesAsync();
  } catch {
    return [];
  }
}
