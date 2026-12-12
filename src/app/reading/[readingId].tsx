import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { productForReading } from '@/lib/access';
import { curriculum, formatReadingLabel, getReading, getSource, getTracksForReading, unitNumber } from '@/lib/curriculum';
import { filterPracticeItems, practiceItems } from '@/lib/practice';
import { useAccess } from '@/state/AccessProvider';
import { nowIso, useStudy } from '@/state/StudyProvider';
import { Body, Button, Card, EmptyState, Eyebrow, Heading, Screen, SectionHeader, shared, Tag } from '@/ui/components';
import { colors, radius, spacing } from '@/ui/theme';

function NoteEditor({ readingId }: { readingId: string }) {
  const { state, dispatch } = useStudy();
  const saved = state.notes[readingId]?.text ?? '';
  const [draft, setDraft] = useState(saved);
  const dirty = draft !== saved;

  return (
    <Card>
      <Eyebrow>Private note</Eyebrow>
      <Body muted style={shared.small}>
        Saved only on this device.
      </Body>
      <TextInput
        testID="note-input"
        accessibilityLabel="Private note"
        multiline
        value={draft}
        onChangeText={setDraft}
        placeholder="Key points, questions for your training officer…"
        placeholderTextColor={colors.textFaint}
        style={styles.input}
      />
      <View style={[shared.row, { justifyContent: 'space-between' }]}>
        <Body muted style={shared.small}>
          {dirty ? 'Unsaved changes' : saved ? `Saved ${new Date(state.notes[readingId].updatedAt).toLocaleDateString()}` : ''}
        </Body>
        <Button
          label="Save note"
          variant="secondary"
          disabled={!dirty}
          onPress={() => dispatch({ type: 'saveNote', readingId, text: draft, at: nowIso() })}
        />
      </View>
    </Card>
  );
}

export default function ReadingScreen() {
  const { readingId, trackId } = useLocalSearchParams<{ readingId: string; trackId?: string }>();
  const { completed, dispatch } = useStudy();
  const { canOpen } = useAccess();
  const reading = getReading(readingId);
  const locked = !!reading && !canOpen(reading.id);

  useEffect(() => {
    if (reading && !locked) dispatch({ type: 'openReading', readingId: reading.id, trackId: trackId || undefined, at: nowIso() });
  }, [reading, locked, trackId, dispatch]);

  if (!reading) {
    return (
      <Screen>
        <EmptyState title="Reading not found" message="This reading is not part of the current reading list." />
      </Screen>
    );
  }

  const source = getSource(reading.sourceId)!;

  if (locked) {
    return (
      <Screen>
        <Stack.Screen options={{ title: `${source.shortName} ${source.unitLabel} ${unitNumber(reading)}` }} />
        <View style={shared.gapSm}>
          <Eyebrow>{source.shortName}</Eyebrow>
          <Heading size="xl">{formatReadingLabel(reading)}</Heading>
        </View>
        <Card accent={colors.red}>
          <Eyebrow color={colors.redText}>Locked</Eyebrow>
          <Body testID="reading-locked">
            Chapter 1 of every book is free. Unlock this book to open this {source.unitLabel.toLowerCase()}, its practice questions and Go
            Mode.
          </Body>
          <Button
            label="See unlock options"
            icon={{ ios: 'lock.open.fill', android: 'lock_open', web: 'lock_open' }}
            onPress={() => router.push({ pathname: '/unlock', params: { product: productForReading(reading) } })}
          />
        </Card>
      </Screen>
    );
  }

  const done = completed.has(reading.id);
  const tracks = getTracksForReading(reading.id);
  const materials = reading.studyMaterials.filter((m) => m.reviewStatus === 'reviewed');
  const practiceCount = filterPracticeItems(practiceItems, { readingId: reading.id }).length;

  return (
    <Screen>
      <Stack.Screen options={{ title: `${source.shortName} ${source.unitLabel} ${unitNumber(reading)}` }} />

      <View style={shared.gapSm}>
        <Eyebrow>{source.shortName}</Eyebrow>
        <Heading size="xl">{formatReadingLabel(reading)}</Heading>
      </View>

      <Card>
        <Eyebrow color={colors.textMuted}>Assigned source</Eyebrow>
        <Body style={{ fontWeight: '700' }}>{source.title}</Body>
        <Body muted>
          {source.edition} · {source.unitLabel} {unitNumber(reading)}
          {reading.pages ? ` · ${reading.pages}` : ''}
        </Body>
        {reading.title === null ? (
          <Body muted style={[shared.small, { color: colors.textFaint }]}>
            Chapter title will appear once verified against the {source.edition}.
          </Body>
        ) : null}
        <Body muted style={[shared.small, { color: colors.textFaint }]}>
          {curriculum.curriculumVersion.label}
        </Body>
      </Card>

      {reading.sections?.length ? (
        <View style={shared.gapSm}>
          <SectionHeader title={`In this ${source.unitLabel.toLowerCase()}`} />
          <Card>
            {reading.sections.map((sec) => (
              <View key={sec.title} style={[shared.row, { justifyContent: 'space-between', gap: spacing.md }]}>
                <Body style={{ flex: 1 }}>{sec.title}</Body>
                {sec.page ? <Body muted>p. {sec.page}</Body> : null}
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <View style={shared.gapSm}>
        <SectionHeader title="Counts toward" />
        <View style={shared.wrap}>
          {tracks.map((t) => (
            <Tag key={t.id} label={t.name} tone={t.id === trackId ? 'gold' : 'neutral'} />
          ))}
        </View>
      </View>

      <Button
        testID="toggle-complete"
        label={done ? 'Mark as unread' : 'Mark as complete'}
        variant={done ? 'ghost' : 'primary'}
        icon={done ? { ios: 'arrow.uturn.backward', android: 'undo', web: 'undo' } : { ios: 'checkmark', android: 'check', web: 'check' }}
        onPress={() => dispatch({ type: 'setReadingComplete', readingId: reading.id, complete: !done, at: nowIso() })}
      />

      <View style={shared.gapSm}>
        <SectionHeader title="Authorized links" />
        {reading.links.length ? (
          reading.links.map((link) => (
            <Button key={link.id} label={link.label} variant="secondary" onPress={() => WebBrowser.openBrowserAsync(link.url)} />
          ))
        ) : (
          <Body muted>No authorized link is attached to this reading yet. Use your assigned copy of the text.</Body>
        )}
      </View>

      <View style={shared.gapSm}>
        <SectionHeader title="Reviewed study material" />
        {materials.length ? (
          materials.map((m) => (
            <Card key={m.id}>
              <Heading size="sm">{m.title}</Heading>
              <Body>{m.body}</Body>
              {m.reviewedBy ? (
                <Body muted style={shared.small}>
                  Reviewed by {m.reviewedBy}
                  {m.reviewedOn ? ` on ${m.reviewedOn}` : ''}
                </Body>
              ) : null}
            </Card>
          ))
        ) : (
          <Body muted>No reviewed study material has been added for this reading yet.</Body>
        )}
      </View>

      {practiceCount > 0 ? (
        <Button
          label={`Practice this reading (${practiceCount})`}
          variant="secondary"
          onPress={() => router.push({ pathname: '/practice', params: { readingId: reading.id } })}
        />
      ) : null}

      <NoteEditor key={reading.id} readingId={reading.id} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 120,
    color: colors.text,
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: spacing.md,
    fontSize: 16,
    textAlignVertical: 'top',
  },
});
