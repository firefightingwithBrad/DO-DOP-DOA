import type { GoAudioSession, SpeakOptions } from '@/lib/go-mode-audio.types';
import type { DeviceVoice } from '@/lib/voices';

export type { GoAudioSession, SpeakOptions } from '@/lib/go-mode-audio.types';

/**
 * Web build: speech uses the browser's speechSynthesis directly.
 *
 * expo-speech's web speak() waits for the voice list before speaking, which moves speech out of
 * the tap that started it. Safari on iPhone (and the home-screen web app) drops speech that does
 * not start inside a tap, so voice samples stayed silent. Here every utterance is queued
 * synchronously, cancel() is only called when something is actually playing, and a canceled
 * utterance reports "stopped" instead of "done".
 *
 * Browsers do not keep speaking with the screen locked; the native apps do.
 */

const synth = (): SpeechSynthesis | undefined =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined;

// Chrome and Safari can garbage-collect a playing utterance and never fire its end event, so hold it.
let current: SpeechSynthesisUtterance | null = null;
let voicesCache: SpeechSynthesisVoice[] = [];

function voices(s: SpeechSynthesis): SpeechSynthesisVoice[] {
  const list = s.getVoices();
  if (list.length) voicesCache = list;
  return voicesCache;
}

export function createGoAudioSession(): GoAudioSession {
  return {
    async start() {},
    setNowPlaying() {},
    setPaused() {},
    async stop() {
      await stopSpeaking();
    },
  };
}

export function speak(text: string, options: SpeakOptions): void {
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') {
    // No speech in this browser: keep Go Mode moving instead of hanging.
    setTimeout(options.onDone, 0);
    return;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = options.rate;
  const voice = options.voice ? voices(s).find((v) => v.voiceURI === options.voice) : undefined;
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  }
  let started = false;
  let finished = false;
  let watchdog: ReturnType<typeof setTimeout> | null = null;
  const finish = (stopped: boolean) => {
    if (finished) return;
    finished = true;
    if (watchdog) clearTimeout(watchdog);
    if (current === u) current = null;
    if (stopped) options.onStopped?.();
    else options.onDone();
  };
  // A listed voice that can't actually speak (not downloaded, or removed by an iOS update) fails or
  // stays silent. Try once more with the browser's default voice rather than going quiet.
  const fallBack = () => {
    if (finished) return;
    finished = true;
    if (watchdog) clearTimeout(watchdog);
    if (current === u) current = null;
    if (s.speaking || s.pending) s.cancel();
    speak(text, { ...options, voice: undefined });
  };
  u.onstart = () => {
    started = true;
  };
  u.onend = () => finish(false);
  u.onerror = (e) => {
    if (e.error === 'canceled' || e.error === 'interrupted') finish(true);
    else if (voice) fallBack();
    else finish(false);
  };
  current = u;
  // Safari can be left paused (for example after a phone call); resume before queuing.
  if (s.paused) s.resume();
  s.speak(u);
  if (voice) {
    watchdog = setTimeout(() => {
      if (!started && !finished && current === u) fallBack();
    }, 3000);
  }
}

export function stopSpeaking(): Promise<void> {
  const s = synth();
  if (s && (s.speaking || s.pending)) s.cancel();
  current = null;
  return Promise.resolve();
}

/**
 * Safari only lets a page speak after speech starts inside a tap. Call this from the Start
 * button's press handler so the first real question (spoken after navigation) is allowed.
 * Skipped when something is already queued, which unlocks speech just as well.
 */
export function primeSpeech(): void {
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined' || s.speaking || s.pending) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    s.speak(u);
  } catch {
    // Speech is unavailable; Go Mode still advances without it.
  }
}

/** Voices this browser offers. Some browsers fill the list a moment after the page loads. */
export function getDeviceVoices(): Promise<DeviceVoice[]> {
  const s = synth();
  if (!s) return Promise.resolve([]);
  const toDevice = (list: SpeechSynthesisVoice[]): DeviceVoice[] =>
    list.map((v) => ({ identifier: v.voiceURI, name: v.name, quality: 'Default', language: v.lang }));
  const now = voices(s);
  if (now.length) return Promise.resolve(toDevice(now));
  return new Promise((resolve) => {
    const done = () => {
      s.removeEventListener?.('voiceschanged', done);
      resolve(toDevice(voices(s)));
    };
    s.addEventListener?.('voiceschanged', done);
    setTimeout(done, 2500);
  });
}
