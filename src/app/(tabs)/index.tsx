import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import type { Track } from '@/content/schema';
import { PRIVACY_POLICY_URL } from '@/config/brand';
import { curriculum, formatReadingLabel, getNextUnread, getProgramGroups, getReading, getSource, getTrack, getTrackProgress } from '@/lib/curriculum';
import { describeFilter } from '@/lib/practice';
import { useAccess } from '@/state/AccessProvider';
import { nowIso, useStudy } from '@/state/StudyProvider';
import { TestCountdown } from '@/ui/TestCountdown';
import { Body, Button, Eyebrow, Heading, Icon, PressableCard, ProgressBar, Screen, SectionHeader, shared } from '@/ui/components';
import { colors } from '@/ui/theme';

function ContinueStudying() {
  const { state, dispatch } = useStudy();
  const last = state.lastActivity;

  if (last?.kind === 'practice' && state.activeSession?.id === last.sessionId) {
    const session = state.activeSession;
    const label = session.mode === 'quiz' ? 'Quiz' : 'Flashcards';
    return (
      <PressableCard
        accent={colors.gold}
        accessibilityLabel={`Continue studying: ${label}, item ${session.index + 1} of ${session.itemIds.length}`}
        onPress={() => {
          dispatch({ type: 'resumeSession', at: nowIso() });
          router.push(session.mode === 'quiz' ? '/session/quiz' : '/session/flashcards');
        }}>
        <Eyebrow>Continue studying</Eyebrow>
        <Heading size="md">{label}</Heading>
        <Body muted>
          {describeFilter(session.filter)} · {Math.min(session.index + 1, session.itemIds.length)} of {session.itemIds.length}
        </Body>
      </PressableCard>
    );
  }

  const reading = last?.kind === 'reading' ? getReading(last.readingId) : undefined;
  if (reading && last?.kind === 'reading') {
    const source = getSource(reading.sourceId);
    return (
      <PressableCard
        accent={colors.gold}
        accessibilityLabel={`Continue studying: ${source?.shortName} ${formatReadingLabel(reading)}`}
        onPress={() => router.push({ pathname: '/reading/[readingId]', params: { readingId: reading.id, trackId: last.trackId ?? '' } })}>
        <Eyebrow>Continue studying</Eyebrow>
        <Heading size="md">
          {source?.shortName} {formatReadingLabel(reading)}
        </Heading>
        <Body muted>{last.trackId ? getTrack(last.trackId)?.name : source?.edition}</Body>
      </PressableCard>
    );
  }

  return (
    <View style={shared.gapSm}>
      <Eyebrow>Get started</Eyebrow>
      <Body muted>Pick a track below to see your assigned reading. Your progress is saved on this device.</Body>
    </View>
  );
}

function TrackCard({ track, completed }: { track: Track; completed: ReadonlySet<string> }) {
  const progress = getTrackProgress(track, completed);
  const next = getNextUnread(track, completed);
  const nextSource = next ? getSource(next.sourceId) : undefined;
  return (
    <PressableCard
      testID={`track-card-${track.id}`}
      accessibilityLabel={`${track.name}, ${progress.completed} of ${progress.total} readings complete`}
      onPress={() => router.push({ pathname: '/track/[trackId]', params: { trackId: track.id } })}>
      <View style={[shared.row, { justifyContent: 'space-between' }]}>
        <Heading size="md" style={{ flex: 1 }}>
          {track.name}
        </Heading>
        <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} color={colors.textFaint} />
      </View>
      <ProgressBar percent={progress.percent} label={`${track.name} progress`} color={progress.percent === 100 ? colors.success : colors.red} />
      <View style={[shared.row, { justifyContent: 'space-between' }]}>
        <Body style={shared.small}>
          {progress.completed} of {progress.total} readings
        </Body>
        <Body style={[shared.small, { color: colors.gold, fontWeight: '700' }]}>{progress.percent}%</Body>
      </View>
      <Body muted style={shared.small} numberOfLines={1}>
        {next && nextSource ? `Next: ${nextSource.shortName} ${formatReadingLabel(next)}` : 'All assigned reading complete'}
      </Body>
    </PressableCard>
  );
}

export default function HomeScreen() {
  const { completed } = useStudy();
  const { hasAnyUnlock } = useAccess();

  return (
    <Screen>
      <View style={shared.gapSm}>
        <Eyebrow>{curriculum.curriculumVersion.label}</Eyebrow>
        <Heading size="xl">Your reading</Heading>
      </View>

      <TestCountdown />

      <ContinueStudying />

      {getProgramGroups().map((group) => (
        <View key={group.program.id} style={shared.gapMd} testID={`program-${group.program.id}`}>
          <SectionHeader title={group.program.name} />
          {group.tracks.map((track) => (
            <TrackCard key={track.id} track={track} completed={completed} />
          ))}
        </View>
      ))}

      <Button
        label="Practice"
        variant="secondary"
        icon={{ ios: 'rectangle.stack.fill', android: 'style', web: 'style' }}
        onPress={() => router.push('/practice')}
      />

      <Body
        accessibilityRole="link"
        onPress={() => router.push('/unlock')}
        style={[shared.small, { color: colors.gold, textDecorationLine: 'underline' }]}
        testID="unlock-link">
        {hasAnyUnlock ? 'Unlocks and restore purchases' : 'Chapter 1 is free. Unlock every chapter or restore purchases'}
      </Body>

      <Body muted style={[shared.small, { color: colors.textFaint }]}>
        Independent study aid built around the {curriculum.curriculumVersion.organization} reading list. Questions, flashcards and
        memory aids are original. Not affiliated with or endorsed by {curriculum.curriculumVersion.organization}, NFPA or any
        certifying agency, and it does not replace the assigned texts.
      </Body>
      <Body
        accessibilityRole="link"
        onPress={() => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)}
        style={[shared.small, { color: colors.textFaint, textDecorationLine: 'underline' }]}
        testID="privacy-policy-link">
        Privacy policy
      </Body>
    </Screen>
  );
}
