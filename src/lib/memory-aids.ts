import ff1DraftAids from '@/content/practice/drafts/memory-aids/ifsta-eff1-8e.json';
import ff2DraftAids from '@/content/practice/drafts/memory-aids/ifsta-eff2-8e.json';
import rawMemoryAids from '@/content/practice/memory-aids.json';
import { ContentValidationError } from '@/content/schema';

/**
 * Memory aids: a short, creative way to remember each answer (a mnemonic, a picture to imagine,
 * or a quick association). They live in their own file keyed by practice item ID, so they can be
 * written and reviewed separately from the questions themselves.
 *
 * Content rule: an aid only restates the item's own answer and explanation in a memorable way.
 * It never adds a fact that the item does not already state.
 */

export const MEMORY_AID_MAX_LENGTH = 240;

export function validateMemoryAids(raw: unknown, itemIds?: ReadonlySet<string>, label = 'Memory aids'): Record<string, string> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new ContentValidationError(label, ['root must be an object keyed by practice item id']);
  }
  const problems: string[] = [];
  for (const [id, aid] of Object.entries(raw as Record<string, unknown>)) {
    if (itemIds && !itemIds.has(id)) problems.push(`${id}: no practice item has this id`);
    if (typeof aid !== 'string' || aid.trim().length === 0) problems.push(`${id}: aid must be non-empty text`);
    else if (aid.length > MEMORY_AID_MAX_LENGTH) problems.push(`${id}: aid is longer than ${MEMORY_AID_MAX_LENGTH} characters`);
  }
  if (problems.length) throw new ContentValidationError(label, problems);
  return raw as Record<string, string>;
}

/**
 * Every memory aid the app ships. The app only checks their shape; the content tests check that
 * each one belongs to an approved practice item (an aid for a retired item is simply never shown).
 */
export const memoryAids: Readonly<Record<string, string>> = validateMemoryAids(rawMemoryAids);

/**
 * Aids written for draft items. They are only used in review mode (dev builds with
 * EXPO_PUBLIC_SHOW_UNREVIEWED=1), and `npm run review -- approve` moves each one into
 * memory-aids.json together with its item.
 */
export const draftMemoryAids: Readonly<Record<string, string>> = validateMemoryAids(
  { ...ff1DraftAids, ...ff2DraftAids },
  undefined,
  'Draft memory aids',
);

const showDraftAids = typeof __DEV__ !== 'undefined' && __DEV__ && process.env.EXPO_PUBLIC_SHOW_UNREVIEWED === '1';

/** The memory aid for a practice item, if one has been written. */
export function memoryAidFor(itemId: string): string | undefined {
  if (Object.prototype.hasOwnProperty.call(memoryAids, itemId)) return memoryAids[itemId];
  if (showDraftAids && Object.prototype.hasOwnProperty.call(draftMemoryAids, itemId)) return draftMemoryAids[itemId];
  return undefined;
}
