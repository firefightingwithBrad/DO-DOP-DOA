/**
 * What is free and what each in-app purchase unlocks.
 *
 * Free: chapter 1 of every book, on the Study and Practice tabs.
 * Paid (one-time, non-consumable in-app purchases, priced in App Store Connect / Play Console):
 *  - Firefighter I & II: every Firefighter I and Firefighter II chapter.
 *  - Driver Operator: the Driver Operator, Pumper and Aerial tracks, including their CDL Manual sections.
 *  - Everything: both of the above.
 * Go Mode needs at least one unlock, and then plays only content that is unlocked.
 *
 * The product IDs below must match the IDs created in App Store Connect and Play Console exactly.
 * They can never be reused or renamed once created in the stores, so don't change them.
 */
import type { PracticeItem, Reading } from '@/content/schema';
import { curriculum } from '@/lib/curriculum';

export type ProductId = 'firefighter_unlock' | 'driver_operator_unlock' | 'everything_unlock';

export interface UnlockProduct {
  id: ProductId;
  name: string;
  /** One line shown under the name on the unlock screen. */
  summary: string;
  /** Program ids (curriculum.programs) this purchase opens. */
  programs: string[];
}

export const UNLOCK_PRODUCTS: readonly UnlockProduct[] = [
  {
    id: 'everything_unlock',
    name: 'Everything',
    summary: 'Firefighter I & II plus Driver Operator, Pumper and Aerial, and Go Mode.',
    programs: ['firefighter', 'driver-operator'],
  },
  {
    id: 'firefighter_unlock',
    name: 'Firefighter I & II',
    summary: 'Every chapter of both Firefighter books, plus Go Mode.',
    programs: ['firefighter'],
  },
  {
    id: 'driver_operator_unlock',
    name: 'Driver Operator',
    summary: 'Driver Operator, Pumper and Aerial, with their CDL Manual sections, plus Go Mode.',
    programs: ['driver-operator'],
  },
];

export const PRODUCT_IDS: ProductId[] = UNLOCK_PRODUCTS.map((p) => p.id);

export function isProductId(id: string): id is ProductId {
  return (PRODUCT_IDS as string[]).includes(id);
}

export function getUnlockProduct(id: ProductId): UnlockProduct {
  return UNLOCK_PRODUCTS.find((p) => p.id === id)!;
}

/** Chapter 1 of every book. (The CDL Manual has no Section 1 on the reading list, so it has no free section.) */
export const FREE_READING_IDS: ReadonlySet<string> = new Set(curriculum.readings.filter((r) => r.unit === 1).map((r) => r.id));

/** Programs whose tracks assign this reading. CDL sections belong to Driver Operator. */
export function programsForReading(readingId: string): string[] {
  return [...new Set(curriculum.tracks.filter((t) => t.readingIds.includes(readingId)).map((t) => t.program))];
}

export function unlockedPrograms(owned: ReadonlySet<string>): Set<string> {
  const programs = new Set<string>();
  for (const p of UNLOCK_PRODUCTS) if (owned.has(p.id)) p.programs.forEach((id) => programs.add(id));
  return programs;
}

export function hasAnyUnlock(owned: ReadonlySet<string>): boolean {
  return UNLOCK_PRODUCTS.some((p) => owned.has(p.id));
}

export function canOpenReading(readingId: string, owned: ReadonlySet<string>): boolean {
  if (FREE_READING_IDS.has(readingId)) return true;
  const programs = unlockedPrograms(owned);
  return programsForReading(readingId).some((p) => programs.has(p));
}

/** The smallest purchase that opens this reading, to highlight on the unlock screen. */
export function productForReading(reading: Pick<Reading, 'id'>): ProductId {
  const programs = programsForReading(reading.id);
  if (programs.includes('driver-operator')) return 'driver_operator_unlock';
  if (programs.includes('firefighter')) return 'firefighter_unlock';
  return 'everything_unlock';
}

export function productForProgram(programId: string): ProductId {
  return programId === 'driver-operator' ? 'driver_operator_unlock' : programId === 'firefighter' ? 'firefighter_unlock' : 'everything_unlock';
}

export function accessibleItems(items: readonly PracticeItem[], owned: ReadonlySet<string>): PracticeItem[] {
  return items.filter((i) => canOpenReading(i.readingId, owned));
}

/** Dev builds only: EXPO_PUBLIC_UNLOCK_ALL=1 opens everything, for screenshots and content review. */
export function devUnlockAll(): boolean {
  const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
  return isDev && process.env.EXPO_PUBLIC_UNLOCK_ALL === '1';
}
