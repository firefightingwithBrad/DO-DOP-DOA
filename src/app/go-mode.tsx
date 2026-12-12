import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APP_NAME } from '@/config/brand';
import { getTrack } from '@/lib/curriculum';
import { goModePool } from '@/lib/go-mode';
import { practiceItems } from '@/lib/practice';
import { useDeviceVoices } from '@/lib/use-device-voices';
import { useGoModePlayer, type GoPhase } from '@/lib/use-go-mode-player';
import { useAccess } from '@/state/AccessProvider';
import { nowIso, useStudy } from '@/state/StudyProvider';
import { Button, EmptyState, Icon, Screen } from '@/ui/components';
import { FooterLogo } from '@/ui/FooterLogo';
import { sourceRefLabel } from '@/ui/practice-parts';
import { colors, fonts, radius, spacing } from '@/ui/theme';

function KeepScreenOn() {
  useKeepAwake('go-mode');
  return null;
}

const PHASE_LABEL: Record<GoPhase, string> = {
  idle: 'Ready',
  intro: 'Starting',
  question: 'Listen',
  thinking: 'Think',
  answer: 'Answer',
  gap: 'Next up',
};

function BigControl({
  label,
  icon,
  onPress,
  primary,
  testID,
}: {
  label: string;
  icon: Parameters<typeof Icon>[0]['name'];
  onPress: () => void;
  primary?: boolean;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.control, primary && styles.controlPrimary, pressed && { opacity: 0.75 }]}>
      <Icon name={icon} size={primary ? 40 : 28} color={primary ? colors.white : colors.text} />
      <Text style={[styles.controlLabel, primary && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

export default function GoModePlayerScreen() {
  const { autostart } = useLocalSearchParams<{ autostart?: string }>();
  const { state, dispatch } = useStudy();
  const settings = state.goMode;
  const track = settings.trackId ? getTrack(settings.trackId) : undefined;
  const { hasAnyUnlock, filterItems } = useAccess();
  // Go Mode is part of the paid unlocks, and plays only readings that are unlocked.
  const pool = hasAnyUnlock ? goModePool(filterItems(practiceItems), settings) : [];
  const insets = useSafeAreaInsets();

  const { voice, loaded: voicesLoaded } = useDeviceVoices(settings.voiceId);
  const player = useGoModePlayer({
    voice,
    pool,
    settings,
    appName: APP_NAME,
    introText: `Go Mode. ${track?.name ?? ''}. Here is your first question.`,
    onListened: () => dispatch({ type: 'goModeListened', at: nowIso() }),
  });
  const { phase, paused, item, script, count, secondsLeft } = player.state;
  const engine = player.engine;

  const autostarted = useRef(false);
  useEffect(() => {
    if (autostart === '1' && voicesLoaded && !autostarted.current && pool.length) {
      autostarted.current = true;
      engine.start();
    }
  }, [autostart, voicesLoaded, pool.length, engine]);

  if (!track || pool.length === 0) {
    return (
      <Screen>
        <EmptyState title="Pick a test path" message="Choose a track with reviewed questions on the Go Mode tab.">
          <Button label="Go Mode settings" onPress={() => router.replace('/go')} />
        </EmptyState>
      </Screen>
    );
  }

  const running = phase !== 'idle';
  const showAnswer = phase === 'answer' || phase === 'gap';
  const prompt = item ? (item.kind === 'flashcard' ? item.front : item.prompt) : '';

  return (
    <View style={[styles.screen, { paddingBottom: spacing.lg + insets.bottom }]}>
      {running && settings.keepScreenOn ? <KeepScreenOn /> : null}

      <View style={styles.top}>
        <Text style={styles.track} numberOfLines={1}>
          {track.name}
        </Text>
        <Text style={styles.count} testID="go-count">
          {count ? `Question ${count}` : ''}
        </Text>
      </View>

      <View style={styles.center} accessibilityLiveRegion="polite">
        <Text testID="go-phase" style={[styles.phase, phase === 'thinking' && { color: colors.gold }, showAnswer && { color: colors.success }]}>
          {paused ? 'Paused' : PHASE_LABEL[phase]}
        </Text>
        {phase === 'thinking' ? (
          <Text testID="go-countdown" style={styles.countdown}>
            {secondsLeft}
          </Text>
        ) : null}
        {item ? (
          <Text style={styles.prompt} numberOfLines={6} testID="go-prompt">
            {prompt}
          </Text>
        ) : null}
        {showAnswer && script ? (
          <Text style={styles.answer} numberOfLines={4} testID="go-answer">
            {script.answerDisplay}
          </Text>
        ) : null}
        {showAnswer && script?.memoryAidDisplay ? (
          <Text style={styles.memoryAid} numberOfLines={4} testID="go-memory-aid">
            {script.memoryAidDisplay}
          </Text>
        ) : null}
        {item ? <Text style={styles.source}>{sourceRefLabel(item)}</Text> : null}
      </View>

      {running ? (
        <View style={styles.controls}>
          <View style={styles.controlRow}>
            <BigControl testID="go-repeat" label="Repeat" icon={{ ios: 'arrow.counterclockwise', android: 'replay', web: 'replay' }} onPress={engine.repeat} />
            <BigControl testID="go-reveal" label="Answer" icon={{ ios: 'lightbulb.fill', android: 'lightbulb', web: 'lightbulb' }} onPress={engine.revealNow} />
            <BigControl testID="go-skip" label="Skip" icon={{ ios: 'forward.end.fill', android: 'skip_next', web: 'skip_next' }} onPress={engine.skip} />
          </View>
          <View style={styles.controlRow}>
            <BigControl
              testID="go-play-pause"
              primary
              label={paused ? 'Resume' : 'Pause'}
              icon={paused ? { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' } : { ios: 'pause.fill', android: 'pause', web: 'pause' }}
              onPress={paused ? engine.resume : engine.pause}
            />
          </View>
          <Button
            testID="go-stop"
            label="End Go Mode"
            variant="ghost"
            onPress={() => {
              engine.stop();
              router.back();
            }}
          />
        </View>
      ) : (
        <View style={styles.controls}>
          <View style={styles.controlRow}>
            <BigControl testID="go-start" primary label="Start" icon={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} onPress={engine.start} />
          </View>
        </View>
      )}
      <FooterLogo compact />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.lg },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  track: { flex: 1, fontFamily: fonts.headingMedium, color: colors.gold, fontSize: 15, letterSpacing: 1.4, textTransform: 'uppercase' },
  count: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  phase: { fontFamily: fonts.heading, color: colors.text, fontSize: 44, letterSpacing: 2, textTransform: 'uppercase' },
  countdown: { fontFamily: fonts.heading, color: colors.gold, fontSize: 96, lineHeight: 104 },
  prompt: { color: colors.text, fontSize: 20, lineHeight: 27, textAlign: 'center' },
  answer: { color: colors.success, fontSize: 24, lineHeight: 31, fontWeight: '700', textAlign: 'center' },
  memoryAid: { color: colors.gold, fontSize: 17, lineHeight: 24, textAlign: 'center' },
  source: { color: colors.textFaint, fontSize: 13 },
  controls: { gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  controlRow: { flexDirection: 'row', gap: spacing.md },
  control: {
    flex: 1,
    minHeight: 84,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  controlPrimary: { minHeight: 112, backgroundColor: colors.red, borderColor: colors.red },
  controlLabel: { fontFamily: fonts.headingMedium, color: colors.text, fontSize: 16, letterSpacing: 1, textTransform: 'uppercase' },
});
