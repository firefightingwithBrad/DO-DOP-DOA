import fs from 'node:fs';
import path from 'node:path';

import rawCurriculum from '@/content/curriculum.json';
import fixtures from '@/content/practice/__fixtures__/practice-fixtures.json';
import cdlDrafts from '@/content/practice/drafts/co-cdl-2023.json';
import ff1Drafts from '@/content/practice/drafts/ifsta-eff1-8e.json';
import ff1DraftAids from '@/content/practice/drafts/memory-aids/ifsta-eff1-8e.json';
import ff2Drafts from '@/content/practice/drafts/ifsta-eff2-8e.json';
import ff2DraftAids from '@/content/practice/drafts/memory-aids/ifsta-eff2-8e.json';
import ifstaDrafts from '@/content/practice/drafts/ifsta-paad-4e.json';
import reviewed from '@/content/practice/reviewed.json';
import { ContentValidationError, validateCurriculum, validatePracticeItems } from '@/content/schema';
import { curriculum, formatReadingLabel, getProgramGroups, getReading, getTrack, getTracks, groupReadingsBySource } from '@/lib/curriculum';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

describe('curriculum (IFSTA)', () => {
  it('lists the Firefighter I and II tracks first, then the three Driver Operator tracks, grouped by program', () => {
    expect(getTracks().map((t) => t.name)).toEqual(['Firefighter I', 'Firefighter II', 'Driver Operator', 'Driver Operator Pumper', 'Driver Operator Aerial']);
    expect(getProgramGroups().map((g) => [g.program.name, g.tracks.map((t) => t.id)])).toEqual([
      ['Firefighter', ['firefighter-1', 'firefighter-2']],
      ['Driver Operator', ['driver-operator', 'driver-operator-pumper', 'driver-operator-aerial']],
    ]);
  });

  it('assigns all 16 chapters of Essentials of Fire Fighting: Firefighter 1 (8th Edition) to Firefighter I', () => {
    const source = curriculum.sources.find((s) => s.id === 'ifsta-eff1-8e');
    expect(source).toMatchObject({ title: 'Essentials of Fire Fighting: Firefighter 1', edition: '8th Edition', abbreviation: 'FF1' });
    const ch = (n: number) => `ifsta-eff1-8e-ch${String(n).padStart(2, '0')}`;
    expect(getTrack('firefighter-1')!.readingIds).toEqual(Array.from({ length: 16 }, (_, i) => ch(i + 1)));
    // Verified against the 8th Edition table of contents.
    expect(getReading(ch(1))).toMatchObject({ title: 'Introduction to the Fire Service and Firefighter Safety', pages: 'pp. 7-38' });
    expect(getReading(ch(5))).toMatchObject({ title: 'Fire Dynamics', pages: 'pp. 133-194' });
    expect(getReading(ch(16))).toMatchObject({ title: 'First Aid Provider', pages: 'pp. 801-828' });
  });

  it('assigns all 7 chapters of Essentials of Fire Fighting: Firefighter 2 (8th Edition) to Firefighter II', () => {
    const source = curriculum.sources.find((s) => s.id === 'ifsta-eff2-8e');
    expect(source).toMatchObject({ title: 'Essentials of Fire Fighting: Firefighter 2', edition: '8th Edition', abbreviation: 'FF2' });
    const ch = (n: number) => `ifsta-eff2-8e-ch${String(n).padStart(2, '0')}`;
    expect(getTrack('firefighter-2')).toMatchObject({ program: 'firefighter', readingIds: Array.from({ length: 7 }, (_, i) => ch(i + 1)) });
    // Verified against the 8th Edition table of contents.
    expect(getReading(ch(1))).toMatchObject({ title: 'Incident Scene Operations', pages: 'pp. 7-56' });
    expect(getReading(ch(4))).toMatchObject({ title: 'Foam Fire Fighting, Liquid Fires, and Gas Fires', pages: 'pp. 145-174' });
    expect(getReading(ch(7))).toMatchObject({ title: 'Community Risk Reduction', pages: 'pp. 219-270' });
  });

  it.each([
    ['driver-operator', 5],
    ['driver-operator-pumper', 16],
    ['driver-operator-aerial', 8],
  ])('%s has %i assigned readings', (trackId, count) => {
    expect(getTrack(trackId)!.readingIds).toHaveLength(count);
  });

  it('assigns the exact chapters and sections from the reading list', () => {
    const ch = (n: number) => `ifsta-paad-4e-ch${String(n).padStart(2, '0')}`;
    const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => ch(a + i));
    const cdl = ['co-cdl-2023-sec02', 'co-cdl-2023-sec05', 'co-cdl-2023-sec11m'];
    expect(getTrack('driver-operator')!.readingIds).toEqual([...range(1, 3), 'co-cdl-2023-sec02', 'co-cdl-2023-sec11m']);
    expect(getTrack('driver-operator-pumper')!.readingIds).toEqual([...range(2, 14), ...cdl]);
    expect(getTrack('driver-operator-aerial')!.readingIds).toEqual([...range(15, 19), ...cdl]);
  });

  it('uses the specified editions, CDL section names and verified IFSTA chapter titles', () => {
    expect(curriculum.sources.map((s) => s.abbreviation)).toEqual(['FF1', 'FF2', 'IFSTA', 'CDL']);
    const [ifsta, cdl] = curriculum.sources.slice(2);
    expect(ifsta).toMatchObject({ title: 'Pumping and Aerial Apparatus Driver/Operator Handbook', edition: '4th Edition' });
    expect(cdl).toMatchObject({ title: 'Commercial Driver’s License Manual', edition: '2023 Printing' });
    const titles = Object.fromEntries(curriculum.readings.filter((r) => r.sourceId === 'co-cdl-2023').map((r) => [r.unit, r.title]));
    expect(titles).toEqual({ 2: 'Driving Safely', 5: 'Air Brakes', 11: 'Vehicle Inspection Test' });
    expect(getReading('co-cdl-2023-sec11m')).toMatchObject({ unit: 11, unitSuffix: 'M' });
    expect(formatReadingLabel(getReading('co-cdl-2023-sec11m')!)).toBe('Section 11M: Vehicle Inspection Test');
    // Verified against the June 2023 printing of the CDL Manual.
    const cdlPages = Object.fromEntries(curriculum.readings.filter((r) => r.sourceId === 'co-cdl-2023').map((r) => [r.unit, r.pages]));
    expect(cdlPages).toEqual({ 2: 'pp. 16-55', 5: 'pp. 62-70', 11: 'pp. 134-146' });
    const ifstaReadings = curriculum.readings.filter((r) => r.sourceId === 'ifsta-paad-4e');
    expect(ifstaReadings).toHaveLength(19);
    // Verified against the 4th Edition table of contents.
    expect(ifstaReadings.find((r) => r.unit === 1)).toMatchObject({ title: 'General Apparatus Visual/Operational Checks', pages: 'pp. 7-50' });
    expect(ifstaReadings.find((r) => r.unit === 19)).toMatchObject({ title: 'Aerial Apparatus Strategies and Tactics', pages: 'pp. 685-720' });
    for (const r of curriculum.readings) {
      expect(r.title).toBeTruthy();
      expect(r.sections?.length).toBeGreaterThan(0);
    }
  });

  it('ships no links or study material that were not supplied, and only properly approved practice items', () => {
    expect(curriculum.readings.every((r) => r.links.length === 0 && r.studyMaterials.length === 0)).toBe(true);
    // Every approved item must carry who reviewed it and when (validated), and come from the
    // review tool rather than being hand-marked; approval moves items out of the drafts file.
    const approved = validatePracticeItems(reviewed, curriculum, 'Reviewed practice');
    expect(approved.every((i) => i.reviewStatus === 'reviewed' && i.reviewedBy && i.reviewedOn)).toBe(true);
    const draftIds = new Set([...ifstaDrafts, ...cdlDrafts, ...ff1Drafts, ...ff2Drafts].map((i) => (i as { id: string }).id));
    expect(approved.filter((i) => draftIds.has(i.id))).toEqual([]);
  });

  it('ships IFSTA practice items only as unreviewed drafts with page references', () => {
    const items = validatePracticeItems(ifstaDrafts, curriculum, 'IFSTA drafts');
    for (const item of items) {
      expect(item.reviewStatus).not.toBe('reviewed');
      expect(item.sourceRef.sourceId).toBe('ifsta-paad-4e');
      expect(item.sourceRef.pages).toMatch(/^pp?\. \d+/);
    }
  });

  it.each([
    ['Firefighter I', 'ifsta-eff1-8e', ff1Drafts, ff1DraftAids],
    ['Firefighter II', 'ifsta-eff2-8e', ff2Drafts, ff2DraftAids],
  ] as const)('ships %s drafts with page references inside each chapter, each with a memory aid', (name, sourceId, rawDrafts, draftAids) => {
    const drafts = validatePracticeItems(rawDrafts, curriculum, `${name} drafts`);
    const approved = validatePracticeItems(reviewed, curriculum, 'Reviewed practice').filter((i) => i.sourceRef.sourceId === sourceId);
    for (const item of drafts) {
      expect(item.reviewStatus).not.toBe('reviewed');
      expect(item.sourceRef.sourceId).toBe(sourceId);
    }
    const items = [...drafts, ...approved];
    for (const item of items) {
      const [first, last] = getReading(item.readingId)!.pages!.match(/(\d+)-(\d+)/)!.slice(1).map(Number);
      const page = Number(item.sourceRef.pages?.match(/^pp?\. (\d+)/)?.[1]);
      expect([item.id, page >= first && page <= last]).toEqual([item.id, true]);
    }
    const live = drafts.filter((i) => i.reviewStatus !== 'retired').map((i) => i.id).sort();
    expect(Object.keys(draftAids).sort()).toEqual(live);
  });

  it.each([
    ['Firefighter I', 'ifsta-eff1-8e', ff1Drafts, 16],
    ['Firefighter II', 'ifsta-eff2-8e', ff2Drafts, 7],
  ] as const)('has %s flashcards for every chapter', (name, sourceId, rawDrafts, chapters) => {
    const items = [...validatePracticeItems(rawDrafts, curriculum, `${name} drafts`), ...validatePracticeItems(reviewed, curriculum, 'Reviewed practice')];
    const units = new Set(items.filter((i) => i.sourceRef.sourceId === sourceId && i.kind === 'flashcard').map((i) => i.sourceRef.unit));
    expect([...units].sort((a, b) => Number(a) - Number(b))).toEqual(Array.from({ length: chapters }, (_, i) => i + 1));
  });

  it('ships CDL practice items with page references inside each section', () => {
    const drafts = validatePracticeItems(cdlDrafts, curriculum, 'CDL drafts');
    expect(drafts.every((i) => i.reviewStatus !== 'reviewed' && i.sourceRef.sourceId === 'co-cdl-2023')).toBe(true);
    const approved = validatePracticeItems(reviewed, curriculum, 'Reviewed practice').filter((i) => i.sourceRef.sourceId === 'co-cdl-2023');
    const items = [...drafts, ...approved];
    const ranges: Record<number, [number, number]> = { 2: [16, 55], 5: [62, 70], 11: [134, 146] };
    for (const unit of [2, 5, 11]) expect(items.filter((i) => i.sourceRef.unit === unit).length).toBeGreaterThanOrEqual(30);
    for (const item of items) {
      const page = Number(item.sourceRef.pages?.match(/^p\. (\d+)$/)?.[1]);
      const [first, last] = ranges[item.sourceRef.unit];
      expect([item.id, page >= first && page <= last]).toEqual([item.id, true]);
    }
  });

  it('excludes Tender everywhere in content and screens', () => {
    expect(JSON.stringify(rawCurriculum)).not.toMatch(/tender/i);
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    for (const file of walk(path.join(__dirname, '..', 'src'))) {
      expect([file, fs.readFileSync(file, 'utf8').match(/tender/i)?.[0]]).toEqual([file, undefined]);
    }
  });

  it('keeps the word Colorado out of content and screens', () => {
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    for (const file of walk(path.join(__dirname, '..', 'src'))) {
      expect([file, fs.readFileSync(file, 'utf8').match(/colorado/i)?.[0]]).toEqual([file, undefined]);
    }
  });

  it('groups readings by IFSTA then CDL Manual', () => {
    const groups = groupReadingsBySource(getTrack('driver-operator-aerial')!);
    expect(groups.map((g) => [g.source.shortName, g.readings.map((r) => r.unit)])).toEqual([
      ['IFSTA', [15, 16, 17, 18, 19]],
      ['CDL Manual', [2, 5, 11]],
    ]);
  });

  it('rejects broken curriculum data', () => {
    const bad = clone(rawCurriculum);
    bad.tracks[0].readingIds.push('ifsta-paad-4e-ch99');
    bad.readings[1].id = bad.readings[0].id;
    expect(() => validateCurriculum(bad)).toThrow(ContentValidationError);
    try {
      validateCurriculum(bad);
    } catch (e) {
      const problems = (e as ContentValidationError).problems.join('\n');
      expect(problems).toMatch(/unknown readingId ifsta-paad-4e-ch99/);
      expect(problems).toMatch(/duplicate id/);
    }
  });
});

describe('practice content validation', () => {
  it('accepts the fixtures and the production bank', () => {
    expect(validatePracticeItems(fixtures, curriculum)).toHaveLength(8);
    expect(() => validatePracticeItems(reviewed, curriculum)).not.toThrow();
  });

  it.each([
    ['unknown reading', (i: any) => (i.readingId = 'ifsta-paad-3e-ch01'), /unknown readingId/],
    ['source ref mismatch', (i: any) => (i.sourceRef.unit = 9), /sourceRef does not match/],
    ['answer not a choice', (i: any) => (i.answerId = 'z'), /answerId must match/],
    ['reviewed without reviewer', (i: any) => delete i.reviewedBy, /reviewedBy and reviewedOn/],
    ['bad review status', (i: any) => (i.reviewStatus = 'approved'), /invalid reviewStatus/],
  ])('rejects %s', (_label, mutate, message) => {
    const items = clone(fixtures);
    mutate(items[2]);
    expect(() => validatePracticeItems(items, curriculum)).toThrow(message);
  });
});
