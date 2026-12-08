import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import type { MultipleChoiceQuestion } from '@/content/schema';
import { describeFilter, practiceItems } from '@/lib/practice';
import { buildSession, resolveItems } from '@/lib/session';
import { nowIso, useStudy } from '@/state/StudyProvider';
import { Body, Button, Card, EmptyState, Eyebrow, Heading, ProgressBar, Screen, SectionHeader, shared } from '@/ui/components';
import { BookmarkButton, MemoryAid, sourceRefLabel } from '@/ui/practice-parts';
import { colors } from '@/ui/theme';

export default function ResultsScreen() {
  const { attemptId } = useLocalSearchParams<{ attemptId: string }>();
  const { state, dispatch } = useStudy();
  const attempt = state.quizHistory.find((a) => a.id === attemptId);

  if (!attempt) {
    return (
      <Screen>
        <EmptyState title="Results not found" message="This quiz result is no longer on this device." />
      </Screen>
    );
  }

  const percent = attempt.total ? Math.round((attempt.correct / attempt.total) * 100) : 0;
  const missed = resolveItems<MultipleChoiceQuestion>(practiceItems, attempt.missedIds);

  const retryMissed = () => {
    const at = nowIso();
    const session = buildSession(practiceItems.filter((i) => attempt.missedIds.includes(i.id)), 'quiz', {}, new Set(), at);
    if (!session) return;
    dispatch({ type: 'startSession', session: { ...session, filter: attempt.filter }, at });
    router.replace('/session/quiz');
  };

  return (
    <Screen>
      <View style={shared.gapSm}>
        <Eyebrow>{describeFilter(attempt.filter)}</Eyebrow>
        <Heading size="xl" testID="score">
          {attempt.correct} of {attempt.total} correct
        </Heading>
        <ProgressBar percent={percent} color={percent >= 70 ? colors.success : colors.red} label="Quiz score" />
        <Body muted>{percent}% · {new Date(attempt.finishedAt).toLocaleString()}</Body>
      </View>

      <View style={shared.gapSm}>
        <SectionHeader title={`Missed questions (${missed.length})`} />
        {missed.length === 0 ? (
          <Body muted>No missed questions. Nice work.</Body>
        ) : (
          missed.map((q) => {
            const yours = q.choices.find((c) => c.id === attempt.answers[q.id])?.text;
            const right = q.choices.find((c) => c.id === q.answerId)?.text;
            return (
              <Card key={q.id} accent={colors.red} >
                <Body style={{ fontWeight: '700' }}>{q.prompt}</Body>
                <Body style={{ color: colors.redText }}>Your answer: {yours ?? 'Not answered'}</Body>
                <Body style={{ color: colors.success }}>Correct answer: {right}</Body>
                {q.explanation ? <Body muted>{q.explanation}</Body> : null}
                <MemoryAid itemId={q.id} />
                <View style={[shared.row, { justifyContent: 'space-between' }]}>
                  <Body muted style={[shared.small, { flex: 1 }]}>
                    {sourceRefLabel(q)}
                  </Body>
                  <BookmarkButton itemId={q.id} />
                </View>
              </Card>
            );
          })
        )}
      </View>

      {missed.length ? <Button label="Retry missed questions" onPress={retryMissed} /> : null}
      <Button label="Back to practice" variant="secondary" onPress={() => router.navigate('/practice')} />
    </Screen>
  );
}
