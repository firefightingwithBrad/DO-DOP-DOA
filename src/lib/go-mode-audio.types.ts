export interface SpeakOptions {
  rate: number;
  /** Device voice identifier; omitted = system default voice. */
  voice?: string;
  /** Called when the text finished (or failed) so the player can move on. */
  onDone: () => void;
  /** Called when speech was cut off by stopSpeaking(). */
  onStopped?: () => void;
}

/** Keeps Go Mode playing in the background and with the screen locked, where the platform allows it. */
export interface GoAudioSession {
  /** `onRemotePlayPause(paused)` fires when the lock screen or notification controls are used. */
  start(onRemotePlayPause: (paused: boolean) => void): Promise<void>;
  setNowPlaying(title: string): void;
  setPaused(paused: boolean): void;
  stop(): Promise<void>;
}
