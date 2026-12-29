import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MultipleChoiceQuestion } from '@/content/schema';
import { describeFilter, practiceItems } from '@/lib/practice';
import { buildAttempt, resolveItems } from '@/lib/session';
import { nowIso, useStudy } from '@/state/StudyProvider';
import { Body, Button, Card, EmptyState, Eyebrow, Heading, Icon, ProgressBar, Screen, shared } from '@/ui/components';
import { BookmarkButton, MemoryAid, sourceRefLabel } from '@/ui/practice-parts';
import { colors, radius, spacing } from '@/ui/theme';

export default function QuizScreen() {
  const { state, dispatch } = useStudy();
  const session = state.activeSession?.mode === 'quiz' ? state.activeSession : null;
  const questions = session ? resolveItems<MultipleChoiceQuestion>(practiceItems, session.itemIds) : [];

  if (!session || questions.length === 0) {
    return (
      <Screen>
        <EmptyState title="No quiz in progress" message="Start a quiz from the Practice tab.">
          <Button label="Go to practice" onPress={() => router.replace('/practice')} />
        </EmptyState>
      </Screen>
    );
  }

  const index = Math.min(session.index, questions.length - 1);
  const q = questions[index];
  const chosen = session.answers[q.id];
  const answered = chosen !== undefined;
  const correct = chosen === q.answerId;
  const last = index === questions.length - 1;

  const finish = () => {
    const attempt = buildAttempt(session, questions, nowIso());
    dispatch({ type: 'finishQuiz', attempt });
    router.replace({ pathname: '/session/results', params: { attemptId: attempt.id } });
  };

  return (
    <Screen>
      <View style={shared.gapSm}>
        <View style={[shared.row, { justifyContent: 'space-between' }]}>
          <Eyebrow>{describeFilter(session.filter)}</Eyebrow>
          <Body muted style={shared.small} testID="question-position">
            Question {index + 1} of {questions.length}
          </Body>
        </View>
        <ProgressBar percent={((index + 1) / questions.length) * 100} color={colors.gold} label="Quiz progress" />
      </View>

      <Heading size="md" style={{ textTransform: 'none' }}>
        {q.prompt}
      </Heading>

      <View style={shared.gapSm}>
        {q.choices.map((choice) => {
          const isChosen = chosen === choice.id;
          const isAnswer = choice.id === q.answerId;
          const stateStyle = answered && isAnswer ? styles.choiceCorrect : answered && isChosen ? styles.choiceWrong : null;
          return (
            <Pressable
              key={choice.id}
              testID={`choice-${choice.id}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: isChosen, disabled: answered }}
              disabled={answered}
              onPress={() => dispatch({ type: 'answerQuestion', itemId: q.id, choiceId: choice.id, correct: isAnswer, at: nowIso() })}
              style={({ pressed }) => [styles.choice, stateStyle, pressed && { opacity: 0.8 }]}>
              <Text style={styles.choiceText}>{choice.text}</Text>
              {answered && isAnswer ? <Icon name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} color={colors.success} /> : null}
              {answered && isChosen && !isAnswer ? <Icon name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} color={colors.redText} /> : null}
            </Pressable>
          );
        })}
      </View>

      {answered ? (
        <Card accent={correct ? colors.success : colors.red} style={{ gap: spacing.xs }}>
          <Text testID="answer-feedback" style={[styles.feedback, { color: correct ? colors.success : colors.redText }]}>
            {correct ? 'Correct' : 'Not quite'}
          </Text>
          {!correct ? <Body>Answer: {q.choices.find((c) => c.id === q.answerId)?.text}</Body> : null}
          {q.explanation ? <Body muted>{q.explanation}</Body> : null}
          <MemoryAid itemId={q.id} />
        </Card>
      ) : null}

      <View style={[shared.row, { justifyContent: 'space-between' }]}>
        <Body muted style={[shared.small, { flex: 1 }]}>
          {sourceRefLabel(q)}
        </Body>
        <BookmarkButton itemId={q.id} />
      </View>

      {last ? (
        <Button label="See results" disabled={!answered} onPress={finish} />
      ) : (
        <Button label="Next question" disabled={!answered} onPress={() => dispatch({ type: 'setSessionIndex', index: index + 1 })} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  choice: {
    minHeight: 52,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  choiceCorrect: { borderColor: colors.success, backgroundColor: colors.successDeep },
  choiceWrong: { borderColor: colors.red, backgroundColor: colors.redDeep },
  choiceText: { color: colors.text, fontSize: 16, lineHeight: 22, flex: 1 },
  feedback: { fontSize: 18, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
});
