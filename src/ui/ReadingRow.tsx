import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Reading } from '@/content/schema';
import { FREE_READING_IDS, productForReading } from '@/lib/access';
import { formatReadingLabel, getSource } from '@/lib/curriculum';
import { useAccess } from '@/state/AccessProvider';
import { nowIso, useStudy } from '@/state/StudyProvider';
import { Icon, Tag } from '@/ui/components';
import { colors, radius, spacing } from '@/ui/theme';

export function ReadingRow({ reading, trackId, isNext }: { reading: Reading; trackId?: string; isNext?: boolean }) {
  const { completed, dispatch } = useStudy();
  const { canOpen, hasAnyUnlock } = useAccess();
  const locked = !canOpen(reading.id);
  const done = completed.has(reading.id);
  const source = getSource(reading.sourceId);
  const label = formatReadingLabel(reading);

  return (
    <View style={[styles.row, isNext && styles.rowNext]} testID={`reading-row-${reading.id}`}>
      {locked ? (
        <View style={[styles.check, styles.checkLocked]} testID={`locked-${reading.id}`}>
          <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={16} color={colors.textFaint} />
        </View>
      ) : (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={`Mark ${source?.shortName} ${label} ${done ? 'unread' : 'complete'}`}
          testID={`toggle-${reading.id}`}
          hitSlop={8}
          onPress={() => dispatch({ type: 'setReadingComplete', readingId: reading.id, complete: !done, at: nowIso() })}
          style={({ pressed }) => [styles.check, done && styles.checkDone, pressed && { opacity: 0.7 }]}>
          {done ? <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={20} color={colors.background} /> : null}
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={locked ? `Unlock ${source?.shortName} ${label}` : `Open ${source?.shortName} ${label}`}
        onPress={() =>
          locked
            ? router.push({ pathname: '/unlock', params: { product: productForReading(reading) } })
            : router.push({ pathname: '/reading/[readingId]', params: { readingId: reading.id, trackId: trackId ?? '' } })
        }
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.title, (done || locked) && styles.titleDone]}>{label}</Text>
          <View style={styles.meta}>
            {isNext ? <Tag label="Next up" tone="gold" /> : null}
            {done ? <Tag label="Complete" tone="success" /> : null}
            {!hasAnyUnlock && FREE_READING_IDS.has(reading.id) ? <Tag label="Free" tone="gold" /> : null}
          </View>
        </View>
        <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} color={colors.textFaint} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    minHeight: 56,
  },
  rowNext: { backgroundColor: colors.goldDeep },
  check: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkLocked: { borderColor: colors.border },
  checkDone: { backgroundColor: colors.success, borderColor: colors.success },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  title: { color: colors.text, fontSize: 16, fontWeight: '600' },
  titleDone: { color: colors.textMuted },
  meta: { flexDirection: 'row', gap: spacing.xs },
});
