import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import type { GoAudioSession, SpeakOptions } from '@/lib/go-mode-audio.types';
import type { DeviceVoice } from '@/lib/voices';

export type { GoAudioSession, SpeakOptions } from '@/lib/go-mode-audio.types';

/**
 * Native (iOS and Android) audio for Go Mode.
 *
 * Text-to-speech alone stops when the phone locks: the OS suspends an app that is not playing
 * audio, and Go Mode is quiet during the think time. So while Go Mode runs, a silent looping
 * track keeps a real playback session open (UIBackgroundModes "audio" on iOS, a media-playback
 * foreground service on Android, both added by the expo-audio config plugin in app.config.ts).
 *
 * iOS: the app session mixes with other audio, and speech uses its own system-managed session,
 *      which lowers music only while the voice is talking.
 * Android: background playback needs the lock-screen media controls (a foreground service), and
 *      expo-audio requires exclusive audio focus for that, so other music pauses during Go Mode.
 *      The notification shows the current question and a play/pause button.
 */

const SILENCE = require('../../assets/audio/go-mode-silence.wav');

const LOCK_SCREEN_TITLE = 'Go Mode';

export function createGoAudioSession(appName: string): GoAudioSession {
  let player: AudioPlayer | null = null;
  let subscription: { remove(): void } | null = null;
  let remotePauseHandler: ((paused: boolean) => void) | null = null;
  let expectPlaying = false;

  return {
    async start(onRemotePlayPause) {
      remotePauseHandler = onRemotePlayPause;
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: Platform.OS === 'android' ? 'doNotMix' : 'mixWithOthers',
        allowsRecording: false,
      }).catch(() => undefined);
      await setIsAudioActiveAsync(true).catch(() => undefined);
      if (!player) {
        player = createAudioPlayer(SILENCE, { keepAudioSessionActive: true });
        player.loop = true;
        subscription = player.addListener('playbackStatusUpdate', (status) => {
          // Play/pause pressed on the lock screen or notification (Android) toggles Go Mode too.
          if (!status.isLoaded || status.isBuffering || !remotePauseHandler) return;
          if (status.playing !== expectPlaying) {
            expectPlaying = status.playing;
            remotePauseHandler(!status.playing);
          }
        });
      }
      expectPlaying = true;
      player.play();
      if (Platform.OS === 'android') {
        player.setActiveForLockScreen(true, { title: LOCK_SCREEN_TITLE, artist: appName }, { showSeekBackward: false, showSeekForward: false });
      }
    },
    setNowPlaying(title) {
      if (Platform.OS === 'android' && player) player.updateLockScreenMetadata({ title, artist: appName });
    },
    setPaused(paused) {
      if (!player) return;
      expectPlaying = !paused;
      if (paused) player.pause();
      else player.play();
    },
    async stop() {
      remotePauseHandler = null;
      expectPlaying = false;
      await Speech.stop().catch(() => undefined);
      if (player) {
        if (Platform.OS === 'android') player.clearLockScreenControls();
        subscription?.remove();
        player.pause();
        player.remove();
      }
      player = null;
      subscription = null;
      await setIsAudioActiveAsync(false).catch(() => undefined);
      await setAudioModeAsync({ shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
    },
  };
}

export function speak(text: string, options: SpeakOptions): void {
  Speech.speak(text, {
    rate: options.rate,
    voice: options.voice,
    language: 'en-US',
    // iOS: let the system duck other audio only while the voice is speaking.
    useApplicationAudioSession: false,
    onDone: options.onDone,
    onStopped: options.onStopped,
    // A saved voice that is no longer installed fails; retry once with the system voice.
    onError: () => (options.voice ? speak(text, { ...options, voice: undefined }) : options.onDone()),
  });
}

export function stopSpeaking(): Promise<void> {
  return Speech.stop();
}

/** Nothing to unlock on native; see the web version. */
export function primeSpeech(): void {}

/** Voices installed on this device (or browser). */
export async function getDeviceVoices(): Promise<DeviceVoice[]> {
  try {
    return await Speech.getAvailableVoicesAsync();
  } catch {
    return [];
  }
}
