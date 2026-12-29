import fixtures from '@/content/practice/__fixtures__/practice-fixtures.json';
import type { MultipleChoiceQuestion, PracticeItem } from '@/content/schema';
import { getTrack } from '@/lib/curriculum';
import { buildGoQueue, DEFAULT_GO_MODE_SETTINGS, goModePool, parseGoModeSettings, scriptFor, toSpoken, type GoModeSettings } from '@/lib/go-mode';
import type { GoAudioSession, SpeakOptions } from '@/lib/go-mode-audio.types';
import { GoModeEngine } from '@/lib/go-mode-engine';
import { loadPracticeItems, practiceItems } from '@/lib/practice';
import { deserializeState, initialState, serializeState, studyReducer } from '@/state/study-state';

const items = loadPracticeItems(fixtures);
const settings = (patch: Partial<GoModeSettings> = {}): GoModeSettings => ({ ...DEFAULT_GO_MODE_SETTINGS, trackId: 'driver-operator', ...patch });

describe('Go Mode pool', () => {
  test('draws only reviewed items from the chosen track', () => {
    const pool = goModePool(items, settings({ trackId: 'driver-operator-pumper' }));
    const track = getTrack('driver-operator-pumper')!;
    expect(pool.length).toBeGreaterThan(0);
    for (const item of pool) {
      expect(item.reviewStatus).toBe('reviewed');
      expect(track.readingIds).toContain(item.readingId);
    }
    expect(pool.map((i) => i.id)).not.toContain('fixture-q-in-review');
  });

  test('can leave out flashcards, and is empty without a track', () => {
    expect(goModePool(items, settings({ includeFlashcards: false })).every((i) => i.kind === 'multipleChoice')).toBe(true);
    expect(goModePool(items, { trackId: null, includeFlashcards: true })).toEqual([]);
  });

  test('every track in the real bank has questions to play', () => {
    for (const id of ['driver-operator', 'driver-operator-pumper', 'driver-operator-aerial']) {
      expect(goModePool(practiceItems, settings({ trackId: id })).length).toBeGreaterThan(10);
    }
  });
});

describe('Go Mode queue', () => {
  test('plays every item once per round, in a shuffled order', () => {
    const pool = goModePool(items, settings({ trackId: 'driver-operator-pumper' }));
    const queue = buildGoQueue(pool, () => 0.3);
    expect([...queue].sort()).toEqual(pool.map((i) => i.id).sort());
  });

  test('a new round does not start with the question that just played', () => {
    const pool = goModePool(items, settings({ trackId: 'driver-operator-pumper' }));
    for (let seed = 0; seed < 20; seed += 1) {
      let n = seed;
      const random = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
      const first = buildGoQueue(pool, random)[0];
      expect(buildGoQueue(pool, random, first)[0]).not.toBe(first);
    }
  });
});

describe('Go Mode script', () => {
  const q: MultipleChoiceQuestion = {
    id: 'q',
    kind: 'multipleChoice',
    readingId: 'ifsta-paad-4e-ch02',
    sourceRef: { sourceId: 'ifsta-paad-4e', unit: 2 },
    reviewStatus: 'reviewed',
    prompt: 'What is the minimum pump test pressure',
    choices: [
      { id: 'a', text: '150 psi' },
      { id: 'b', text: '250 psi' },
      { id: 'c', text: '1,000 gpm' },
    ],
    answerId: 'b',
    explanation: 'Because the standard says so.',
  };

  test('reads the question with lettered choices, then the lettered answer', () => {
    const s = scriptFor(q, { readChoices: true, readExplanation: false });
    expect(s.question).toBe('What is the minimum pump test pressure. A. 150 P S I. B. 250 P S I. C. 1,000 gallons per minute.');
    expect(s.answer).toBe('The answer is B. 250 P S I.');
    expect(s.answerDisplay).toBe('B. 250 psi');
  });

  test('without choices it reads the answer text, and can add the explanation', () => {
    const s = scriptFor(q, { readChoices: false, readExplanation: true });
    expect(s.question).toBe('What is the minimum pump test pressure.');
    expect(s.answer).toBe('The answer is: 250 P S I. Because the standard says so.');
  });

  test('flashcards read the front, then the back', () => {
    const card = items.find((i): i is Extract<PracticeItem, { kind: 'flashcard' }> => i.kind === 'flashcard')!;
    const s = scriptFor(card, DEFAULT_GO_MODE_SETTINGS);
    expect(s.answer.startsWith('Answer:')).toBe(true);
  });

  test('reads D/O as driver operator', () => {
    expect(toSpoken('Why might the D/O open it? Ask the driver/operator.')).toBe('Why might the driver operator open it? Ask the driver operator.');
  });

  test('says units the way a person would', () => {
    expect(toSpoken('A 2½-in. line at 100 psi, 20 ft, 35 mph, 5 lb')).toBe('A 2 and a half inch line at 100 P S I, 20 feet, 35 miles per hour, 5 pounds');
  });
});

describe('Go Mode settings in saved state', () => {
  test('are remembered and survive a reload', () => {
    const s = studyReducer(initialState, { type: 'setGoMode', settings: settings({ trackId: 'driver-operator-aerial', thinkSeconds: 15 }) });
    const restored = deserializeState(serializeState(s));
    expect(restored.goMode.trackId).toBe('driver-operator-aerial');
    expect(restored.goMode.thinkSeconds).toBe(15);
  });

  test('bad or missing values fall back to defaults', () => {
    expect(parseGoModeSettings({ trackId: 'nope', thinkSeconds: 999, rate: 7, readChoices: 'yes' })).toEqual(DEFAULT_GO_MODE_SETTINGS);
    const old = JSON.stringify({ ...initialState, goMode: undefined });
    expect(deserializeState(old).goMode).toEqual(DEFAULT_GO_MODE_SETTINGS);
  });

  test('listening counts as studying today', () => {
    const s = studyReducer(initialState, { type: 'goModeListened', at: new Date(2026, 11, 8, 9).toISOString() });
    expect(Object.keys(s.studyDays)).toEqual(['2026-12-08']);
  });
});

describe('Go Mode engine', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function setup(patch: Partial<GoModeSettings> = {}) {
    const spoken: string[] = [];
    let pending: SpeakOptions | null = null;
    const session: GoAudioSession & { paused: boolean[] } = {
      paused: [],
      start: jest.fn(async () => undefined),
      setNowPlaying: jest.fn(),
      setPaused(p) {
        this.paused.push(p);
      },
      stop: jest.fn(async () => undefined),
    };
    const engine = new GoModeEngine({
      speak: (text, options) => {
        spoken.push(text);
        pending = options;
      },
      stopSpeaking: async () => {
        pending = null;
      },
      createSession: () => session,
      random: () => 0.5,
      now: () => Date.now(),
    });
    const pool = goModePool(items, settings({ trackId: 'driver-operator-pumper', ...patch }));
    const onListened = jest.fn();
    const onAnswerPlayed = jest.fn();
    engine.setInput({ pool, settings: settings({ trackId: 'driver-operator-pumper', ...patch }), introText: 'Go Mode.', onListened, onAnswerPlayed });
    const finishSpeech = () => {
      const p = pending;
      pending = null;
      p?.onDone();
    };
    return { engine, spoken, finishSpeech, session, onListened, onAnswerPlayed, pool };
  }

  test('reports an item as heard only once its answer plays, not when it is skipped', () => {
    const { engine, finishSpeech, onAnswerPlayed } = setup();
    engine.start();
    finishSpeech();
    engine.skip();
    expect(onAnswerPlayed).not.toHaveBeenCalled();
    const id = engine.getState().item!.id;
    engine.revealNow();
    expect(onAnswerPlayed.mock.calls).toEqual([[id]]);
  });

  test('question, think time, answer, then the next question', () => {
    const { engine, spoken, finishSpeech, session, onListened } = setup({ thinkSeconds: 5 });
    engine.start();
    expect(session.start).toHaveBeenCalled();
    expect(spoken).toEqual(['Go Mode.']);

    finishSpeech();
    expect(engine.getState().phase).toBe('question');
    expect(engine.getState().count).toBe(1);
    expect(onListened).toHaveBeenCalledTimes(1);
    const question = engine.getState().script!.question;
    expect(spoken[1]).toBe(question);

    finishSpeech();
    expect(engine.getState().phase).toBe('thinking');
    expect(engine.getState().secondsLeft).toBe(5);
    jest.advanceTimersByTime(3000);
    expect(engine.getState().secondsLeft).toBe(2);
    expect(spoken).toHaveLength(2);
    jest.advanceTimersByTime(2100);
    expect(engine.getState().phase).toBe('answer');
    expect(spoken[2]).toBe(engine.getState().script!.answer);

    finishSpeech();
    expect(engine.getState().phase).toBe('gap');
    jest.advanceTimersByTime(2100);
    expect(engine.getState().count).toBe(2);
    expect(engine.getState().phase).toBe('question');
  });

  test('pause holds the think time and resume finishes it', () => {
    const { engine, spoken, finishSpeech, session } = setup({ thinkSeconds: 10 });
    engine.start();
    finishSpeech();
    finishSpeech();
    jest.advanceTimersByTime(4000);
    engine.pause();
    expect(engine.getState().paused).toBe(true);
    expect(session.paused).toEqual([true]);
    jest.advanceTimersByTime(60000);
    expect(engine.getState().phase).toBe('thinking');
    expect(spoken).toHaveLength(2);

    engine.resume();
    expect(engine.getState().secondsLeft).toBe(6);
    jest.advanceTimersByTime(6100);
    expect(engine.getState().phase).toBe('answer');
  });

  test('a pause during the question re-reads it on resume, ignoring the cut-off speech', () => {
    const { engine, spoken, finishSpeech } = setup();
    engine.start();
    finishSpeech();
    engine.pause();
    finishSpeech(); // late callback from the stopped utterance must not advance
    expect(engine.getState().phase).toBe('question');
    engine.resume();
    expect(spoken[spoken.length - 1]).toBe(spoken[1]);
  });

  test('skip, answer-now and repeat', () => {
    const { engine, spoken, finishSpeech } = setup();
    engine.start();
    finishSpeech();
    const firstId = engine.getState().item!.id;
    engine.revealNow();
    expect(engine.getState().phase).toBe('answer');
    engine.repeat();
    expect(engine.getState().phase).toBe('question');
    expect(spoken[spoken.length - 1]).toBe(engine.getState().script!.question);
    engine.skip();
    expect(engine.getState().count).toBe(2);
    expect(engine.getState().item!.id).not.toBe(firstId);
  });

  test('plays every question once before any repeats', () => {
    const { engine, finishSpeech, pool } = setup({ thinkSeconds: 5 });
    engine.start();
    finishSpeech();
    const heard: string[] = [];
    for (let i = 0; i < pool.length; i += 1) {
      heard.push(engine.getState().item!.id);
      engine.skip();
    }
    expect(new Set(heard).size).toBe(pool.length);
  });

  test('stop ends the session and releases audio', () => {
    const { engine, finishSpeech, session } = setup();
    engine.start();
    finishSpeech();
    engine.stop();
    expect(engine.getState().phase).toBe('idle');
    expect(session.stop).toHaveBeenCalled();
    jest.advanceTimersByTime(60000);
    expect(engine.getState().phase).toBe('idle');
  });
});

describe('Go Mode voices', () => {
  const { pickVoice, rankVoices } = jest.requireActual('@/lib/voices') as typeof import('@/lib/voices');
  const voices = [
    { identifier: 'com.apple.voice.compact.en-US.Samantha', name: 'Samantha', quality: 'Default', language: 'en-US' },
    { identifier: 'com.apple.voice.enhanced.en-GB.Serena', name: 'Serena (Enhanced)', quality: 'Enhanced', language: 'en-GB' },
    { identifier: 'com.apple.voice.premium.en-US.Ava', name: 'Ava (Premium)', quality: 'Default', language: 'en-US' },
    { identifier: 'com.apple.speech.synthesis.voice.Bubbles', name: 'Bubbles', quality: 'Default', language: 'en-US' },
    { identifier: 'com.apple.voice.compact.es-MX.Paulina', name: 'Paulina', quality: 'Default', language: 'es-MX' },
    { identifier: 'en-us-x-iol-network', name: 'en-us-x-iol-network', quality: 'Enhanced', language: 'en-US' },
    { identifier: 'Microsoft Aria Online (Natural) - English (United States)', name: 'Microsoft Aria Online (Natural) - English (United States)', quality: 'Default', language: 'en-US' },
  ];

  test('lists English voices, most natural first, without novelty voices', () => {
    const ranked = rankVoices(voices);
    expect(ranked.map((v) => v.id)).not.toContain('com.apple.speech.synthesis.voice.Bubbles');
    expect(ranked.map((v) => v.id)).not.toContain('com.apple.voice.compact.es-MX.Paulina');
    expect(ranked[0]).toMatchObject({ label: 'Ava', detail: 'Premium · US', natural: true });
    expect(ranked.find((v) => v.id === 'en-us-x-iol-network')?.detail).toBe('Enhanced · Needs internet · US');
    expect(ranked.find((v) => v.id.startsWith('Microsoft'))).toMatchObject({ label: 'Aria', natural: true });
    expect(ranked.find((v) => v.id === 'en-us-x-iol-network')?.label).toMatch(/^Voice \d+$/);
    expect(ranked[ranked.length - 1].label).toBe('Samantha');
  });

  test('shows each voice once when the device lists it twice', () => {
    const doubled = [
      { identifier: 'com.apple.voice.compact.en-US.Samantha', name: 'Samantha', quality: 'Default', language: 'en-US' },
      { identifier: 'com.apple.voice.enhanced.en-US.Samantha', name: 'Samantha', quality: 'Enhanced', language: 'en-US' },
      { identifier: 'Daniel', name: 'Daniel', quality: 'Default', language: 'en-GB' },
      { identifier: 'Daniel-2', name: 'Daniel', quality: 'Default', language: 'en_GB' },
      { identifier: 'Rishi', name: 'Rishi', quality: 'Default', language: 'en-IN' },
      { identifier: 'Rishi', name: 'Rishi', quality: 'Default', language: 'en-IN' },
      { identifier: 'en-us-x-iol-local', name: 'en-us-x-iol-local', quality: 'Default', language: 'en-US' },
      { identifier: 'en-us-x-iom-local', name: 'en-us-x-iom-local', quality: 'Default', language: 'en-US' },
    ];
    const ranked = rankVoices(doubled);
    expect(ranked.map((v) => v.label).filter((l) => !/^Voice/.test(l))).toEqual(['Samantha', 'Daniel', 'Rishi']);
    expect(ranked).toHaveLength(5);
    // The better copy is kept, and the old saved id still selects the merged row.
    expect(ranked[0]).toMatchObject({ id: 'com.apple.voice.enhanced.en-US.Samantha', detail: 'Enhanced · US' });
    expect(pickVoice(ranked, 'com.apple.voice.compact.en-US.Samantha')).toBe('com.apple.voice.enhanced.en-US.Samantha');
    expect(pickVoice(ranked, 'Daniel-2')).toBe('Daniel');
  });

  test('keeps the saved voice while installed, otherwise picks the best natural one', () => {
    const ranked = rankVoices(voices);
    expect(pickVoice(ranked, 'com.apple.voice.compact.en-US.Samantha')).toBe('com.apple.voice.compact.en-US.Samantha');
    expect(pickVoice(ranked, 'gone')).toBe('com.apple.voice.premium.en-US.Ava');
    expect(pickVoice(rankVoices([voices[0]]), null)).toBeUndefined();
  });

  test('the engine speaks with the chosen voice', () => {
    const calls: SpeakOptions[] = [];
    const engine = new GoModeEngine({
      speak: (_t, o) => calls.push(o),
      stopSpeaking: async () => undefined,
      createSession: () => ({ start: async () => undefined, setNowPlaying: () => undefined, setPaused: () => undefined, stop: async () => undefined }),
    });
    engine.setInput({ pool: goModePool(items, settings()), settings: settings(), introText: 'Hi', voice: 'v1' });
    engine.start();
    expect(calls[0].voice).toBe('v1');
    engine.stop();
  });
});

describe('Go Mode natural pacing', () => {
  const { leadInFor, PAUSE_AFTER_PROMPT_MS, PAUSE_BETWEEN_CHOICES_MS } = jest.requireActual('@/lib/go-mode') as typeof import('@/lib/go-mode');
  const q: MultipleChoiceQuestion = {
    id: 'pace',
    kind: 'multipleChoice',
    readingId: 'ifsta-paad-4e-ch02',
    sourceRef: { sourceId: 'ifsta-paad-4e', unit: 2 },
    reviewStatus: 'reviewed',
    prompt: 'What range is normal',
    choices: [
      { id: 'a', text: '120-140 psi' },
      { id: 'b', text: '55-65 psi' },
    ],
    answerId: 'a',
    explanation: 'Friction loss = 2 x 4 x 5 = 40 psi.',
  };

  test('splits the question and answer where a person would pause', () => {
    const s = scriptFor(q, { readChoices: true, readExplanation: true });
    expect(s.questionParts).toEqual(['What range is normal.', 'A. 120 to 140 P S I.', 'B. 55 to 65 P S I.']);
    expect(s.answerParts).toEqual(['The answer is A. 120 to 140 P S I.', 'Friction loss equals 2 times 4 times 5 equals 40 P S I.']);
    expect(s.question).toBe(s.questionParts.join(' '));
  });

  test('varies how the answer is said', () => {
    const phrasings = new Set([0, 1, 2, 3].map((p) => scriptFor(q, { readChoices: true, readExplanation: false }, p).answer));
    expect(phrasings.size).toBe(4);
    for (const a of phrasings) expect(a).toContain('A. 120 to 140 P S I.');
  });

  test('says math the way a person would', () => {
    expect(toSpoken('25 psi x (4 - 1) = 75 psi, about 350-500 feet, 15-20 minutes')).toBe(
      '25 P S I times (4 minus 1) equals 75 P S I, about 350 to 500 feet, 15 to 20 minutes',
    );
  });

  test('varied lead-ins before later questions', () => {
    expect(new Set([0, 0.2, 0.4, 0.6, 0.8, 0.99].map((r) => leadInFor(7, r))).size).toBe(6);
    expect(leadInFor(7, 0.99)).toBe('Question 7.');
  });

  test('the player pauses after the prompt and between choices, and adds a lead-in to the next question', () => {
    jest.useFakeTimers();
    const spoken: string[] = [];
    let pending: SpeakOptions | null = null;
    const engine = new GoModeEngine({
      speak: (text, o) => {
        spoken.push(text);
        pending = o;
      },
      stopSpeaking: async () => {
        pending = null;
      },
      createSession: () => ({ start: async () => undefined, setNowPlaying: () => undefined, setPaused: () => undefined, stop: async () => undefined }),
      random: () => 0,
    });
    const done = () => {
      const p = pending;
      pending = null;
      p?.onDone();
    };
    const pool = goModePool(items, settings({ trackId: 'driver-operator-pumper', includeFlashcards: false }));
    engine.setInput({ pool, settings: settings({ trackId: 'driver-operator-pumper', includeFlashcards: false, thinkSeconds: 5 }), introText: 'Intro.' });
    engine.start();
    done();
    const parts = engine.getState().script!.questionParts;
    expect(spoken[1]).toBe(parts[0]);
    done();
    jest.advanceTimersByTime(PAUSE_AFTER_PROMPT_MS - 50);
    expect(spoken).toHaveLength(2);
    jest.advanceTimersByTime(60);
    expect(spoken[2]).toBe(parts[1]);
    done();
    jest.advanceTimersByTime(PAUSE_BETWEEN_CHOICES_MS + 10);
    expect(spoken[3]).toBe(parts[2]);
    engine.skip();
    expect(spoken[spoken.length - 1]).toBe('Next one.');
    engine.stop();
    jest.useRealTimers();
  });
});
