import fs from 'node:fs';
import path from 'node:path';
import type { ExpoConfig } from 'expo/config';
import { AndroidConfig, withInfoPlist, withStringsXml, type ConfigPlugin } from 'expo/config-plugins';

import brand from './brand.json';

/**
 * App identity lives in brand.json so the display name can be changed in one place.
 * displayName is the full app name; homeScreenName is the short label under the icon on the
 * iPhone and Android home screens (store listing names are set in App Store Connect / Play Console).
 *
 * Icon artwork (see README "Replacing the app icon"):
 *  - assets/branding/app-icon-1024.png      opaque 1024x1024 export (required for the bundled icon)
 *  - assets/branding/icon-foreground.png    optional transparent artwork, used as the Android
 *                                           adaptive-icon foreground when present
 */
const BRANDING_DIR = path.join(__dirname, 'assets', 'branding');
const OPAQUE_ICON = './assets/branding/app-icon-1024.png';
const FOREGROUND_ICON = './assets/branding/icon-foreground.png';
const hasForeground = fs.existsSync(path.join(BRANDING_DIR, 'icon-foreground.png'));

/** Short label under the home-screen icon. Runs as a mod so it wins over the full app name. */
const withHomeScreenName: ConfigPlugin<string> = (cfg, label) => {
  cfg = withInfoPlist(cfg, (c) => {
    c.modResults.CFBundleDisplayName = label;
    return c;
  });
  return withStringsXml(cfg, (c) => {
    c.modResults = AndroidConfig.Strings.setStringItem(
      [{ $: { name: 'app_name', translatable: 'false' }, _: label }],
      c.modResults,
    );
    return c;
  });
};

// Web builds hosted under a subpath (GitHub Pages serves this repo at /DO-DOP-DOA) set
// EXPO_BASE_URL at export time. Leave it unset for local dev and native builds.
const baseUrl = process.env.EXPO_BASE_URL?.replace(/\/+$/, '') || undefined;

const config: ExpoConfig = {
  name: brand.displayName,
  slug: brand.slug,
  version: '1.0.0',
  orientation: 'portrait',
  icon: OPAQUE_ICON,
  scheme: brand.scheme,
  userInterfaceStyle: 'dark',
  backgroundColor: brand.colors.charcoal,
  ios: {
    bundleIdentifier: brand.iosBundleIdentifier,
    supportsTablet: false,
    icon: OPAQUE_ICON,
  },
  android: {
    package: brand.androidPackage,
    adaptiveIcon: {
      backgroundColor: brand.colors.charcoal,
      foregroundImage: hasForeground ? FOREGROUND_ICON : OPAQUE_ICON,
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'single',
    favicon: OPAQUE_ICON,
    name: brand.displayName,
    backgroundColor: brand.colors.charcoal,
  },
  plugins: [
    // Bundle every route up front (no lazy chunks) so all screens work offline, web included.
    ['expo-router', { asyncRoutes: { default: false, web: false } }],
    [
      'expo-splash-screen',
      {
        backgroundColor: brand.colors.charcoal,
        image: hasForeground ? FOREGROUND_ICON : OPAQUE_ICON,
        imageWidth: 160,
      },
    ],
    // Daily study reminders on native builds. The web build uses in-app and calendar reminders instead.
    ['expo-notifications', { color: brand.colors.charcoal }],
    // Go Mode (audio quizzing) keeps speaking with the screen locked: adds UIBackgroundModes "audio"
    // on iOS and a media-playback foreground service on Android. The app never records, so no
    // microphone permission is requested on either platform.
    ['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: true }],
    [withHomeScreenName, brand.homeScreenName],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
    ...(baseUrl ? { baseUrl } : {}),
  },
};

export default config;
