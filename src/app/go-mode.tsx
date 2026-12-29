import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
  compact,
  testID,
}: {
  label: string;
  icon: Parameters<typeof Icon>[0]['name'];
  onPress: () => void;
  primary?: boolean;
  /** Shorter buttons for small screens, so the question text keeps room. */
  compact?: boolean;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.control, compact && styles.controlCompact, primary && (compact ? styles.controlPrimaryCompact : styles.controlPrimary), pressed && { opacity: 0.75 }]}>
      <Icon name={icon} size={primary ? (compact ? 32 : 40) : compact ? 24 : 28} color={primary ? colors.white : colors.text} />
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
  // Short phones (and landscape) get smaller controls so the question and answer have room.
  const compact = useWindowDimensions().height < 720;

  const { voice, loaded: voicesLoaded } = useDeviceVoices(settings.voiceId);
  const player = useGoModePlayer({
    voice,
    pool,
    settings,
    appName: APP_NAME,
    introText: `Go Mode. ${track?.name ?? ''}. Here is your first question.`,
    onListened: () => dispatch({ type: 'goModeListened', at: nowIso() }),
    onAnswerPlayed: (itemId) => dispatch({ type: 'goModeHeard', itemId, at: nowIso() }),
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

  // Each new question starts at the top of the scrollable text; when the answer is revealed,
  // scroll down to it in case it landed below the fold on a short screen.
  const contentRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const answerShown = player.state.phase === 'answer' || player.state.phase === 'gap';
  useEffect(() => {
    contentRef.current?.scrollTo({ y: 0, animated: false });
  }, [item]);
  useEffect(() => {
    if (answerShown) contentRef.current?.scrollToEnd({ animated: true });
  }, [answerShown, item]);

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
    <View style={[styles.screen, compact && styles.screenCompact, { paddingBottom: (compact ? spacing.md : spacing.lg) + insets.bottom }]}>
      {running && settings.keepScreenOn ? <KeepScreenOn /> : null}

      <View style={styles.top}>
        <Text style={styles.track} numberOfLines={1}>
          {track.name}
        </Text>
        <Text style={styles.count} testID="go-count">
          {count ? `Question ${count}` : ''}
        </Text>
      </View>

      {/* Scrolls when a long question, answer and memory aid don't fit above the controls on short screens. */}
      <ScrollView ref={contentRef} testID="go-content" style={styles.centerScroll} contentContainerStyle={styles.centerContent}>
        <View style={styles.center} accessibilityLiveRegion="polite">
          <Text testID="go-phase" style={[styles.phase, compact && styles.phaseCompact, phase === 'thinking' && { color: colors.gold }, showAnswer && { color: colors.success }]}>
            {paused ? 'Paused' : PHASE_LABEL[phase]}
          </Text>
          {phase === 'thinking' ? (
            <Text testID="go-countdown" style={styles.countdown}>
              {secondsLeft}
            </Text>
          ) : null}
          {item ? (
            <Text style={styles.prompt} testID="go-prompt">
              {prompt}
            </Text>
          ) : null}
          {showAnswer && script ? (
            <Text style={styles.answer} testID="go-answer">
              {script.answerDisplay}
            </Text>
          ) : null}
          {showAnswer && script?.memoryAidDisplay ? (
            <Text style={styles.memoryAid} testID="go-memory-aid">
              {script.memoryAidDisplay}
            </Text>
          ) : null}
          {item ? <Text style={styles.source}>{sourceRefLabel(item)}</Text> : null}
        </View>
      </ScrollView>

      {running ? (
        <View style={[styles.controls, compact && styles.controlsCompact]}>
          <View style={[styles.controlRow, compact && styles.controlRowCompact]}>
            <BigControl compact={compact} testID="go-repeat" label="Repeat" icon={{ ios: 'arrow.counterclockwise', android: 'replay', web: 'replay' }} onPress={engine.repeat} />
            <BigControl compact={compact} testID="go-reveal" label="Answer" icon={{ ios: 'lightbulb.fill', android: 'lightbulb', web: 'lightbulb' }} onPress={engine.revealNow} />
            <BigControl compact={compact} testID="go-skip" label="Skip" icon={{ ios: 'forward.end.fill', android: 'skip_next', web: 'skip_next' }} onPress={engine.skip} />
          </View>
          <View style={[styles.controlRow, compact && styles.controlRowCompact]}>
            <BigControl
              testID="go-play-pause"
              primary
              compact={compact}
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
        <View style={[styles.controls, compact && styles.controlsCompact]}>
          <View style={[styles.controlRow, compact && styles.controlRowCompact]}>
            <BigControl compact={compact} testID="go-start" primary label="Start" icon={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} onPress={engine.start} />
          </View>
        </View>
      )}
      <FooterLogo compact />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.lg },
  screenCompact: { gap: spacing.md },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  track: { flex: 1, fontFamily: fonts.headingMedium, color: colors.gold, fontSize: 15, letterSpacing: 1.4, textTransform: 'uppercase' },
  count: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
  centerScroll: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  centerContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.sm },
  center: { alignItems: 'center', gap: spacing.md },
  phase: { fontFamily: fonts.heading, color: colors.text, fontSize: 44, letterSpacing: 2, textTransform: 'uppercase' },
  phaseCompact: { fontSize: 34 },
  countdown: { fontFamily: fonts.heading, color: colors.gold, fontSize: 96, lineHeight: 104 },
  prompt: { color: colors.text, fontSize: 20, lineHeight: 27, textAlign: 'center' },
  answer: { color: colors.success, fontSize: 24, lineHeight: 31, fontWeight: '700', textAlign: 'center' },
  memoryAid: { color: colors.gold, fontSize: 17, lineHeight: 24, textAlign: 'center' },
  source: { color: colors.textFaint, fontSize: 13 },
  controls: { gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  controlsCompact: { gap: spacing.sm },
  controlRow: { flexDirection: 'row', gap: spacing.md },
  controlRowCompact: { gap: spacing.sm },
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
  controlCompact: { minHeight: 60 },
  controlPrimary: { minHeight: 112, backgroundColor: colors.red, borderColor: colors.red },
  controlPrimaryCompact: { minHeight: 72, backgroundColor: colors.red, borderColor: colors.red },
  controlLabel: { fontFamily: fonts.headingMedium, color: colors.text, fontSize: 16, letterSpacing: 1, textTransform: 'uppercase' },
});
