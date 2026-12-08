/**
 * Types and validators for curriculum and practice content.
 *
 * Content lives in JSON files under src/content so that new material can be added
 * without touching screens. Everything is validated when it is loaded; invalid content
 * throws with a list of problems so it is caught in tests and during development.
 */

export type ReviewStatus = 'draft' | 'in_review' | 'reviewed' | 'retired';
export const REVIEW_STATUSES: readonly ReviewStatus[] = ['draft', 'in_review', 'reviewed', 'retired'];

export interface CurriculumVersion {
  id: string;
  organization: string;
  label: string;
}

export interface Source {
  id: string;
  shortName: string;
  title: string;
  edition: string;
  /** "Chapter" for the IFSTA handbooks, "Section" for the CDL manual. */
  unitLabel: string;
  /** Short tag for compact chips, e.g. "IFSTA", "CDL" or "FF1". */
  abbreviation: string;
}

/**
 * A family of tracks shown together on Home, e.g. "Driver Operator" (Driver Operator, Pumper,
 * Aerial) or "Firefighter" (Firefighter I, later Firefighter II). Adding a new level is a new
 * source, its readings, and one more track that names an existing program.
 */
export interface Program {
  id: string;
  name: string;
}

/** A link to material the department is authorized to share (never a scraped or guessed URL). */
export interface AuthorizedLink {
  id: string;
  label: string;
  url: string;
  authorizedBy: string;
}

/** Department-reviewed notes or summaries attached to a reading. */
export interface StudyMaterial {
  id: string;
  title: string;
  body: string;
  reviewStatus: ReviewStatus;
  reviewedBy?: string;
  reviewedOn?: string;
}

export interface Reading {
  /** Stable, edition-specific ID, e.g. "ifsta-paad-4e-ch02" or "co-cdl-2023-sec05". */
  id: string;
  sourceId: string;
  /** Chapter or section number. */
  unit: number;
  /** Letter printed after the number in the source, e.g. "M" for CDL Manual Section 11M. */
  unitSuffix?: string;
  /** Only set once verified against the source. Null means "show the number only". */
  title: string | null;
  /** Page range in the source, e.g. "pp. 8-41". Only set once verified against the source. */
  pages?: string;
  /** Section headings from the source, as navigation references only (no source text). */
  sections?: SectionRef[];
  links: AuthorizedLink[];
  studyMaterials: StudyMaterial[];
}

export interface SectionRef {
  title: string;
  /** First page of the section in the source. */
  page?: number;
}

export interface Track {
  id: string;
  /** The program this track is listed under on Home. */
  program: string;
  name: string;
  shortName: string;
  readingIds: string[];
}

export interface Curriculum {
  curriculumVersion: CurriculumVersion;
  programs: Program[];
  sources: Source[];
  readings: Reading[];
  tracks: Track[];
}

export interface SourceRef {
  sourceId: string;
  unit: number;
  /** Optional page range or locator, e.g. "pp. 41-44". */
  pages?: string;
}

interface PracticeItemBase {
  id: string;
  readingId: string;
  sourceRef: SourceRef;
  reviewStatus: ReviewStatus;
  reviewedBy?: string;
  reviewedOn?: string;
}

export interface Flashcard extends PracticeItemBase {
  kind: 'flashcard';
  front: string;
  back: string;
}

export interface Choice {
  id: string;
  text: string;
}

export interface MultipleChoiceQuestion extends PracticeItemBase {
  kind: 'multipleChoice';
  prompt: string;
  choices: Choice[];
  answerId: string;
  explanation?: string;
}

export type PracticeItem = Flashcard | MultipleChoiceQuestion;

export class ContentValidationError extends Error {
  constructor(
    public readonly label: string,
    public readonly problems: string[],
  ) {
    super(`${label} is invalid:\n- ${problems.join('\n- ')}`);
    this.name = 'ContentValidationError';
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isPositiveInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function checkId(v: unknown, where: string, problems: string[]) {
  if (!isNonEmptyString(v) || !ID_PATTERN.test(v)) {
    problems.push(`${where}: id must be lowercase kebab-case (got ${JSON.stringify(v)})`);
  }
}

function checkUnique(ids: string[], where: string, problems: string[]) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) problems.push(`${where}: duplicate id "${id}"`);
    seen.add(id);
  }
}

export function validateCurriculum(raw: unknown): Curriculum {
  const problems: string[] = [];
  if (!isObj(raw)) throw new ContentValidationError('Curriculum', ['root must be an object']);

  const version = raw.curriculumVersion;
  if (!isObj(version) || !isNonEmptyString(version.id) || !isNonEmptyString(version.label)) {
    problems.push('curriculumVersion needs id and label');
  }

  const programs = Array.isArray(raw.programs) ? raw.programs : [];
  if (programs.length === 0) problems.push('programs must be a non-empty array');
  programs.forEach((p, i) => {
    const where = `programs[${i}]`;
    if (!isObj(p)) return problems.push(`${where}: must be an object`);
    checkId(p.id, where, problems);
    if (!isNonEmptyString(p.name)) problems.push(`${where}: name is required`);
  });
  const programIds = new Set(programs.filter(isObj).map((p) => p.id as string));
  checkUnique(programs.filter(isObj).map((p) => p.id as string), 'programs', problems);

  const sources = Array.isArray(raw.sources) ? raw.sources : [];
  if (sources.length === 0) problems.push('sources must be a non-empty array');
  sources.forEach((s, i) => {
    const where = `sources[${i}]`;
    if (!isObj(s)) return problems.push(`${where}: must be an object`);
    checkId(s.id, where, problems);
    for (const key of ['shortName', 'abbreviation', 'title', 'edition', 'unitLabel']) {
      if (!isNonEmptyString(s[key])) problems.push(`${where}: ${key} is required`);
    }
  });
  const sourceIds = new Set(sources.filter(isObj).map((s) => s.id as string));
  checkUnique(sources.filter(isObj).map((s) => s.id as string), 'sources', problems);

  const readings = Array.isArray(raw.readings) ? raw.readings : [];
  readings.forEach((r, i) => {
    const where = `readings[${i}]`;
    if (!isObj(r)) return problems.push(`${where}: must be an object`);
    checkId(r.id, where, problems);
    if (!sourceIds.has(r.sourceId as string)) problems.push(`${where}: unknown sourceId ${String(r.sourceId)}`);
    if (!isPositiveInt(r.unit)) problems.push(`${where}: unit must be a positive integer`);
    if (r.unitSuffix !== undefined && (typeof r.unitSuffix !== 'string' || !/^[A-Z]$/.test(r.unitSuffix))) {
      problems.push(`${where}: unitSuffix must be one capital letter`);
    }
    if (r.title !== null && !isNonEmptyString(r.title)) problems.push(`${where}: title must be null or text`);
    if (r.pages !== undefined && !isNonEmptyString(r.pages)) problems.push(`${where}: pages must be text when present`);
    if (r.sections !== undefined) {
      if (!Array.isArray(r.sections)) problems.push(`${where}: sections must be an array`);
      else
        r.sections.forEach((sec, j) => {
          if (!isObj(sec) || !isNonEmptyString(sec.title)) problems.push(`${where}.sections[${j}]: title is required`);
          else if (sec.page !== undefined && !isPositiveInt(sec.page)) problems.push(`${where}.sections[${j}]: page must be a positive integer`);
        });
    }
    if (!Array.isArray(r.links)) problems.push(`${where}: links must be an array`);
    else
      r.links.forEach((l, j) => {
        if (!isObj(l) || !isNonEmptyString(l.id) || !isNonEmptyString(l.label) || !isNonEmptyString(l.authorizedBy)) {
          problems.push(`${where}.links[${j}]: id, label and authorizedBy are required`);
        } else if (typeof l.url !== 'string' || !/^https:\/\//.test(l.url)) {
          problems.push(`${where}.links[${j}]: url must use HTTPS`);
        }
      });
    if (!Array.isArray(r.studyMaterials)) problems.push(`${where}: studyMaterials must be an array`);
    else
      r.studyMaterials.forEach((m, j) => {
        if (!isObj(m) || !isNonEmptyString(m.id) || !isNonEmptyString(m.title) || !isNonEmptyString(m.body)) {
          problems.push(`${where}.studyMaterials[${j}]: id, title and body are required`);
        } else if (!REVIEW_STATUSES.includes(m.reviewStatus as ReviewStatus)) {
          problems.push(`${where}.studyMaterials[${j}]: invalid reviewStatus`);
        }
      });
  });
  const readingObjs = readings.filter(isObj);
  checkUnique(readingObjs.map((r) => r.id as string), 'readings', problems);
  const sourceUnitKeys = readingObjs.map((r) => `${String(r.sourceId)}#${String(r.unit)}${String(r.unitSuffix ?? '')}`);
  checkUnique(sourceUnitKeys, 'readings (source + unit)', problems);
  const readingIds = new Set(readingObjs.map((r) => r.id as string));

  const tracks = Array.isArray(raw.tracks) ? raw.tracks : [];
  if (tracks.length === 0) problems.push('tracks must be a non-empty array');
  tracks.forEach((t, i) => {
    const where = `tracks[${i}]`;
    if (!isObj(t)) return problems.push(`${where}: must be an object`);
    checkId(t.id, where, problems);
    if (!isNonEmptyString(t.name) || !isNonEmptyString(t.shortName)) problems.push(`${where}: name and shortName are required`);
    if (!programIds.has(t.program as string)) problems.push(`${where}: unknown program ${String(t.program)}`);
    if (!Array.isArray(t.readingIds) || t.readingIds.length === 0) {
      problems.push(`${where}: readingIds must be a non-empty array`);
    } else {
      t.readingIds.forEach((id) => {
        if (!readingIds.has(id as string)) problems.push(`${where}: unknown readingId ${String(id)}`);
      });
      checkUnique(t.readingIds as string[], `${where}.readingIds`, problems);
    }
  });
  checkUnique(tracks.filter(isObj).map((t) => t.id as string), 'tracks', problems);

  if (problems.length) throw new ContentValidationError('Curriculum', problems);
  return raw as unknown as Curriculum;
}

export function validatePracticeItems(raw: unknown, curriculum: Curriculum, label = 'Practice content'): PracticeItem[] {
  const problems: string[] = [];
  if (!Array.isArray(raw)) throw new ContentValidationError(label, ['root must be an array']);
  const readingsById = new Map(curriculum.readings.map((r) => [r.id, r]));

  raw.forEach((item, i) => {
    const where = `items[${i}]`;
    if (!isObj(item)) return problems.push(`${where}: must be an object`);
    checkId(item.id, where, problems);
    const reading = readingsById.get(item.readingId as string);
    if (!reading) problems.push(`${where}: unknown readingId ${String(item.readingId)}`);
    if (!REVIEW_STATUSES.includes(item.reviewStatus as ReviewStatus)) problems.push(`${where}: invalid reviewStatus`);
    if (item.reviewStatus === 'reviewed' && (!isNonEmptyString(item.reviewedBy) || !isNonEmptyString(item.reviewedOn))) {
      problems.push(`${where}: reviewed items need reviewedBy and reviewedOn`);
    }
    const ref = item.sourceRef;
    if (!isObj(ref) || !isNonEmptyString(ref.sourceId) || !isPositiveInt(ref.unit)) {
      problems.push(`${where}: sourceRef needs sourceId and unit`);
    } else if (reading && (ref.sourceId !== reading.sourceId || ref.unit !== reading.unit)) {
      problems.push(`${where}: sourceRef does not match reading ${reading.id}`);
    }
    if (item.kind === 'flashcard') {
      if (!isNonEmptyString(item.front) || !isNonEmptyString(item.back)) problems.push(`${where}: flashcards need front and back`);
    } else if (item.kind === 'multipleChoice') {
      if (!isNonEmptyString(item.prompt)) problems.push(`${where}: prompt is required`);
      const choices = Array.isArray(item.choices) ? item.choices : [];
      if (choices.length < 2) problems.push(`${where}: at least two choices are required`);
      const choiceIds = choices.filter(isObj).map((c) => c.id as string);
      choices.forEach((c, j) => {
        if (!isObj(c) || !isNonEmptyString(c.id) || !isNonEmptyString(c.text)) problems.push(`${where}.choices[${j}]: id and text are required`);
      });
      checkUnique(choiceIds, `${where}.choices`, problems);
      if (!choiceIds.includes(item.answerId as string)) problems.push(`${where}: answerId must match a choice id`);
      if (item.explanation !== undefined && !isNonEmptyString(item.explanation)) problems.push(`${where}: explanation must be text when present`);
    } else {
      problems.push(`${where}: kind must be "flashcard" or "multipleChoice"`);
    }
  });
  checkUnique(raw.filter(isObj).map((x) => x.id as string), 'items', problems);

  if (problems.length) throw new ContentValidationError(label, problems);
  return raw as PracticeItem[];
}
