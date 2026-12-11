import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type ColorValue,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FooterLogo } from '@/ui/FooterLogo';
import { colors, fonts, radius, spacing } from '@/ui/theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const insets = useSafeAreaInsets();
  if (!scroll)
    return (
      <View style={[styles.screen, styles.screenPad, { paddingBottom: spacing.lg + insets.bottom }]}>
        <View style={styles.fill}>{children}</View>
        <FooterLogo />
      </View>
    );
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.screenPad, { paddingBottom: spacing.xxl + insets.bottom }]}
      keyboardShouldPersistTaps="handled">
      <View style={styles.content}>{children}</View>
      <FooterLogo />
    </ScrollView>
  );
}

export function Eyebrow({ children, color = colors.gold, style, ...rest }: TextProps & { color?: string }) {
  return (
    <Text {...rest} style={[styles.eyebrow, { color }, style]}>
      {children}
    </Text>
  );
}

export function Heading({ children, size = 'lg', style, ...rest }: TextProps & { size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  return (
    <Text accessibilityRole="header" {...rest} style={[styles.heading, headingSizes[size], style]}>
      {children}
    </Text>
  );
}

export function Body({ children, muted, style, ...rest }: TextProps & { muted?: boolean }) {
  return (
    <Text {...rest} style={[styles.body, muted && { color: colors.textMuted }, style]}>
      {children}
    </Text>
  );
}

export function Card({ children, style, accent }: { children: ReactNode; style?: StyleProp<ViewStyle>; accent?: string }) {
  return <View style={[styles.card, accent ? { borderLeftColor: accent, borderLeftWidth: 4 } : null, style]}>{children}</View>;
}

export function PressableCard({ children, style, accent, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; accent?: string; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [styles.card, accent ? { borderLeftColor: accent, borderLeftWidth: 4 } : null, pressed && styles.pressed, style]}>
      {children}
    </Pressable>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export function Button({
  label,
  variant = 'primary',
  icon,
  disabled,
  style,
  ...rest
}: PressableProps & { label: string; variant?: ButtonVariant; icon?: SymbolViewProps['name']; style?: StyleProp<ViewStyle> }) {
  const fg = variant === 'primary' ? colors.white : variant === 'secondary' ? colors.gold : colors.textMuted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      {...rest}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'ghost' && styles.buttonGhost,
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}>
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.buttonLabel, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Icon({ name, size = 20, color = colors.text }: { name: SymbolViewProps['name']; size?: number; color?: ColorValue }) {
  return <SymbolView name={name} size={size} tintColor={color} />;
}

export function ProgressBar({ percent, color = colors.red, label }: { percent: number; color?: string; label?: string }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${clamped}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}>
      <Text style={[styles.chipLabel, selected && { color: colors.background }]}>{label}</Text>
    </Pressable>
  );
}

export function Tag({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'gold' | 'red' | 'success' }) {
  const toneStyle = {
    neutral: { backgroundColor: colors.surfaceRaised, color: colors.textMuted },
    gold: { backgroundColor: colors.goldDeep, color: colors.gold },
    red: { backgroundColor: colors.redDeep, color: colors.redText },
    success: { backgroundColor: colors.successDeep, color: colors.success },
  }[tone];
  return (
    <View style={[styles.tag, { backgroundColor: toneStyle.backgroundColor }]}>
      <Text style={[styles.tagLabel, { color: toneStyle.color }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({ title, message, children }: { title: string; message: string; children?: ReactNode }) {
  return (
    <Card style={styles.empty}>
      <Icon name={{ ios: 'tray', android: 'inbox', web: 'inbox' }} size={32} color={colors.gold} />
      <Heading size="sm" style={{ textAlign: 'center' }}>
        {title}
      </Heading>
      <Body muted style={{ textAlign: 'center' }}>
        {message}
      </Body>
      {children}
    </Card>
  );
}

export function SectionHeader({ title, detail }: { title: string; detail?: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Eyebrow>{title}</Eyebrow>
      {detail ? <Body muted style={styles.small}>{detail}</Body> : null}
    </View>
  );
}

export const shared = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  gapSm: { gap: spacing.sm },
  gapMd: { gap: spacing.md },
  gapLg: { gap: spacing.lg },
  small: { fontSize: 14, lineHeight: 20 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

const headingSizes = StyleSheet.create({
  sm: { fontSize: 18, lineHeight: 24 },
  md: { fontSize: 22, lineHeight: 28 },
  lg: { fontSize: 28, lineHeight: 34 },
  xl: { fontSize: 34, lineHeight: 40 },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  screenPad: { padding: spacing.lg },
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: spacing.lg },
  eyebrow: { fontFamily: fonts.headingMedium, fontSize: 13, letterSpacing: 1.6, textTransform: 'uppercase' },
  heading: { fontFamily: fonts.heading, color: colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  body: { fontFamily: fonts.body, color: colors.text, fontSize: 16, lineHeight: 22 },
  small: { fontSize: 14, lineHeight: 20 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.45 },
  button: {
    minHeight: 48,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonPrimary: { backgroundColor: colors.red },
  buttonSecondary: { borderWidth: 1.5, borderColor: colors.gold, backgroundColor: 'transparent' },
  buttonGhost: { backgroundColor: colors.surfaceRaised },
  buttonLabel: { fontFamily: fonts.headingMedium, fontSize: 16, letterSpacing: 1, textTransform: 'uppercase', flexShrink: 1 },
  progressTrack: { height: 10, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radius.pill },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipLabel: { color: colors.text, fontSize: 14, fontWeight: '600' },
  tag: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2, alignSelf: 'flex-start' },
  tagLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  empty: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.md },
  sectionHeader: { gap: 2, marginTop: spacing.sm },
});
