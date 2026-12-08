import { router } from 'expo-router';
import { Platform, Switch, View } from 'react-native';

import { getTrack } from '@/lib/curriculum';
import { goModePool, goModeTracks, SPEECH_RATE_OPTIONS, THINK_TIME_OPTIONS, type GoModeSettings } from '@/lib/go-mode';
import { primeSpeech } from '@/lib/go-mode-audio';
import { practiceItems } from '@/lib/practice';
import { useStudy } from '@/state/StudyProvider';
import { Body, Button, Card, Chip, EmptyState, Eyebrow, Heading, Screen, SectionHeader, shared } from '@/ui/components';
import { colors } from '@/ui/theme';

function ToggleRow({ label, detail, value, onChange, testID }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void; testID: string }) {
  return (
    <View style={[shared.row, { justifyContent: 'space-between' }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Body style={{ fontWeight: '700' }}>{label}</Body>
        {detail ? (
          <Body muted style={shared.small}>
            {detail}
          </Body>
        ) : null}
      </View>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.red, false: colors.border }}
        thumbColor={colors.white}
        {...{ activeThumbColor: colors.white }}
      />
    </View>
  );
}

export default function GoModeSetupScreen() {
  const { state, dispatch } = useStudy();
  // Default to the track the learner was last studying.
  const lastTrack = state.lastActivity?.kind === 'reading' ? state.lastActivity.trackId : undefined;
  const settings: GoModeSettings = {
    ...state.goMode,
    trackId: state.goMode.trackId ?? (lastTrack && getTrack(lastTrack) ? lastTrack : null),
  };
  const set = (patch: Partial<GoModeSettings>) => dispatch({ type: 'setGoMode', settings: { ...settings, ...patch } });

  const pool = goModePool(practiceItems, settings);
  const questionCount = pool.filter((i) => i.kind === 'multipleChoice').length;
  const cardCount = pool.length - questionCount;

  const start = () => {
    if (!pool.length) return;
    primeSpeech();
    if (state.goMode.trackId !== settings.trackId) set({});
    router.push({ pathname: '/go-mode', params: { autostart: '1' } });
  };

  return (
    <Screen>
      <View style={shared.gapSm}>
        <Eyebrow>Hands-free</Eyebrow>
        <Heading size="xl">Go Mode</Heading>
        <Body muted>
          Study while you work out or drive. Go Mode reads a random question aloud, pauses so you can answer in your head, then tells you
          the answer.
        </Body>
      </View>

      <View style={shared.gapSm}>
        <SectionHeader title="Test path" detail="Questions come from every reading in this track." />
        <View style={shared.wrap}>
          {goModeTracks().map((t) => (
            <Chip key={t.id} label={t.shortName} selected={settings.trackId === t.id} onPress={() => set({ trackId: t.id })} />
          ))}
        </View>
      </View>

      {!settings.trackId ? (
        <Body muted>Pick a test path to start.</Body>
      ) : pool.length === 0 ? (
        <EmptyState title="No reviewed questions yet" message="This track has no reviewed practice items yet. They will play here once approved." />
      ) : (
        <Card accent={colors.gold}>
          <Eyebrow>{getTrack(settings.trackId)?.name}</Eyebrow>
          <Body testID="go-mode-counts">
            {questionCount} question{questionCount === 1 ? '' : 's'}
            {settings.includeFlashcards ? ` · ${cardCount} flashcard${cardCount === 1 ? '' : 's'}` : ''} in random order
          </Body>
          <Button testID="go-mode-start" label="Start Go Mode" icon={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} onPress={start} />
        </Card>
      )}

      <View style={shared.gapSm}>
        <SectionHeader title="Think time" detail="Quiet time between the question and the answer." />
        <View style={shared.wrap}>
          {THINK_TIME_OPTIONS.map((s) => (
            <Chip key={s} label={`${s} sec`} selected={settings.thinkSeconds === s} onPress={() => set({ thinkSeconds: s })} />
          ))}
        </View>
      </View>

      <View style={shared.gapSm}>
        <SectionHeader title="Voice speed" />
        <View style={shared.wrap}>
          {SPEECH_RATE_OPTIONS.map((o) => (
            <Chip key={o.label} label={o.label} selected={settings.rate === o.value} onPress={() => set({ rate: o.value })} />
          ))}
        </View>
      </View>

      <Card style={shared.gapMd}>
        <ToggleRow testID="go-read-choices" label="Read answer choices" detail="Hear A, B, C and D before the pause." value={settings.readChoices} onChange={(v) => set({ readChoices: v })} />
        <ToggleRow testID="go-read-explanation" label="Read explanations" detail="Adds the why after the answer, when there is one." value={settings.readExplanation} onChange={(v) => set({ readExplanation: v })} />
        <ToggleRow testID="go-flashcards" label="Include flashcards" value={settings.includeFlashcards} onChange={(v) => set({ includeFlashcards: v })} />
        <ToggleRow testID="go-keep-screen-on" label="Keep screen on" detail="For a phone mount. Turn off to lock the phone and keep listening." value={settings.keepScreenOn} onChange={(v) => set({ keepScreenOn: v })} />
      </Card>

      <Body muted style={shared.small}>
        {Platform.OS === 'web'
          ? 'In a browser, keep this page open while Go Mode plays. The iPhone and Android apps keep playing with the screen locked.'
          : Platform.OS === 'android'
            ? 'Go Mode keeps playing with the screen locked, with play and pause in your notifications. Other music pauses while it runs.'
            : 'Go Mode keeps playing with the screen locked, and lowers your music only while it speaks.'}{' '}
        Driving? Set it up before you go and keep your eyes on the road.
      </Body>
    </Screen>
  );
}
