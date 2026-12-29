import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { productForProgram, productForReading } from '@/lib/access';
import { formatReadingLabel, getReading, getSource, getTrack, getTrackReadings, getTracks, unitNumber } from '@/lib/curriculum';
import { describeFilter, filterPracticeItems, itemsForMode, practiceItems, type PracticeFilter, type PracticeMode } from '@/lib/practice';
import { buildSession } from '@/lib/session';
import { findWeakSpots } from '@/lib/weak-spots';
import { useAccess } from '@/state/AccessProvider';
import { nowIso, useStudy } from '@/state/StudyProvider';
import { Body, Button, Card, Chip, EmptyState, Eyebrow, Heading, PressableCard, Screen, SectionHeader, shared } from '@/ui/components';
import { colors } from '@/ui/theme';

export default function PracticeScreen() {
  const params = useLocalSearchParams<{ trackId?: string; readingId?: string }>();
  const { state, dispatch } = useStudy();
  const { canOpen, filterItems } = useAccess();
  // Only practice from readings this person can open (chapter 1 of every book is free).
  const bank = filterItems(practiceItems);
  const bookmarks = new Set(Object.keys(state.bookmarks));

  const initialTrack = params.trackId && getTrack(params.trackId) ? params.trackId : undefined;
  const initialReading = params.readingId && getReading(params.readingId) ? params.readingId : undefined;
  const [trackId, setTrackId] = useState<string | undefined>(initialTrack);
  const [readingId, setReadingId] = useState<string | undefined>(initialReading);
  const [paramKey, setParamKey] = useState(`${params.trackId}|${params.readingId}`);

  // Re-apply filters when the screen is opened again with new params (e.g. from a track page).
  const incomingKey = `${params.trackId}|${params.readingId}`;
  if (incomingKey !== paramKey) {
    setParamKey(incomingKey);
    setTrackId(initialTrack);
    setReadingId(initialReading);
  }

  const track = trackId ? getTrack(trackId) : undefined;
  const filter: PracticeFilter = { trackId, readingId };
  const matching = filterPracticeItems(bank, filter);
  const lockedCount = filterPracticeItems(practiceItems, filter).length - matching.length;
  const cardCount = itemsForMode(matching, 'flashcards').length;
  const questionCount = itemsForMode(matching, 'quiz').length;

  const bookmarkedItems = filterPracticeItems(bank, { bookmarkedOnly: true }, bookmarks);
  const bookmarkedCards = itemsForMode(bookmarkedItems, 'flashcards').length;
  const bookmarkedQuestions = itemsForMode(bookmarkedItems, 'quiz').length;

  const weakSpots = findWeakSpots(bank, state.questionStats, filter);

  const startWeakSpots = () => {
    const at = nowIso();
    const session = buildSession(weakSpots.map((w) => w.item), 'quiz', {}, bookmarks, at);
    if (!session) return;
    dispatch({ type: 'startSession', session: { ...session, filter: { ...filter, weakSpots: true } }, at });
    router.push('/session/quiz');
  };

  const start = (mode: PracticeMode, f: PracticeFilter) => {
    const at = nowIso();
    const session = buildSession(bank, mode, f, bookmarks, at);
    if (!session) return;
    dispatch({ type: 'startSession', session, at });
    router.push(mode === 'quiz' ? '/session/quiz' : '/session/flashcards');
  };

  const readingChoices = track ? getTrackReadings(track) : [];
  const unlockProduct = readingId && getReading(readingId) ? productForReading(getReading(readingId)!) : track ? productForProgram(track.program) : undefined;
  const openUnlock = () => router.push({ pathname: '/unlock', params: unlockProduct ? { product: unlockProduct } : {} });

  return (
    <Screen>
      <View style={shared.gapSm}>
        <Eyebrow>Practice</Eyebrow>
        <Heading size="xl">Flashcards & quizzes</Heading>
        <Body muted>Only department-reviewed items appear here.</Body>
      </View>

      <View style={shared.gapSm}>
        <SectionHeader title="Track" />
        <View style={shared.wrap}>
          <Chip label="All tracks" selected={!trackId} onPress={() => { setTrackId(undefined); setReadingId(undefined); }} />
          {getTracks().map((t) => (
            <Chip
              key={t.id}
              label={t.shortName}
              selected={trackId === t.id}
              onPress={() => {
                setTrackId(t.id);
                if (readingId && !t.readingIds.includes(readingId)) setReadingId(undefined);
              }}
            />
          ))}
        </View>
      </View>

      {track || readingId ? (
        <View style={shared.gapSm}>
          <SectionHeader title="Reading" />
          <View style={shared.wrap}>
            <Chip label="All readings" selected={!readingId} onPress={() => setReadingId(undefined)} />
            {(readingChoices.length ? readingChoices : readingId ? [getReading(readingId)!] : []).map((r) => {
              const s = getSource(r.sourceId);
              const open = canOpen(r.id);
              const chipLabel = `${s?.abbreviation ?? ''} ${s?.unitLabel === 'Chapter' ? 'Ch.' : 'Sec.'} ${unitNumber(r)}`.trim();
              return (
                <Chip
                  key={r.id}
                  label={open ? chipLabel : `${chipLabel} \u{1F512}`}
                  selected={readingId === r.id}
                  onPress={() =>
                    open ? setReadingId(r.id) : router.push({ pathname: '/unlock', params: { product: productForReading(r) } })
                  }
                />
              );
            })}
          </View>
        </View>
      ) : null}

      {matching.length === 0 && lockedCount > 0 ? (
        <Card accent={colors.red}>
          <Eyebrow color={colors.redText}>Locked</Eyebrow>
          <Body testID="practice-locked">
            {lockedCount} practice item{lockedCount === 1 ? '' : 's'} for {describeFilter(filter)} unlock with a one-time purchase. Chapter 1
            of every book is free.
          </Body>
          <Button label="See unlock options" icon={{ ios: 'lock.open.fill', android: 'lock_open', web: 'lock_open' }} onPress={openUnlock} />
        </Card>
      ) : matching.length === 0 ? (
        <EmptyState
          title="No reviewed practice yet"
          message={`There is no reviewed practice content for ${describeFilter(filter)} yet. Flashcards and quiz questions will appear here once they are approved.`}
        />
      ) : (
        <Card>
          <Eyebrow>{describeFilter(filter)}</Eyebrow>
          <Body testID="practice-counts">
            {cardCount} flashcard{cardCount === 1 ? '' : 's'} · {questionCount} quiz question{questionCount === 1 ? '' : 's'}
          </Body>
          <View style={shared.gapSm}>
            <Button label="Start flashcards" disabled={!cardCount} onPress={() => start('flashcards', filter)} />
            <Button label="Start quiz" variant="secondary" disabled={!questionCount} onPress={() => start('quiz', filter)} />
          </View>
          {lockedCount > 0 ? (
            <Body
              testID="practice-locked-more"
              accessibilityRole="link"
              onPress={openUnlock}
              style={[shared.small, { color: colors.gold, textDecorationLine: 'underline' }]}>
              Free: chapter 1 of every book. Unlock {lockedCount} more practice item{lockedCount === 1 ? '' : 's'}
            </Body>
          ) : null}
        </Card>
      )}

      <View style={shared.gapSm}>
        <SectionHeader title="Weak spots" />
        {weakSpots.length ? (
          <Card accent={colors.red}>
            <Body testID="weak-spot-count">
              {weakSpots.length} question{weakSpots.length === 1 ? '' : 's'}{' you\u2019ve missed most'}
            </Body>
            <Button label="Review weak spots" variant="ghost" onPress={startWeakSpots} />
          </Card>
        ) : (
          <Body muted>Questions you miss in quizzes will show up here until you get them right twice in a row.</Body>
        )}
      </View>

      <View style={shared.gapSm}>
        <SectionHeader title="Bookmarked queue" />
        {bookmarkedItems.length ? (
          <Card accent={colors.gold}>
            <Body>
              {bookmarkedItems.length} bookmarked item{bookmarkedItems.length === 1 ? '' : 's'}
            </Body>
            <View style={shared.gapSm}>
              {bookmarkedCards ? <Button label="Review bookmarked cards" variant="ghost" onPress={() => start('flashcards', { bookmarkedOnly: true })} /> : null}
              {bookmarkedQuestions ? <Button label="Quiz bookmarked questions" variant="ghost" onPress={() => start('quiz', { bookmarkedOnly: true })} /> : null}
            </View>
          </Card>
        ) : (
          <Body muted>Bookmark a flashcard or question during practice to add it here.</Body>
        )}
      </View>

      {state.quizHistory.length ? (
        <View style={shared.gapSm}>
          <SectionHeader title="Recent quizzes" />
          {state.quizHistory.slice(0, 5).map((a) => (
            <PressableCard key={a.id} onPress={() => router.push({ pathname: '/session/results', params: { attemptId: a.id } })}>
              <View style={[shared.row, { justifyContent: 'space-between' }]}>
                <Body style={{ fontWeight: '700', flex: 1 }}>{describeFilter(a.filter)}</Body>
                <Body style={{ color: colors.gold, fontWeight: '700' }}>
                  {a.correct}/{a.total}
                </Body>
              </View>
              <Body muted style={shared.small}>
                {new Date(a.finishedAt).toLocaleString()}
              </Body>
            </PressableCard>
          ))}
        </View>
      ) : null}

      {readingId && getReading(readingId) ? (
        <Body muted style={shared.small}>
          Filtering by {getSource(getReading(readingId)!.sourceId)?.shortName} {formatReadingLabel(getReading(readingId)!)}
        </Body>
      ) : null}
    </Screen>
  );
}
