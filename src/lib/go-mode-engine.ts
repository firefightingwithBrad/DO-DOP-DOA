import type { PracticeItem } from '@/content/schema';
import {
  buildGoQueue,
  GAP_AFTER_ANSWER_MS,
  leadInFor,
  PAUSE_AFTER_PROMPT_MS,
  PAUSE_BETWEEN_CHOICES_MS,
  PAUSE_IN_ANSWER_MS,
  scriptFor,
  type GoModeSettings,
  type GoScript,
} from '@/lib/go-mode';
import type { GoAudioSession, SpeakOptions } from '@/lib/go-mode-audio.types';

export type GoPhase = 'idle' | 'intro' | 'question' | 'thinking' | 'answer' | 'gap';

export interface GoPlayerState {
  phase: GoPhase;
  paused: boolean;
  item: PracticeItem | null;
  script: GoScript | null;
  /** Questions started this session. */
  count: number;
  /** Seconds left in the think time. */
  secondsLeft: number;
}

export const IDLE_STATE: GoPlayerState = { phase: 'idle', paused: false, item: null, script: null, count: 0, secondsLeft: 0 };

export interface GoEngineDeps {
  speak(text: string, options: SpeakOptions): void;
  stopSpeaking(): Promise<void>;
  createSession(): GoAudioSession;
  random?: () => number;
  now?: () => number;
}

export interface GoEngineInput {
  pool: readonly PracticeItem[];
  settings: GoModeSettings;
  introText: string;
  /** Resolved device voice to speak with. */
  voice?: string;
  /** Called each time a new question starts (marks today as a study day). */
  onListened?: () => void;
  /** Called when an item's answer starts playing. Skipped questions never get here. */
  onAnswerPlayed?: (itemId: string) => void;
}

/**
 * Runs Go Mode: intro → question → think time → answer → short gap → next random question.
 * Plain TypeScript (no React) so it can be unit-tested with fake speech and timers. Every async
 * step checks a run token, so pause, skip and stop cleanly cancel pending speech and timers.
 */
export class GoModeEngine {
  private state: GoPlayerState = IDLE_STATE;
  private listeners = new Set<(s: GoPlayerState) => void>();
  private token = 0;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private interval: ReturnType<typeof setInterval> | null = null;
  private queue: string[] = [];
  private session: GoAudioSession | null = null;
  private input: GoEngineInput = { pool: [], settings: undefined as unknown as GoModeSettings, introText: '' };

  constructor(private deps: GoEngineDeps) {}

  getState = () => this.state;

  subscribe = (listener: (s: GoPlayerState) => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Latest pool and settings. Changes apply from the next question. */
  setInput(input: GoEngineInput) {
    this.input = input;
  }

  start = () => {
    const run = this.cancel();
    this.queue = buildGoQueue(this.input.pool, this.random);
    this.update({ ...IDLE_STATE, phase: 'intro' });
    if (!this.session) this.session = this.deps.createSession();
    this.session.start((paused) => (paused ? this.pause() : this.resume())).catch(() => undefined);
    this.say(run, this.input.introText, () => this.playNext(run));
  };

  pause = () => {
    if (this.state.phase === 'idle' || this.state.paused) return;
    this.cancel();
    this.update({ paused: true });
    this.session?.setPaused(true);
  };

  resume = () => {
    const s = this.state;
    if (!s.paused) return;
    const run = this.cancel();
    this.update({ paused: false });
    this.session?.setPaused(false);
    // Pick up the interrupted step: finish the think time, or re-read the question or answer.
    if (s.phase === 'thinking') this.startThinking(run, Math.max(1, s.secondsLeft));
    else if (s.phase === 'answer') this.playAnswer(run);
    else if (s.phase === 'question' && s.script) this.playQuestion(run);
    else this.playNext(run);
  };

  skip = () => {
    if (this.state.phase === 'idle') return;
    const run = this.restartFrom();
    this.playNext(run);
  };

  repeat = () => {
    if (!this.state.script) return;
    this.playQuestion(this.restartFrom());
  };

  revealNow = () => {
    if (!this.state.script) return;
    this.playAnswer(this.restartFrom());
  };

  stop = () => {
    this.cancel();
    this.update({ ...IDLE_STATE });
    this.session?.stop().catch(() => undefined);
    this.session = null;
  };

  private get random() {
    return this.deps.random ?? Math.random;
  }

  private now() {
    return (this.deps.now ?? Date.now)();
  }

  private update(patch: Partial<GoPlayerState>) {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l(this.state);
  }

  private clearTimers() {
    if (this.timeout !== null) clearTimeout(this.timeout);
    if (this.interval !== null) clearInterval(this.interval);
    this.timeout = null;
    this.interval = null;
  }

  /** Cancels whatever is in flight and returns a fresh token for the next step. */
  private cancel() {
    this.token += 1;
    this.clearTimers();
    this.deps.stopSpeaking().catch(() => undefined);
    return this.token;
  }

  private restartFrom() {
    const run = this.cancel();
    if (this.state.paused) {
      this.update({ paused: false });
      this.session?.setPaused(false);
    }
    return run;
  }

  private say(run: number, text: string, then: () => void) {
    this.deps.speak(text, {
      rate: this.input.settings.rate,
      voice: this.input.voice,
      onDone: () => {
        if (run === this.token) then();
      },
    });
  }

  /** Speaks parts one at a time, with a short silence between them, then calls `then`. */
  private sayParts(run: number, parts: readonly string[], gapAfter: (index: number) => number, then: () => void) {
    const step = (i: number) => {
      if (i >= parts.length) {
        then();
        return;
      }
      this.say(run, parts[i], () => {
        if (i === parts.length - 1) {
          then();
          return;
        }
        this.timeout = setTimeout(() => {
          if (run === this.token) step(i + 1);
        }, gapAfter(i));
      });
    };
    step(0);
  }

  private nextItem(): PracticeItem | null {
    const items = this.input.pool;
    if (!items.length) return null;
    const byId = new Map(items.map((i) => [i.id, i]));
    for (let tries = 0; tries < 2; tries += 1) {
      while (this.queue.length) {
        const found = byId.get(this.queue.shift()!);
        if (found) return found;
      }
      // Heard everything once: reshuffle for another round.
      this.queue = buildGoQueue(items, this.random, this.state.item?.id);
    }
    return null;
  }

  private playNext(run: number) {
    const item = this.nextItem();
    if (!item) {
      this.stop();
      return;
    }
    const count = this.state.count + 1;
    // Vary the wording of the answer so it doesn't sound like the same recording every time.
    const script = scriptFor(item, this.input.settings, Math.floor(this.random() * 12));
    this.update({ item, script, count });
    this.session?.setNowPlaying(`Question ${count}`);
    this.input.onListened?.();
    // The intro already announced the first question; later ones get a short lead-in.
    this.playQuestion(run, count > 1 ? leadInFor(count, this.random()) : undefined);
  }

  private playQuestion(run: number, leadIn?: string) {
    const script = this.state.script;
    if (!script) return;
    this.update({ phase: 'question', secondsLeft: 0 });
    const parts = leadIn ? [leadIn, ...script.questionParts] : script.questionParts;
    const promptIndex = leadIn ? 1 : 0;
    this.sayParts(
      run,
      parts,
      (i) => (i < promptIndex ? PAUSE_BETWEEN_CHOICES_MS : i === promptIndex ? PAUSE_AFTER_PROMPT_MS : PAUSE_BETWEEN_CHOICES_MS),
      () => this.startThinking(run, this.input.settings.thinkSeconds),
    );
  }

  private startThinking(run: number, seconds: number) {
    this.update({ phase: 'thinking', secondsLeft: seconds });
    const endsAt = this.now() + seconds * 1000;
    this.interval = setInterval(() => {
      if (run !== this.token) return;
      const left = Math.max(0, Math.ceil((endsAt - this.now()) / 1000));
      if (left !== this.state.secondsLeft) this.update({ secondsLeft: left });
      if (left <= 0) {
        this.clearTimers();
        this.playAnswer(run);
      }
    }, 250);
  }

  private playAnswer(run: number) {
    const { script, item } = this.state;
    if (!script) return;
    this.update({ phase: 'answer', secondsLeft: 0 });
    if (item) this.input.onAnswerPlayed?.(item.id);
    this.sayParts(run, script.answerParts, () => PAUSE_IN_ANSWER_MS, () => {
      this.update({ phase: 'gap' });
      this.timeout = setTimeout(() => {
        if (run === this.token) this.playNext(run);
      }, GAP_AFTER_ANSWER_MS);
    });
  }
}
