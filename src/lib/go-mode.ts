import type { PracticeItem } from '@/content/schema';
import { getTrack, getTracks } from '@/lib/curriculum';
import { memoryAidFor } from '@/lib/memory-aids';
import { filterPracticeItems } from '@/lib/practice';

/**
 * Go Mode: hands-free audio quizzing for workouts and driving.
 *
 * The app reads a question aloud (with its answer choices), waits so the listener can answer
 * in their head, then reads the answer. Questions are drawn at random from every reviewed
 * practice item in the chosen track. This file holds the pure logic; the player screen and
 * the speech/audio session live in src/app/go-mode.tsx and src/lib/go-mode-audio*.ts.
 */

export const THINK_TIME_OPTIONS = [5, 10, 15, 20] as const;
export const SPEECH_RATE_OPTIONS = [
  { label: 'Slower', value: 0.85 },
  { label: 'Normal', value: 1 },
  { label: 'Faster', value: 1.15 },
] as const;

export interface GoModeSettings {
  /** Track to draw questions from. Null until the learner picks one. */
  trackId: string | null;
  /** Seconds of quiet between the question and the answer. */
  thinkSeconds: number;
  /** Read the A/B/C/D choices of multiple-choice questions. */
  readChoices: boolean;
  /** Read the explanation (when one exists) after the answer. */
  readExplanation: boolean;
  /** Read the memory aid (when one exists) after the answer and explanation. */
  readMemoryAid: boolean;
  /** Include flashcards as well as multiple-choice questions. */
  includeFlashcards: boolean;
  /** Speech rate multiplier (1 = the voice's normal speed). */
  rate: number;
  /** Keep the screen awake while Go Mode is open (handy on a dash or treadmill mount). */
  keepScreenOn: boolean;
  /** Device voice identifier. Null = the most natural installed voice. */
  voiceId: string | null;
}

export const DEFAULT_GO_MODE_SETTINGS: GoModeSettings = {
  trackId: null,
  thinkSeconds: 10,
  readChoices: true,
  readExplanation: false,
  readMemoryAid: false,
  includeFlashcards: true,
  rate: 1,
  keepScreenOn: true,
  voiceId: null,
};

/** Pause after the answer before the next question starts. */
export const GAP_AFTER_ANSWER_MS = 2000;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function parseGoModeSettings(v: unknown): GoModeSettings {
  const d = DEFAULT_GO_MODE_SETTINGS;
  if (!isRecord(v)) return d;
  const trackId = typeof v.trackId === 'string' && getTrack(v.trackId) ? v.trackId : null;
  const thinkSeconds =
    typeof v.thinkSeconds === 'number' && (THINK_TIME_OPTIONS as readonly number[]).includes(v.thinkSeconds) ? v.thinkSeconds : d.thinkSeconds;
  const rate = typeof v.rate === 'number' && SPEECH_RATE_OPTIONS.some((o) => o.value === v.rate) ? v.rate : d.rate;
  const bool = (x: unknown, fallback: boolean) => (typeof x === 'boolean' ? x : fallback);
  return {
    trackId,
    thinkSeconds,
    rate,
    readChoices: bool(v.readChoices, d.readChoices),
    readExplanation: bool(v.readExplanation, d.readExplanation),
    readMemoryAid: bool(v.readMemoryAid, d.readMemoryAid),
    includeFlashcards: bool(v.includeFlashcards, d.includeFlashcards),
    keepScreenOn: bool(v.keepScreenOn, d.keepScreenOn),
    voiceId: typeof v.voiceId === 'string' && v.voiceId.length < 300 ? v.voiceId : null,
  };
}

/** Every reviewed item Go Mode can read for a track and settings. */
export function goModePool(items: readonly PracticeItem[], settings: Pick<GoModeSettings, 'trackId' | 'includeFlashcards'>): PracticeItem[] {
  if (!settings.trackId || !getTrack(settings.trackId)) return [];
  return filterPracticeItems(items, { trackId: settings.trackId }).filter(
    (i) => i.kind === 'multipleChoice' || (settings.includeFlashcards && i.kind === 'flashcard'),
  );
}

/** Fisher-Yates shuffle. `random` is injectable so tests are deterministic. */
export function shuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * A random order of item IDs. When the queue runs out the player builds another, so a long drive
 * hears every question once before any repeats. `avoidFirst` keeps a new round from starting with
 * the question that just ended the last one.
 */
export function buildGoQueue(pool: readonly PracticeItem[], random: () => number = Math.random, avoidFirst?: string): string[] {
  const ids = shuffle(
    pool.map((i) => i.id),
    random,
  );
  if (avoidFirst && ids.length > 1 && ids[0] === avoidFirst) [ids[0], ids[1]] = [ids[1], ids[0]];
  return ids;
}

export const choiceLetter = (index: number) => String.fromCharCode(65 + index);

// Units and abbreviations that text-to-speech voices tend to mispronounce.
const SPOKEN_REPLACEMENTS: [RegExp, string][] = [
  [/\bD\/Os\b/g, 'driver operators'],
  [/\bD\/O\b/g, 'driver operator'],
  [/\bdriver\/operator/gi, 'driver operator'],
  [/\bkm\/h\b/g, 'kilometers per hour'],
  [/\bpsig\b/g, 'P S I G'],
  [/\bpsi\b/gi, 'P S I'],
  [/\bgpm\b/gi, 'gallons per minute'],
  [/\bmph\b/gi, 'miles per hour'],
  [/\bkPa\b/g, 'kilopascals'],
  [/(\d)\s?lbs?\b/g, '$1 pounds'],
  [/(\d)\s?ft\b/g, '$1 feet'],
  [/([\d½¼¾])[\s-]?in\.(?=\s|$)/g, '$1 inch '],
  [/½/g, ' and a half'],
  [/¼/g, ' and a quarter'],
  [/¾/g, ' and three quarters'],
  [/\be\.g\.,?/gi, 'for example,'],
  [/\bi\.e\.,?/gi, 'that is,'],
  [/\band\/or\b/gi, 'and or'],
  [/\s*×\s*/g, ' times '],
  [/\s*÷\s*/g, ' divided by '],
  [/≈\s*/g, 'about '],
  [/√\s*/g, 'the square root of '],
  [/²/g, ' squared'],
  [/\s*(→|↔)\s*/g, ' to '],
  // Math and ranges the way people say them: "120-140" -> "120 to 140", "4 - 1" -> "4 minus 1",
  // "2 x 4 = 8" -> "2 times 4 equals 8".
  [/(\d)[-–](\d)/g, '$1 to $2'],
  [/([\d)])\s[-–]\s(?=[\d(])/g, '$1 minus '],
  [/([\d)a-z])\s[x×]\s(?=[\d(√])/gi, '$1 times '],
  [/\s=\s/g, ' equals '],
  [/\bvs\.?(?=\s)/gi, 'versus'],
  [/\bapprox\.\s?/gi, 'about '],
  [/(\d)\s?°\s?F\b/g, '$1 degrees Fahrenheit'],
  [/(\d)\s?°\s?C\b/g, '$1 degrees Celsius'],
  [/(\d)\s?°/g, '$1 degrees'],
  [/\s+/g, ' '],
];

/** Rewrites text so a speech voice reads units and symbols the way a person would say them. */
export function toSpoken(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SPOKEN_REPLACEMENTS) out = out.replace(pattern, replacement);
  return out.trim();
}

const endSentence = (text: string) => (/[.?!:]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

export interface GoScript {
  /** Read first: the question, plus its choices (all parts joined). */
  question: string;
  /** Read after the think time (all parts joined). */
  answer: string;
  /**
   * The same text split where a person would pause: the prompt, then each choice; the answer,
   * then the explanation and memory aid. The player speaks them one at a time with short gaps.
   */
  questionParts: string[];
  answerParts: string[];
  /** Short text for the screen during the answer. */
  answerDisplay: string;
  /** Memory aid shown under the answer, when Go Mode reads one. */
  memoryAidDisplay?: string;
}

type ScriptSettings = Pick<GoModeSettings, 'readChoices' | 'readExplanation'> & Partial<Pick<GoModeSettings, 'readMemoryAid'>>;

/** Gaps the player leaves between parts, so the voice doesn't rush. */
export const PAUSE_AFTER_PROMPT_MS = 700;
export const PAUSE_BETWEEN_CHOICES_MS = 350;
export const PAUSE_IN_ANSWER_MS = 500;

/** Ways to say the answer, so it doesn't sound like the same recording every time. */
const ANSWER_WITH_LETTER = [
  (l: string, t: string) => `The answer is ${l}. ${t}`,
  (l: string, t: string) => `It's ${l}. ${t}`,
  (l: string, t: string) => `That's ${l}. ${t}`,
  (l: string, t: string) => `The right answer is ${l}. ${t}`,
];
const ANSWER_TEXT_ONLY = [(t: string) => `The answer is: ${t}`, (t: string) => `It's: ${t}`, (t: string) => `Here's the answer. ${t}`];
const FLASHCARD_ANSWER = [(t: string) => `Answer: ${t}`, (t: string) => `Here's the answer. ${t}`, (t: string) => `The answer: ${t}`];

/** Said before each question after the first. `pick` is 0..1 (a random number). */
export function leadInFor(count: number, pick: number): string {
  const options = ['Next one.', "Here's another.", 'Next question.', 'Okay, next.', 'Try this one.', `Question ${count}.`];
  return options[Math.min(options.length - 1, Math.floor(pick * options.length))];
}

const choose = <T,>(list: readonly T[], phrase: number) => list[Math.abs(Math.floor(phrase)) % list.length];

function memoryAidPart(item: PracticeItem, settings: ScriptSettings) {
  const aid = settings.readMemoryAid ? memoryAidFor(item.id) : undefined;
  return aid ? { spoken: `Remember it: ${endSentence(aid)}`, display: aid } : { spoken: '', display: undefined };
}

function finish(questionParts: string[], answerParts: string[], answerDisplay: string, memoryAidDisplay?: string): GoScript {
  const q = questionParts.filter(Boolean).map(toSpoken);
  const a = answerParts.filter(Boolean).map(toSpoken);
  return { question: q.join(' '), answer: a.join(' '), questionParts: q, answerParts: a, answerDisplay, memoryAidDisplay };
}

/** `phrase` picks the wording of the answer; 0 is the plain "The answer is B." form. */
export function scriptFor(item: PracticeItem, settings: ScriptSettings, phrase = 0): GoScript {
  const aid = memoryAidPart(item, settings);
  if (item.kind === 'flashcard') {
    return finish([endSentence(item.front)], [choose(FLASHCARD_ANSWER, phrase)(endSentence(item.back)), aid.spoken], item.back, aid.display);
  }
  const index = item.choices.findIndex((c) => c.id === item.answerId);
  const correct = item.choices[index];
  const letter = choiceLetter(index);
  const choices = settings.readChoices ? item.choices.map((c, i) => `${choiceLetter(i)}. ${endSentence(c.text)}`) : [];
  const answerText = settings.readChoices
    ? choose(ANSWER_WITH_LETTER, phrase)(letter, endSentence(correct.text))
    : choose(ANSWER_TEXT_ONLY, phrase)(endSentence(correct.text));
  const explanation = settings.readExplanation && item.explanation ? endSentence(item.explanation) : '';
  return finish(
    [endSentence(item.prompt), ...choices],
    [answerText, explanation, aid.spoken],
    settings.readChoices ? `${letter}. ${correct.text}` : correct.text,
    aid.display,
  );
}

/** Track choices shown on the Go Mode screen. */
export function goModeTracks() {
  return getTracks();
}
