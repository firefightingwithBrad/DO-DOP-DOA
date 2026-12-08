import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PracticeItem } from '@/content/schema';
import { getReading, getSource, unitNumber } from '@/lib/curriculum';
import { memoryAidFor } from '@/lib/memory-aids';
import { nowIso, useStudy } from '@/state/StudyProvider';
import { Icon } from '@/ui/components';
import { colors, radius, spacing } from '@/ui/theme';

export function sourceRefLabel(item: PracticeItem): string {
  const source = getSource(item.sourceRef.sourceId);
  const reading = getReading(item.readingId);
  const unit = reading ? unitNumber(reading) : String(item.sourceRef.unit);
  const base = `${source?.shortName ?? item.sourceRef.sourceId} ${source?.unitLabel ?? ''} ${unit}`.replace(/\s+/g, ' ');
  const label = item.sourceRef.pages ? `${base} · ${item.sourceRef.pages}` : base;
  // Only visible in review mode (dev builds); production never loads unreviewed items.
  return item.reviewStatus === 'reviewed' ? label : `${label} · DRAFT, not yet reviewed`;
}

export function BookmarkButton({ itemId }: { itemId: string }) {
  const { state, dispatch } = useStudy();
  const saved = !!state.bookmarks[itemId];
  return (
    <Pressable
      testID="bookmark-toggle"
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={saved ? 'Remove bookmark' : 'Bookmark this item'}
      hitSlop={8}
      onPress={() => dispatch({ type: 'toggleBookmark', itemId, at: nowIso() })}
      style={({ pressed }) => [styles.bookmark, pressed && { opacity: 0.7 }]}>
      <Icon
        name={saved ? { ios: 'bookmark.fill', android: 'bookmark', web: 'bookmark' } : { ios: 'bookmark', android: 'bookmark_border', web: 'bookmark_border' }}
        color={colors.gold}
        size={22}
      />
      <Text style={styles.bookmarkLabel}>{saved ? 'Saved' : 'Save'}</Text>
    </Pressable>
  );
}

/** "Remember it" box: a mnemonic, picture or association for the item's answer, when one exists. */
export function MemoryAid({ itemId }: { itemId: string }) {
  const aid = memoryAidFor(itemId);
  if (!aid) return null;
  return (
    <View testID="memory-aid" style={styles.aid} accessible accessibilityLabel={`Memory aid: ${aid}`}>
      <View style={styles.aidHeader}>
        <Icon name={{ ios: 'lightbulb.fill', android: 'lightbulb', web: 'lightbulb' }} size={16} color={colors.gold} />
        <Text style={styles.aidLabel}>Remember it</Text>
      </View>
      <Text style={styles.aidText}>{aid}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bookmark: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 44, paddingHorizontal: spacing.xs },
  bookmarkLabel: { color: colors.gold, fontWeight: '700', fontSize: 14 },
  aid: { backgroundColor: colors.goldDeep, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  aidHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  aidLabel: { color: colors.gold, fontWeight: '800', fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' },
  aidText: { color: colors.text, fontSize: 16, lineHeight: 22 },
});
