import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { FREE_READING_IDS, productForProgram } from '@/lib/access';
import {
  curriculum,
  formatReadingLabel,
  getNextUnread,
  getSource,
  getTrack,
  getTrackProgress,
  groupReadingsBySource,
} from '@/lib/curriculum';
import { useAccess } from '@/state/AccessProvider';
import { useStudy } from '@/state/StudyProvider';
import { Body, Button, Card, EmptyState, Eyebrow, Heading, ProgressBar, Screen, SectionHeader, shared, Tag } from '@/ui/components';
import { ReadingRow } from '@/ui/ReadingRow';
import { colors } from '@/ui/theme';

export default function TrackScreen() {
  const { trackId } = useLocalSearchParams<{ trackId: string }>();
  const { completed } = useStudy();
  const { canOpen } = useAccess();
  const track = getTrack(trackId);

  if (!track) {
    return (
      <Screen>
        <EmptyState title="Track not found" message="This track is not part of the current reading list." />
      </Screen>
    );
  }

  const progress = getTrackProgress(track, completed);
  const next = getNextUnread(track, completed);
  const nextSource = next ? getSource(next.sourceId) : undefined;
  const lockedCount = track.readingIds.filter((id) => !canOpen(id)).length;
  const hasFreeReading = track.readingIds.some((id) => FREE_READING_IDS.has(id));
  // Pumper and Aerial don't assign chapter 1, so point to the track that does.
  const freeElsewhere = curriculum.tracks.find((t) => t.program === track.program && t.readingIds.some((id) => FREE_READING_IDS.has(id)));
  const freeLine = hasFreeReading ? 'Chapter 1 is free.' : freeElsewhere ? `Try chapter 1 free on the ${freeElsewhere.name} track.` : '';
  const unlock = () => router.push({ pathname: '/unlock', params: { product: productForProgram(track.program) } });

  return (
    <Screen>
      <Stack.Screen options={{ title: track.shortName }} />
      <View style={shared.gapSm}>
        <Tag label={curriculum.curriculumVersion.label} tone="gold" />
        <Heading size="xl">{track.name}</Heading>
      </View>

      <Card>
        <View style={[shared.row, { justifyContent: 'space-between' }]}>
          <Body style={{ fontWeight: '700' }} testID="track-progress-text">
            {progress.completed} of {progress.total} readings complete
          </Body>
          <Body style={{ color: colors.gold, fontWeight: '700' }}>{progress.percent}%</Body>
        </View>
        <ProgressBar percent={progress.percent} label={`${track.name} progress`} color={progress.percent === 100 ? colors.success : colors.red} />
      </Card>

      {lockedCount ? (
        <Card accent={colors.red}>
          <Eyebrow color={colors.redText}>
            {lockedCount} of {track.readingIds.length} readings locked
          </Eyebrow>
          <Body>{`${freeLine} Unlock this track to open every reading and all of its practice questions.`.trim()}</Body>
          <Button testID="track-unlock" label="See unlock options" icon={{ ios: 'lock.open.fill', android: 'lock_open', web: 'lock_open' }} onPress={unlock} />
        </Card>
      ) : null}

      {next && nextSource ? (
        <Card accent={colors.gold}>
          <Eyebrow>Next unread assignment</Eyebrow>
          <Heading size="md">
            {nextSource.shortName} {formatReadingLabel(next)}
          </Heading>
          <Body muted style={shared.small}>
            {nextSource.title}, {nextSource.edition}
          </Body>
          {canOpen(next.id) ? (
            <Button
              label="Open reading"
              onPress={() => router.push({ pathname: '/reading/[readingId]', params: { readingId: next.id, trackId: track.id } })}
            />
          ) : (
            <Button label="Unlock to open" variant="secondary" icon={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} onPress={unlock} />
          )}
        </Card>
      ) : (
        <Card accent={colors.success}>
          <Eyebrow color={colors.success}>Track complete</Eyebrow>
          <Body>Every assigned reading for this track is marked complete.</Body>
        </Card>
      )}

      {groupReadingsBySource(track).map((group) => (
        <View key={group.source.id} style={shared.gapSm}>
          <SectionHeader title={group.source.shortName} detail={`${group.source.title} · ${group.source.edition}`} />
          <Card style={{ paddingHorizontal: 4, paddingVertical: 4, gap: 0 }}>
            {group.readings.map((reading) => (
              <ReadingRow key={reading.id} reading={reading} trackId={track.id} isNext={next?.id === reading.id} />
            ))}
          </Card>
        </View>
      ))}

      <Button
        label="Practice this track"
        variant="secondary"
        onPress={() => router.push({ pathname: '/practice', params: { trackId: track.id } })}
      />
    </Screen>
  );
}
