import { Platform } from 'react-native';

/** Charcoal, fire-engine red and muted gold, tuned for high contrast on dark surfaces. */
export const colors = {
  background: '#121316',
  surface: '#1C1E22',
  surfaceRaised: '#25282D',
  border: '#34373E',
  text: '#F5F5F4',
  textMuted: '#B7B9BE',
  textFaint: '#8E9198',
  red: '#D7262B',
  redText: '#FF6B61',
  redDeep: '#3A1416',
  gold: '#E9B44C',
  goldDeep: '#3A2E14',
  success: '#5CC489',
  successDeep: '#163325',
  white: '#FFFFFF',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const fonts = {
  heading: 'Oswald_700Bold',
  headingMedium: 'Oswald_600SemiBold',
  body: Platform.select({ ios: 'System', default: undefined }),
} as const;
