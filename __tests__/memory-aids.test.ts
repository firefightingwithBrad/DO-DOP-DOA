import rawAids from '@/content/practice/memory-aids.json';
import reviewed from '@/content/practice/reviewed.json';
import { ContentValidationError, type PracticeItem } from '@/content/schema';
import { DEFAULT_GO_MODE_SETTINGS, scriptFor, toSpoken } from '@/lib/go-mode';
import { MEMORY_AID_MAX_LENGTH, memoryAidFor, memoryAids, validateMemoryAids } from '@/lib/memory-aids';
import { practiceItems } from '@/lib/practice';

const reviewedItems = reviewed as unknown as PracticeItem[];

describe('memory aids content', () => {
  it('has one aid for every approved practice item, and none for unknown items', () => {
    const ids = reviewedItems.map((i) => i.id);
    expect(Object.keys(rawAids).sort()).toEqual([...ids].sort());
    for (const item of practiceItems) expect(memoryAidFor(item.id)).toBeTruthy();
  });

  it('keeps every aid short enough to read at a glance and to speak after an answer', () => {
    for (const aid of Object.values(memoryAids)) {
      expect(aid.trim()).toBe(aid);
      expect(aid.length).toBeLessThanOrEqual(MEMORY_AID_MAX_LENGTH);
    }
  });

  it('rejects aids for unknown items, empty aids and overlong aids', () => {
    const ids = new Set(['a']);
    expect(() => validateMemoryAids({ b: 'x' }, ids)).toThrow(ContentValidationError);
    expect(() => validateMemoryAids({ a: '  ' }, ids)).toThrow(ContentValidationError);
    expect(() => validateMemoryAids({ a: 'x'.repeat(MEMORY_AID_MAX_LENGTH + 1) }, ids)).toThrow(ContentValidationError);
    expect(() => validateMemoryAids([], ids)).toThrow(ContentValidationError);
    expect(validateMemoryAids({ a: 'Remember this.' }, ids)).toEqual({ a: 'Remember this.' });
  });

  it('returns nothing for items without an aid', () => {
    expect(memoryAidFor('not-a-real-item')).toBeUndefined();
    expect(memoryAidFor('toString')).toBeUndefined();
  });
});

describe('memory aids in Go Mode', () => {
  const q = reviewedItems.find((i) => i.id === 'ifsta-ch06-q-23')!;
  const card = reviewedItems.find((i) => i.id === 'ifsta-ch01-card-02')!;

  it('starts with the setting off', () => {
    expect(DEFAULT_GO_MODE_SETTINGS.readMemoryAid).toBe(false);
    expect(scriptFor(q, DEFAULT_GO_MODE_SETTINGS).answer).not.toContain('Remember it');
  });

  it('reads the aid after the answer when the setting is on', () => {
    const s = scriptFor(q, { ...DEFAULT_GO_MODE_SETTINGS, readExplanation: true, readMemoryAid: true });
    expect(s.answer).toContain('Remember it:');
    expect(s.answer.indexOf('Remember it:')).toBeGreaterThan(s.answer.indexOf('PDP'));
    expect(s.memoryAidDisplay).toBe(memoryAidFor(q.id));
    expect(scriptFor(card, { ...DEFAULT_GO_MODE_SETTINGS, readMemoryAid: true }).answer).toContain('Remember it: Curb weight');
  });

  it('leaves the aid out when the setting is off', () => {
    const s = scriptFor(q, { ...DEFAULT_GO_MODE_SETTINGS, readMemoryAid: false });
    expect(s.answer).not.toContain('Remember it');
    expect(s.memoryAidDisplay).toBeUndefined();
  });

  it('speaks math symbols used in aids as words', () => {
    expect(toSpoken('3 × 62.4 ≈ 187, 10 ÷ 2, d² and √NP, volume → pressure')).toBe(
      '3 times 62.4 about 187, 10 divided by 2, d squared and the square root of NP, volume to pressure',
    );
  });
});
