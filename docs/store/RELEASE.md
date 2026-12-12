# Releasing First In Exam Prep to the App Store and Google Play

The app is built and signed in the cloud with Expo's build service (EAS), so no Mac, Xcode or
Android Studio is needed. Store text, declarations and review notes are in
[store-listing.md](store-listing.md).

## What's already set up in the code

| Item | Where |
| --- | --- |
| App name "First In Exam Prep", home-screen label "First In" | `brand.json` |
| iOS bundle ID and Android package (permanent after first upload) | `brand.json` |
| Store version (`1.0.0`) | `app.config.ts` `version`; raise it by hand for each release |
| Build numbers | Counted by EAS (`appVersionSource: remote`, `autoIncrement`) |
| Icon, Android adaptive + themed icon, splash, notification icon | `assets/branding`, `scripts/build-icons.py` |
| Apple privacy manifest (required-reason APIs, no tracking, no data collected) | `app.config.ts` `PRIVACY_MANIFEST` |
| Export compliance ("no non-exempt encryption") | `app.config.ts` `ITSAppUsesNonExemptEncryption` |
| Background audio for Go Mode (iOS audio mode, Android media foreground service) | `expo-audio` plugin |
| Study reminders as local notifications, Android "Study reminders" channel | `src/lib/study-notifications.ts` |
| Unused Android permissions removed (storage, overlay, microphone) | `app.config.ts` `blockedPermissions` |
| Privacy policy and support pages (deployed with the web app) | `public/privacy.html`, `public/support.html` |
| In-app privacy policy link | Home tab, under the disclaimer |
| Paid unlocks (chapter 1 free; App Store / Google Play billing via `expo-iap`, Restore purchases) | `src/lib/access.ts`, `src/app/unlock.tsx`; store steps in [in-app-purchases.md](in-app-purchases.md) |
| Build profiles: `preview` (test installs) and `production` (store) | `eas.json` |

## One-time setup (owner)

1. **Apple Developer Program**: enroll at developer.apple.com/programs ($99/year). Enrollment can
   take a day or two to be approved.
2. **Google Play Console**: sign up at play.google.com/console ($25 once) and verify your identity.
   New personal accounts must run a **closed test with at least 12 testers for 14 days in a row**
   before the app can go public, so start this early.
3. **Expo account**: sign up free at expo.dev. The free plan includes a monthly allowance of
   cloud builds, which is plenty for this app.
4. **App Store Connect**: My Apps, "+", New App. Platform iOS, name "First In Exam Prep", bundle ID
   from `brand.json`, SKU `first-in-exam-prep`.
5. **Play Console**: Create app. Name "First In Exam Prep", app (not game), free.
6. **In-app purchases**: payments profile (Google), Paid Apps Agreement (Apple), then the three
   products. Step by step in [in-app-purchases.md](in-app-purchases.md).

## Building (run from the project folder)

```bash
npx eas-cli@latest login
npx eas-cli@latest init                 # links the project to your Expo account (first time only)
npx eas-cli@latest build --platform all --profile production
```

`init` may say it can't edit `app.config.ts` and print a project ID. Send that ID to Claude (or
add it as `extra: { eas: { projectId: "..." } }` in `app.config.ts`).

EAS asks to sign in to your Apple account the first time and creates the iOS certificates and
Android signing key for you. Let it manage them.

## Testing on real phones

- **iPhone:** `npx eas-cli@latest submit --platform ios --latest` uploads the build to App Store
  Connect. It appears in **TestFlight** after processing; install the TestFlight app and test.
- **Android:** the very first upload must be done by hand: download the `.aab` from the build page
  on expo.dev and upload it in Play Console under Testing, Internal testing. Later builds can use
  `npx eas-cli@latest submit --platform android --latest` once a Google service account key is
  set up (see the Expo "Submit to app stores" guide).

Check on each phone: Go Mode keeps talking with the screen locked; music ducks or pauses as
expected; study reminders arrive; the privacy policy link opens.

## Submitting

1. Fill in the listing, privacy answers and declarations from `store-listing.md`.
2. Add screenshots (6.9" iPhone; 2+ Android phone shots and a 1024 x 500 feature graphic).
3. Apple: pick the build, paste the review notes, Submit for Review (usually 1 to 3 days).
4. Google: closed test (12 testers, 14 days), then apply for production access and promote the
   build to Production.

## Each later release

1. Raise `version` in `app.config.ts` (for example `1.0.1`).
2. `npx eas-cli@latest build --platform all --profile production`, then submit as above.
