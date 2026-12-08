import { useState } from 'react';
import { Platform, View } from 'react-native';

import { Body, Button, Card, Eyebrow, Heading, shared } from '@/ui/components';
import { colors } from '@/ui/theme';

type TipPlatform = 'ios' | 'android' | 'desktop';

/** The iPhone web app and Safari count as iOS: they use the same downloaded system voices. */
export function tipPlatform(): TipPlatform {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

const STEPS: Record<TipPlatform, string[]> = {
  ios: [
    'Open the Settings app and go to Accessibility > Spoken Content > Voices > English. (On iOS 26 it can also be under General > Read & Speak > Voices.)',
    'Pick a voice marked Premium, or Enhanced if Premium is not listed. Voices such as Ava or Zoe (Premium) sound the most human. Tap to download it. It is free, but large, so use Wi-Fi.',
    'Come back here. The new voice shows at the top of the list. Tap it to use it.',
  ],
  android: [
    'Open Settings and search for "Text-to-speech output".',
    'Set the preferred engine to Speech Services by Google, tap its gear, then Install voice data > English (United States).',
    'Download the voice pack, come back here, and pick a voice from the top of the list.',
  ],
  desktop: [
    'Voices come from your browser. Microsoft Edge has the most natural free voices (marked Natural); Chrome has Google voices.',
    'On a phone, the free Premium voices in the phone’s settings sound best.',
  ],
};

/**
 * Explains how to download the free, natural-sounding system voices. Shown open when no natural
 * voice is installed, and as a small link otherwise.
 */
export function VoiceTip({ hasNaturalVoice }: { hasNaturalVoice: boolean }) {
  const [open, setOpen] = useState(!hasNaturalVoice);
  const platform = tipPlatform();
  if (!open) {
    return <Button testID="voice-tip-open" label="Get more natural voices" variant="ghost" onPress={() => setOpen(true)} />;
  }
  return (
    <Card accent={colors.gold}>
      <Eyebrow>Free upgrade</Eyebrow>
      <Heading size="sm" style={{ textTransform: 'none' }}>
        {hasNaturalVoice ? 'Get more natural voices' : 'Make Go Mode sound more human'}
      </Heading>
      <Body muted style={shared.small}>
        {hasNaturalVoice
          ? 'You can add more free high-quality voices from your phone’s settings.'
          : 'This device only has basic voices. Your phone includes free high-quality voices that sound much closer to a real person, and they work offline.'}
      </Body>
      <View style={shared.gapSm} testID="voice-tip-steps">
        {STEPS[platform].map((step, i) => (
          <Body key={i} style={shared.small}>
            {`${i + 1}. ${step}`}
          </Body>
        ))}
      </View>
      <Button label="Hide tip" variant="ghost" onPress={() => setOpen(false)} />
    </Card>
  );
}
