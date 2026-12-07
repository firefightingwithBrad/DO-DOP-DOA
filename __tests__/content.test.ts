import fs from 'node:fs';
import path from 'node:path';

import rawCurriculum from '@/content/curriculum.json';
import fixtures from '@/content/practice/__fixtures__/practice-fixtures.json';
import reviewed from '@/content/practice/reviewed.json';
import { ContentValidationError, validateCurriculum, validatePracticeItems } from '@/content/schema';
import { curriculum, getTrack, getTracks, groupReadingsBySource } from '@/lib/curriculum';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

describe('curriculum (CBFPD July 2026)', () => {
  it('has exactly the three Driver Operator tracks', () => {
    expect(getTracks().map((t) => t.name)).toEqual(['Driver Operator', 'Driver Operator Pumper', 'Driver Operator Aerial']);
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
    const cdl = ['co-cdl-2023-sec02', 'co-cdl-2023-sec05', 'co-cdl-2023-sec11'];
    expect(getTrack('driver-operator')!.readingIds).toEqual([...range(1, 3), 'co-cdl-2023-sec02', 'co-cdl-2023-sec11']);
    expect(getTrack('driver-operator-pumper')!.readingIds).toEqual([...range(2, 14), ...cdl]);
    expect(getTrack('driver-operator-aerial')!.readingIds).toEqual([...range(15, 19), ...cdl]);
  });

  it('uses the specified editions and CDL section names, with no invented chapter titles', () => {
    const [ifsta, cdl] = curriculum.sources;
    expect(ifsta).toMatchObject({ title: 'Pumping and Aerial Apparatus Driver/Operator Handbook', edition: '4th Edition' });
    expect(cdl).toMatchObject({ title: 'Colorado Commercial Driver’s License Manual', edition: '2023 Printing' });
    const titles = Object.fromEntries(curriculum.readings.filter((r) => r.sourceId === 'co-cdl-2023').map((r) => [r.unit, r.title]));
    expect(titles).toEqual({ 2: 'Driver Safety', 5: 'Air Brakes', 11: 'Vehicle Inspection Test' });
    expect(curriculum.readings.filter((r) => r.sourceId === 'ifsta-paad-4e').every((r) => r.title === null)).toBe(true);
  });

  it('ships no links, study material or practice items that were not supplied', () => {
    expect(curriculum.readings.every((r) => r.links.length === 0 && r.studyMaterials.length === 0)).toBe(true);
    expect(reviewed).toEqual([]);
  });

  it('excludes Tender everywhere in content and screens', () => {
    expect(JSON.stringify(rawCurriculum)).not.toMatch(/tender/i);
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    for (const file of walk(path.join(__dirname, '..', 'src'))) {
      expect([file, fs.readFileSync(file, 'utf8').match(/tender/i)?.[0]]).toEqual([file, undefined]);
    }
  });

  it('groups readings by IFSTA then Colorado CDL Manual', () => {
    const groups = groupReadingsBySource(getTrack('driver-operator-aerial')!);
    expect(groups.map((g) => [g.source.shortName, g.readings.map((r) => r.unit)])).toEqual([
      ['IFSTA', [15, 16, 17, 18, 19]],
      ['Colorado CDL Manual', [2, 5, 11]],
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
    expect(validatePracticeItems(reviewed, curriculum)).toHaveLength(0);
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
