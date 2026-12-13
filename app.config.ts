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
 *  - assets/branding/splash-icon.png        logo with a white outline for the charcoal splash screen
 * The logo is black on white, so icon backgrounds are white.
 */
const BRANDING_DIR = path.join(__dirname, 'assets', 'branding');
const OPAQUE_ICON = './assets/branding/app-icon-1024.png';
const FOREGROUND_ICON = './assets/branding/icon-foreground.png';
const hasForeground = fs.existsSync(path.join(BRANDING_DIR, 'icon-foreground.png'));
const SPLASH_ICON = './assets/branding/splash-icon.png';
const ICON_BACKGROUND = '#FFFFFF';
// White-on-transparent versions of the logo, built by scripts/build-icons.py (Android only).
const MONOCHROME_ICON = './assets/branding/icon-monochrome.png';
const NOTIFICATION_ICON = './assets/branding/notification-icon.png';

/**
 * Apple "required reason" API declarations for the App Store privacy manifest (PrivacyInfo.xcprivacy).
 * Apple doesn't always read the manifests that ship inside static CocoaPods libraries, so the reasons
 * those libraries declare are repeated here (React Native, AsyncStorage and the expo-* modules).
 * The app collects no data and does no tracking.
 */
const PRIVACY_MANIFEST = {
  NSPrivacyTracking: false,
  NSPrivacyTrackingDomains: [],
  NSPrivacyCollectedDataTypes: [],
  NSPrivacyAccessedAPITypes: [
    { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] },
    {
      NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
      NSPrivacyAccessedAPITypeReasons: ['C617.1', '0A2A.1', '3B52.1'],
    },
    { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace', NSPrivacyAccessedAPITypeReasons: ['E174.1', '85F4.1'] },
    { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime', NSPrivacyAccessedAPITypeReasons: ['35F9.1'] },
  ],
};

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
  // The version people see in the stores. Raise it by hand for each store release (1.0.1, 1.1.0...).
  // Build numbers (iOS buildNumber, Android versionCode) are counted by EAS: see eas.json.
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
    infoPlist: {
      // The app uses no encryption beyond Apple's own (HTTPS), so App Store Connect can skip the
      // export-compliance question on every upload.
      ITSAppUsesNonExemptEncryption: false,
    },
    privacyManifests: PRIVACY_MANIFEST,
  },
  android: {
    package: brand.androidPackage,
    adaptiveIcon: {
      backgroundColor: ICON_BACKGROUND,
      foregroundImage: hasForeground ? FOREGROUND_ICON : OPAQUE_ICON,
      monochromeImage: MONOCHROME_ICON,
    },
    // Permissions Expo adds by default that this offline app never uses. Keeping them out avoids
    // extra Play Console declarations and a scarier install page.
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.RECORD_AUDIO',
    ],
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
        image: SPLASH_ICON,
        imageWidth: 180,
      },
    ],
    // Daily study reminders on native builds. The web build uses in-app and calendar reminders instead.
    ['expo-notifications', { icon: NOTIFICATION_ICON, color: brand.colors.red }],
    // Go Mode (audio quizzing) keeps speaking with the screen locked: adds UIBackgroundModes "audio"
    // on iOS and a media-playback foreground service on Android. The app never records, so no
    // microphone permission is requested on either platform.
    ['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: true }],
    // One-time unlocks sold through App Store and Google Play billing (see src/lib/access.ts).
    // Adds Google Play's BILLING permission; on iOS, In-App Purchase needs no extra entitlement.
    'expo-iap',
  ],
  extra: {
    // Links the app to the "first-in-exam-prep" project on expo.dev for cloud builds (EAS).
    eas: { projectId: 'dde19e63-b4c7-456d-84dd-acab1ed6195f' },
  },
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
    ...(baseUrl ? { baseUrl } : {}),
  },
};

export default withHomeScreenName(config, brand.homeScreenName);
