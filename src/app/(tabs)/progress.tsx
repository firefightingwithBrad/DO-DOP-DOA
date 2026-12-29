import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getBookProgress, getOverallProgress, groupBooksByProgram, type BookProgress, type ChapterProgress } from '@/lib/chapter-progress';
import { formatReadingLabel } from '@/lib/curriculum';
import { practiceItems } from '@/lib/practice';
import { useStudy } from '@/state/StudyProvider';
import { Body, Card, Eyebrow, Heading, Icon, ProgressBar, Screen, SectionHeader, shared } from '@/ui/components';
import { colors, fonts, radius, spacing } from '@/ui/theme';

/** 1059 -> "1,059" without relying on Intl, which varies between native engines. */
const formatCount = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

function scoreColor(percent: number | null): string {
  if (percent === null) return colors.textFaint;
  if (percent >= 80) return colors.success;
  if (percent >= 70) return colors.gold;
  return colors.redText;
}

function Score({ percent, testID }: { percent: number | null; testID?: string }) {
  return (
    <Text style={[styles.score, { color: scoreColor(percent) }]} testID={testID}>
      {percent === null ? '–' : `${percent}%`}
    </Text>
  );
}

function ChapterRow({ chapter, sourceName }: { chapter: ChapterProgress; sourceName: string }) {
  const label = formatReadingLabel(chapter.reading);
  const practiced = chapter.questions
    ? `${chapter.practiced} of ${chapter.questions} questions practiced`
    : 'No practice questions yet';
  const scoreText = chapter.scorePercent === null ? 'no score yet' : `scoring ${chapter.scorePercent}%`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${sourceName} ${label}. ${chapter.read ? 'Read' : 'Not read'}. ${practiced}, ${scoreText}`}
      testID={`chapter-progress-${chapter.reading.id}`}
      onPress={() => router.push({ pathname: '/reading/[readingId]', params: { readingId: chapter.reading.id } })}
      style={({ pressed }) => [styles.chapter, pressed && { opacity: 0.7 }]}>
      <View style={styles.chapterTop}>
        <View style={[styles.readDot, chapter.read && styles.readDotDone]}>
          {chapter.read ? <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={12} color={colors.background} /> : null}
        </View>
        <Text style={styles.chapterTitle} numberOfLines={2}>
          {label}
        </Text>
        <Score percent={chapter.scorePercent} />
      </View>
      <View style={styles.chapterBottom}>
        <View style={{ flex: 1 }}>
          <ProgressBar percent={chapter.coveragePercent} color={chapter.coveragePercent === 100 ? colors.success : colors.red} />
        </View>
        <Text style={styles.count}>{chapter.questions ? `${chapter.practiced}/${chapter.questions}` : '–'}</Text>
      </View>
    </Pressable>
  );
}

function BookCard({ book, open, onToggle }: { book: BookProgress; open: boolean; onToggle: () => void }) {
  const unit = book.source.unitLabel.toLowerCase();
  return (
    <View
      style={[styles.card, book.scorePercent !== null && { borderLeftWidth: 4, borderLeftColor: scoreColor(book.scorePercent) }]}
      testID={`book-progress-${book.source.id}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${book.source.shortName}. ${book.readCount} of ${book.chapters.length} ${unit}s read. ${book.coveragePercent}% of questions practiced. ${
          book.scorePercent === null ? 'No score yet' : `Scoring ${book.scorePercent}%`
        }`}
        onPress={onToggle}
        style={({ pressed }) => [styles.bookHeader, pressed && { opacity: 0.75 }]}>
        <View style={[shared.row, { justifyContent: 'space-between' }]}>
          <Heading size="sm" style={{ flex: 1 }}>
            {book.source.shortName}
          </Heading>
          <Score percent={book.scorePercent} testID={`book-score-${book.source.id}`} />
          <Icon
            name={open ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
            color={colors.textFaint}
          />
        </View>
        <Body muted style={shared.small} numberOfLines={1}>
          {book.source.title}
        </Body>
        <ProgressBar percent={book.coveragePercent} label={`${book.source.shortName} questions practiced`} color={book.coveragePercent === 100 ? colors.success : colors.red} />
        <View style={[shared.row, { justifyContent: 'space-between' }]}>
          <Body style={[shared.small, { flex: 1 }]} testID={`book-summary-${book.source.id}`}>
            {book.readCount} of {book.chapters.length} {unit}s read · {formatCount(book.practiced)} of {formatCount(book.questions)} questions
          </Body>
          <Body style={[shared.small, { color: colors.gold, fontWeight: '700' }]}>{book.coveragePercent}%</Body>
        </View>
      </Pressable>
      {open ? (
        <View style={styles.chapters}>
          {book.chapters.map((chapter) => (
            <ChapterRow key={chapter.reading.id} chapter={chapter} sourceName={book.source.shortName} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default function ProgressScreen() {
  const { state, completed } = useStudy();
  const books = useMemo(() => getBookProgress(practiceItems, state.questionStats, completed), [state.questionStats, completed]);
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const overall = getOverallProgress(books);
  const groups = groupBooksByProgram(books);
  // Reviewed or heard, not answered, so shown apart from the score.
  const cardsReviewed = practiceItems.filter((i) => state.cardsReviewed[i.id]).length;
  const heard = practiceItems.filter((i) => state.goModeHeard[i.id]).length;
  const extras = [
    cardsReviewed ? `${formatCount(cardsReviewed)} flashcard${cardsReviewed === 1 ? '' : 's'} reviewed` : '',
    heard ? `${formatCount(heard)} heard in Go Mode` : '',
  ].filter(Boolean);

  return (
    <Screen>
      <View style={shared.gapSm}>
        <Eyebrow>Your progress</Eyebrow>
        <Heading size="xl">By chapter</Heading>
        <Body muted>See how much of each book you’ve covered and how you’re scoring.</Body>
      </View>

      <Card accent={colors.gold}>
        <Eyebrow>Overall</Eyebrow>
        <View style={[shared.row, { justifyContent: 'space-between', alignItems: 'flex-end' }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Body style={{ fontWeight: '700' }} testID="overall-practiced">
              {formatCount(overall.practiced)} of {formatCount(overall.questions)} questions practiced
            </Body>
            <Body muted style={shared.small}>
              {overall.readCount} of {overall.chapters} chapters read
            </Body>
            {extras.length ? (
              <Body muted style={shared.small} testID="overall-extras">
                {extras.join(' · ')}
              </Body>
            ) : null}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.bigScore, { color: scoreColor(overall.scorePercent) }]} testID="overall-score">
              {overall.scorePercent === null ? '–' : `${overall.scorePercent}%`}
            </Text>
            <Text style={styles.scoreLabel}>Score</Text>
          </View>
        </View>
        <ProgressBar percent={overall.coveragePercent} label="Questions practiced overall" color={colors.red} />
        <View style={styles.legend}>
          <LegendDot color={colors.success} label="80%+" />
          <LegendDot color={colors.gold} label="70–79%" />
          <LegendDot color={colors.redText} label="Under 70%" />
        </View>
      </Card>

      {groups.map((group) => (
        <View key={group.program.id} style={shared.gapMd} testID={`progress-program-${group.program.id}`}>
          <SectionHeader title={group.program.name} />
          {group.books.map((book) => (
            <BookCard key={book.source.id} book={book} open={openIds.has(book.source.id)} onToggle={() => toggle(book.source.id)} />
          ))}
        </View>
      ))}
    </Screen>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  bigScore: { fontFamily: fonts.heading, fontSize: 34, lineHeight: 38 },
  scoreLabel: { color: colors.textFaint, fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  bookHeader: { padding: spacing.lg, gap: spacing.sm },
  score: { fontSize: 16, fontWeight: '700', minWidth: 44, textAlign: 'right' },
  chapters: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: spacing.xs },
  chapter: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm + 2, gap: 6, minHeight: 56 },
  chapterTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chapterTitle: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  chapterBottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: 26 },
  count: { color: colors.textFaint, fontSize: 12, fontWeight: '600', minWidth: 44, textAlign: 'right' },
  readDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.textFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readDotDone: { backgroundColor: colors.success, borderColor: colors.success },
});
