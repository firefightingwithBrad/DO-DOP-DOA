/**
 * The web speech layer (used by the iPhone home-screen app and browsers). Safari only plays
 * speech that starts inside a tap, so samples must be queued synchronously.
 */
type Utterance = { text: string; voice?: unknown; lang?: string; rate?: number; volume?: number; onstart?: () => void; onend?: () => void; onerror?: (e: { error: string }) => void };

const queued: Utterance[] = [];
const synth = {
  speaking: false,
  pending: false,
  paused: false,
  cancel: jest.fn(() => {
    const u = queued[queued.length - 1];
    synth.speaking = false;
    u?.onerror?.({ error: 'interrupted' });
  }),
  resume: jest.fn(),
  speak: jest.fn((u: Utterance) => {
    queued.push(u);
    synth.speaking = true;
  }),
  getVoices: () => [
    { voiceURI: 'Samantha', name: 'Samantha', lang: 'en-US' },
    { voiceURI: 'Karen', name: 'Karen', lang: 'en-AU' },
  ],
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
};

beforeAll(() => {
  (global as unknown as { window: unknown }).window = Object.assign(global.window ?? {}, { speechSynthesis: synth });
  (global as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
    text: string;
    constructor(t: string) {
      this.text = t;
    }
  };
});

beforeEach(() => {
  queued.length = 0;
  synth.speaking = false;
  jest.clearAllMocks();
});

const web = () => jest.requireActual('@/lib/go-mode-audio.web') as typeof import('@/lib/go-mode-audio.web');

test('a sample is queued right away, inside the tap, with the chosen voice', () => {
  const onDone = jest.fn();
  web().stopSpeaking();
  expect(synth.cancel).not.toHaveBeenCalled(); // nothing playing, so nothing to cancel
  web().speak('Hello', { rate: 1, voice: 'Karen', onDone });
  expect(synth.speak).toHaveBeenCalledTimes(1);
  expect(queued[0]).toMatchObject({ text: 'Hello', lang: 'en-AU', voice: { name: 'Karen' } });
  queued[0].onend?.();
  expect(onDone).toHaveBeenCalled();
});

test('stopping reports "stopped", not "done"', () => {
  const onDone = jest.fn();
  const onStopped = jest.fn();
  web().speak('Hello', { rate: 1, onDone, onStopped });
  web().stopSpeaking();
  expect(synth.cancel).toHaveBeenCalled();
  expect(onStopped).toHaveBeenCalled();
  expect(onDone).not.toHaveBeenCalled();
});

test('a voice that fails falls back to the default voice', () => {
  const onDone = jest.fn();
  web().speak('Hello', { rate: 1, voice: 'Karen', onDone });
  queued[0].onerror?.({ error: 'synthesis-failed' });
  expect(queued[1]).toMatchObject({ text: 'Hello' });
  expect(queued[1].voice).toBeUndefined();
  queued[1].onend?.();
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('a voice that stays silent falls back after a few seconds', () => {
  jest.useFakeTimers();
  web().speak('Hello', { rate: 1, voice: 'Karen', onDone: jest.fn() });
  jest.advanceTimersByTime(3100);
  expect(queued).toHaveLength(2);
  expect(queued[1].voice).toBeUndefined();
  jest.useRealTimers();
});

test('lists the browser voices', async () => {
  expect((await web().getDeviceVoices()).map((v) => v.identifier)).toEqual(['Samantha', 'Karen']);
});
