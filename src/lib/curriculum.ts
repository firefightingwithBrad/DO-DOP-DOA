import rawCurriculum from '@/content/curriculum.json';
import { validateCurriculum, type Curriculum, type Program, type Reading, type Source, type Track } from '@/content/schema';

export const curriculum: Curriculum = validateCurriculum(rawCurriculum);

const readingsById = new Map(curriculum.readings.map((r) => [r.id, r]));
const sourcesById = new Map(curriculum.sources.map((s) => [s.id, s]));

export function getTracks(c: Curriculum = curriculum): Track[] {
  return c.tracks;
}

export interface ProgramGroup {
  program: Program;
  tracks: Track[];
}

/** Tracks grouped under their program (Driver Operator, Firefighter), in curriculum order. */
export function getProgramGroups(c: Curriculum = curriculum): ProgramGroup[] {
  return c.programs
    .map((program) => ({ program, tracks: c.tracks.filter((t) => t.program === program.id) }))
    .filter((g) => g.tracks.length > 0);
}

export function getTrack(trackId: string, c: Curriculum = curriculum): Track | undefined {
  return c.tracks.find((t) => t.id === trackId);
}

export function getReading(readingId: string): Reading | undefined {
  return readingsById.get(readingId);
}

export function getSource(sourceId: string): Source | undefined {
  return sourcesById.get(sourceId);
}

export function getTrackReadings(track: Track): Reading[] {
  return track.readingIds.map((id) => readingsById.get(id)).filter((r): r is Reading => !!r);
}

/** Tracks that assign this exact reading (same source, edition and chapter/section). */
export function getTracksForReading(readingId: string, c: Curriculum = curriculum): Track[] {
  return c.tracks.filter((t) => t.readingIds.includes(readingId));
}

export interface ReadingGroup {
  source: Source;
  readings: Reading[];
}

/** Groups a track's readings by source, keeping source order from the curriculum file. */
export function groupReadingsBySource(track: Track, c: Curriculum = curriculum): ReadingGroup[] {
  const readings = getTrackReadings(track);
  return c.sources
    .map((source) => ({
      source,
      readings: readings.filter((r) => r.sourceId === source.id).sort((a, b) => a.unit - b.unit),
    }))
    .filter((g) => g.readings.length > 0);
}

export interface TrackProgress {
  completed: number;
  total: number;
  /** 0-100, rounded down so a track only shows 100% when every reading is done. */
  percent: number;
}

export function getTrackProgress(track: Track, completedIds: ReadonlySet<string>): TrackProgress {
  const total = track.readingIds.length;
  const completed = track.readingIds.filter((id) => completedIds.has(id)).length;
  return { completed, total, percent: total === 0 ? 0 : Math.floor((completed / total) * 100) };
}

/** First unread reading in display order (sources in curriculum order, then by number). */
export function getNextUnread(track: Track, completedIds: ReadonlySet<string>): Reading | undefined {
  for (const group of groupReadingsBySource(track)) {
    const next = group.readings.find((r) => !completedIds.has(r.id));
    if (next) return next;
  }
  return undefined;
}

/** The unit as printed in the source: "5", or "11M" for CDL Manual Section 11M. */
export function unitNumber(reading: Pick<Reading, 'unit' | 'unitSuffix'>): string {
  return `${reading.unit}${reading.unitSuffix ?? ''}`;
}

/** "Chapter 4" or "Section 5: Air Brakes". Chapter titles are shown only once verified. */
export function formatReadingLabel(reading: Reading): string {
  const source = getSource(reading.sourceId);
  const base = `${source?.unitLabel ?? 'Unit'} ${unitNumber(reading)}`;
  return reading.title ? `${base}: ${reading.title}` : base;
}

export function formatSourceLine(source: Source): string {
  return `${source.title}, ${source.edition}`;
}
