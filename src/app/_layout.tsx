import { Oswald_600SemiBold, Oswald_700Bold, useFonts } from '@expo-google-fonts/oswald';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AccessProvider, useAccess } from '@/state/AccessProvider';
import { ReminderSync } from '@/state/ReminderSync';
import { StudyProvider, useStudy } from '@/state/StudyProvider';
import { HeaderLogo } from '@/ui/HeaderLogo';
import { colors, fonts } from '@/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.red,
    background: colors.background,
    card: colors.background,
    text: colors.text,
    border: colors.border,
    notification: colors.red,
  },
};

function AppStack() {
  const { hydrated: studyHydrated } = useStudy();
  const { hydrated: accessHydrated } = useAccess();
  const hydrated = studyHydrated && accessHydrated;
  const [fontsLoaded, fontError] = useFonts({ Oswald_600SemiBold, Oswald_700Bold });
  const ready = hydrated && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.headingMedium },
        headerBackButtonDisplayMode: 'minimal',
        headerRight: () => <HeaderLogo />,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="track/[trackId]" options={{ title: 'Track' }} />
      <Stack.Screen name="reading/[readingId]" options={{ title: 'Reading' }} />
      <Stack.Screen name="session/flashcards" options={{ title: 'Flashcards' }} />
      <Stack.Screen name="session/quiz" options={{ title: 'Quiz' }} />
      <Stack.Screen name="session/results" options={{ title: 'Quiz Results' }} />
      <Stack.Screen name="test-date" options={{ title: 'Test Date & Reminders' }} />
      <Stack.Screen name="go-mode" options={{ title: 'Go Mode', gestureEnabled: false }} />
      <Stack.Screen name="unlock" options={{ title: 'Unlock', presentation: 'modal' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={navTheme}>
      <StudyProvider>
        <AccessProvider>
          <StatusBar style="light" />
          <ReminderSync />
          <AppStack />
        </AccessProvider>
      </StudyProvider>
    </ThemeProvider>
  );
}
