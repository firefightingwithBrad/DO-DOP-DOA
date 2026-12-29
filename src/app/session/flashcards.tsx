import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Flashcard } from '@/content/schema';
import { describeFilter, practiceItems } from '@/lib/practice';
import { resolveItems } from '@/lib/session';
import { nowIso, useStudy } from '@/state/StudyProvider';
import { Body, Button, EmptyState, Eyebrow, ProgressBar, Screen, shared } from '@/ui/components';
import { BookmarkButton, MemoryAid, sourceRefLabel } from '@/ui/practice-parts';
import { colors, fonts, radius, spacing } from '@/ui/theme';

function CardFace({ card, onReveal }: { card: Flashcard; onReveal: () => void }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <Pressable
      testID="flashcard"
      accessibilityRole="button"
      accessibilityHint={flipped ? 'Shows the front of the card' : 'Shows the answer'}
      onPress={() => {
        if (!flipped) onReveal();
        setFlipped(!flipped);
      }}
      style={({ pressed }) => [styles.card, flipped && styles.cardBack, pressed && { opacity: 0.85 }]}>
      <Eyebrow color={flipped ? colors.gold : colors.redText}>{flipped ? 'Answer' : 'Prompt'}</Eyebrow>
      <Text style={styles.cardText}>{flipped ? card.back : card.front}</Text>
      {flipped ? <MemoryAid itemId={card.id} /> : null}
      <Body muted style={shared.small}>
        Tap to {flipped ? 'see prompt' : 'flip'}
      </Body>
    </Pressable>
  );
}

export default function FlashcardsScreen() {
  const { state, dispatch } = useStudy();
  const session = state.activeSession?.mode === 'flashcards' ? state.activeSession : null;
  const cards = session ? resolveItems<Flashcard>(practiceItems, session.itemIds) : [];

  if (!session || cards.length === 0) {
    return (
      <Screen>
        <EmptyState title="No flashcards in progress" message="Start a flashcard set from the Practice tab.">
          <Button label="Go to practice" onPress={() => router.replace('/practice')} />
        </EmptyState>
      </Screen>
    );
  }

  const index = Math.min(session.index, cards.length - 1);
  const card = cards[index];
  const last = index === cards.length - 1;

  return (
    <Screen>
      <View style={shared.gapSm}>
        <View style={[shared.row, { justifyContent: 'space-between' }]}>
          <Eyebrow>{describeFilter(session.filter)}</Eyebrow>
          <Body muted style={shared.small} testID="card-position">
            {index + 1} / {cards.length}
          </Body>
        </View>
        <ProgressBar percent={((index + 1) / cards.length) * 100} color={colors.gold} label="Flashcard progress" />
      </View>

      <CardFace key={card.id} card={card} onReveal={() => dispatch({ type: 'reviewCard', itemId: card.id, at: nowIso() })} />

      <View style={[shared.row, { justifyContent: 'space-between' }]}>
        <Body muted style={[shared.small, { flex: 1 }]}>
          {sourceRefLabel(card)}
        </Body>
        <BookmarkButton itemId={card.id} />
      </View>

      <View style={[shared.row]}>
        <Button
          label="Previous"
          variant="ghost"
          disabled={index === 0}
          style={{ flex: 1 }}
          onPress={() => dispatch({ type: 'setSessionIndex', index: index - 1 })}
        />
        {last ? (
          <Button
            label="Finish"
            style={{ flex: 1 }}
            onPress={() => {
              dispatch({ type: 'endSession' });
              router.back();
            }}
          />
        ) : (
          <Button label="Next" style={{ flex: 1 }} onPress={() => dispatch({ type: 'setSessionIndex', index: index + 1 })} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 260,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomWidth: 6,
    borderBottomColor: colors.red,
    padding: spacing.xl,
    gap: spacing.md,
    justifyContent: 'center',
  },
  cardBack: { borderBottomColor: colors.gold, backgroundColor: colors.surfaceRaised },
  cardText: { color: colors.text, fontSize: 22, lineHeight: 30, fontFamily: fonts.body, fontWeight: '600' },
});
