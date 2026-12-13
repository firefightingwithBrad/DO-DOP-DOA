# First In Exam Prep

An iOS-first study app for the IFSTA Driver Operator reading list. Learners can see
what they need to read for each track, track their progress, keep private notes, and practice
with reviewed flashcards and quizzes as that material is approved.

Built with Expo (SDK 58), React Native, TypeScript and Expo Router. All data is bundled with the
app and all progress is stored on the device, so the app works fully offline. There is no
sign-in, sync or backend.

This is an independent study aid. It is not an official IFSTA publication.

## Run the app

Requirements: Node 20+ and npm. For the iOS Simulator you need a Mac with Xcode; otherwise use
the Expo Go app on an iPhone.

```bash
npm install
npm run ios        # iOS Simulator (Mac only)
npm start          # then scan the QR code with Expo Go on your phone
npm run web        # browser preview
```

Checks:

```bash
npm run typecheck  # TypeScript
npm run lint       # ESLint (expo lint)
npm test           # Jest: content validation, progress, persistence, practice, screens
npm run check      # all three
```

Small-phone and offline smoke test (uses a local Chrome; set `CHROME_PATH` if it is not at
`/usr/bin/google-chrome`):

```bash
npx expo export --platform web
node e2e/web-smoke.mjs dist e2e/screenshots
```

## Web version (GitHub Pages)

Every push to `main` runs `.github/workflows/deploy-web.yml`: it runs `npm run check`, exports
the web app with `EXPO_BASE_URL=/DO-DOP-DOA` (the repo's Pages path), and deploys `dist` to
https://firefightingwithbrad.github.io/DO-DOP-DOA/. The repo's Pages source must be set to
"GitHub Actions" (Settings > Pages).

`scripts/prepare-web.mjs` runs after the export. It adds `manifest.json`, the iOS
home-screen tags and icons (`assets/branding/web/`, made by `npm run icons`), and a `404.html`
copy of the app so links and refreshes on any screen work. To build it locally:

```bash
EXPO_BASE_URL=/DO-DOP-DOA npm run build:web
```

On an iPhone, open the URL in Safari, tap Share, then Add to Home Screen. It opens full screen
like an app. Progress is saved in the browser's storage on that phone; the home-screen app keeps
its own copy, separate from Safari tabs.

## Change the app name

The display name lives in one place: `brand.json` (`displayName`). `app.config.ts` and the
in-app header both read it.

## Replace the app icon

Icon files live in `assets/branding/`:

| File | Purpose |
| --- | --- |
| `icon-logo-source.jpg` | The approved logo (skull in a fire helmet, black on white, no text). The source for every icon. |
| `icon-artwork-transparent.png` | The logo cut out: white inside the outline, transparent outside. Built by the script. |
| `app-icon-1024.png` | Opaque 1024 × 1024 bundled icon (white background) used for iOS and the web favicon. |
| `icon-foreground.png` | Transparent foreground for the Android adaptive icon (white background), inside the safe zone. |
| `splash-icon.png` | The logo with a white outline, for the charcoal splash screen. |
| `play-store-icon-512.png` | 512 × 512 icon for the Google Play store listing (upload it in Play Console). |
| `icon-monochrome.png`, `notification-icon.png` | White silhouettes for the Android themed icon and notification bar. |

To replace the icon:

- If you have an **opaque 1024 × 1024 export**, save it as `assets/branding/app-icon-1024.png`.
  Done.
- If you have **black-on-white logo artwork**, save it as
  `assets/branding/icon-logo-source.jpg` and run `npm run icons`
  (needs Python 3 with Pillow: `python3 -m pip install pillow`). The script builds every icon
  above from it.

Then rebuild the native app (`npx expo prebuild --clean` or a new EAS build) to pick up the
new icon.

## Curriculum

`src/content/curriculum.json` is the source of truth for the reading list. It defines:

- `curriculumVersion`: shown on every track (currently "IFSTA reading list").
- `sources`: the IFSTA *Pumping and Aerial Apparatus Driver/Operator Handbook*, 4th Edition,
  and the *Colorado Commercial Driver's License Manual*, 2023 Printing.
- `readings`: one entry per chapter or section, with a stable, edition-specific ID such as
  `ifsta-paad-4e-ch02` or `co-cdl-2023-sec05`.
- `tracks`: Driver Operator (5 readings), Driver Operator Pumper (16) and Driver Operator
  Aerial (8), each listing its reading IDs.

Completion is stored per reading ID, so finishing IFSTA chapter 2 counts for both Driver
Operator and Pumper, and CDL section 5 counts for Pumper and Aerial. Each track's percentage
uses only its own assigned readings. A new edition gets new IDs, so old progress is never
counted against a different edition.

IFSTA chapter titles are left as `null` on purpose. Add a title only after checking it against
the 4th Edition; the app shows "Chapter N" until then.

## Add reviewed study content

All content is validated when the app loads and in `npm test`. Invalid content fails the tests
with a list of problems, so you never need to edit screens to add material.

### Links and study notes for a reading

In `src/content/curriculum.json`, add to a reading's `links` or `studyMaterials`:

```json
"links": [
  { "id": "cdl-sec05-official", "label": "Colorado CDL Manual, Section 5", "url": "https://…", "authorizedBy": "Training Officer name" }
],
"studyMaterials": [
  { "id": "sec05-summary", "title": "Air brake check summary", "body": "…", "reviewStatus": "reviewed", "reviewedBy": "Name", "reviewedOn": "2026-08-01" }
]
```

Only add URLs that the department is allowed to share. Links must use HTTPS. Study material
appears only when `reviewStatus` is `reviewed`.

### Flashcards and quiz questions

Add items to `src/content/practice/reviewed.json`:

```json
[
  {
    "id": "pumper-ch05-card-001",
    "kind": "flashcard",
    "readingId": "ifsta-paad-4e-ch05",
    "sourceRef": { "sourceId": "ifsta-paad-4e", "unit": 5, "pages": "pp. 120–121" },
    "reviewStatus": "reviewed",
    "reviewedBy": "Name",
    "reviewedOn": "2026-08-01",
    "front": "…",
    "back": "…"
  },
  {
    "id": "pumper-ch05-q-001",
    "kind": "multipleChoice",
    "readingId": "ifsta-paad-4e-ch05",
    "sourceRef": { "sourceId": "ifsta-paad-4e", "unit": 5 },
    "reviewStatus": "reviewed",
    "reviewedBy": "Name",
    "reviewedOn": "2026-08-01",
    "prompt": "…",
    "choices": [{ "id": "a", "text": "…" }, { "id": "b", "text": "…" }],
    "answerId": "a",
    "explanation": "…"
  }
]
```

Rules enforced by the validator:

- `id` is unique, lowercase kebab-case, and never reused once published (bookmarks and quiz
  history refer to it).
- `readingId` must exist, and `sourceRef` must match that reading's source and number.
- `reviewStatus` is one of `draft`, `in_review`, `reviewed`, `retired`. Reviewed items need
  `reviewedBy` and `reviewedOn`.
- Questions need at least two choices, and `answerId` must be one of them.

Only `reviewed` items appear in the app. To preview drafts in a development build, run with
`EXPO_PUBLIC_SHOW_UNREVIEWED=1 npm start`; this has no effect in production builds, and retired
items are never shown.

Test fixtures live in `src/content/practice/__fixtures__/` and are only used by tests. They are
clearly labeled `[TEST FIXTURE]` and are not training content.

## Go Mode (hands-free audio quizzing)

The **Go Mode** tab reads random reviewed questions aloud for workouts and driving: the question and its
A-D choices, a think-time pause (5-20 s), then the answer. Questions come from every reading in the chosen
track, each heard once before any repeats. Settings (track, think time, voice speed, choices, explanations,
flashcards, keep screen on) are saved on the device.

- Logic: `src/lib/go-mode.ts` (pool, shuffle, spoken script) and `src/lib/go-mode-engine.ts` (the player).
- Audio: `src/lib/go-mode-audio.ts` (native) and `go-mode-audio.web.ts` (browser speech).
- Native builds keep playing with the screen locked. The `expo-audio` config plugin adds iOS background
  audio and an Android media-playback foreground service; a silent loop keeps the session alive during
  the think time. iOS mixes with your music and lowers it only while speaking. Android shows play/pause in
  the notification and pauses other music while Go Mode runs. No microphone permission is requested.
- The web version speaks only while the page is open.
- Voice: the learner picks from the English voices installed on the device (`src/lib/voices.ts`), most natural
  first (Apple Premium/Enhanced, Google high-quality, browser Natural voices); novelty voices are hidden. The
  tab explains how to download free Premium voices on iPhone and Android.
- Pacing: questions and answers are spoken in parts (prompt, each choice, answer, explanation) with short
  pauses, later questions get a varied lead-in ("Next one."), the answer wording varies, and ranges and math
  are read aloud naturally ("120 to 140", "2 times 4 equals 8").

## Project layout

```
brand.json                    app display name and identifiers
app.config.ts                 Expo config (reads brand.json, icon paths)
assets/branding/              icon artwork
src/app/                      screens (Expo Router)
  (tabs)/index.tsx            Home: tracks, progress, Continue Studying
  (tabs)/practice.tsx         Practice: filters, bookmarked queue, recent quizzes
  track/[trackId].tsx         Track detail
  reading/[readingId].tsx     Reading detail and private note
  session/                    Flashcards, quiz, results
src/content/                  curriculum + practice JSON and the validator
src/lib/                      curriculum, practice and session logic
src/state/                    on-device state (AsyncStorage) and reducer
src/ui/                       theme and shared components
__tests__/                    Jest tests
e2e/web-smoke.mjs             small-phone and offline smoke test
```

## IFSTA chapter details and draft practice questions

`src/content/curriculum.json` now carries the title, page range and main section headings for
IFSTA chapters 1-19, checked against the 4th Edition table of contents. The reading screen
shows them under "In this chapter" so learners can find each topic in their own copy.

`src/content/practice/drafts/ifsta-paad-4e.json` holds original flashcards and multiple-choice
questions written from the facts in each chapter, each with a chapter and page reference. No
book text and no Chapter Review Questions are copied or reworded. Every item starts as
`"reviewStatus": "draft"`, so **production builds never show them** until they are approved.

Review workflow:

```bash
npm run review -- list                       # writes docs/review/draft-questions.md
npm run start:review                         # dev build that shows drafts, tagged "DRAFT"
# fix any wording directly in src/content/practice/drafts/ifsta-paad-4e.json, then:
npm run review -- approve --by "Your Name" ifsta-ch05-q-01 ifsta-ch05-card-02
npm run review -- approve --by "Your Name" --chapter 5    # a whole chapter
npm run review -- retire ifsta-ch05-q-03                  # drop an item
npm test                                                  # validates everything
```

Approving moves items into `src/content/practice/reviewed.json` with the reviewer's name and
date. Only those items appear for learners.

## Colorado CDL Manual sections and draft practice questions

The CDL readings (Section 2 Driving Safely, Section 5 Air Brakes, Section 11M Vehicle
Inspection Test) carry titles, page ranges and subsection headings checked against the June 2023
printing of the Colorado Commercial Driver License Manual (DR 2251), the free PDF on the
Colorado DMV website. The reading screen lists them under "In this section".

`src/content/practice/drafts/co-cdl-2023.json` holds original multiple-choice questions for
those three sections (30+ each), each with a section and page reference. New items start as
drafts and follow the same review workflow. Section 11M is stored as unit 11 with
`"unitSuffix": "M"`. CDL sections share numbers with IFSTA chapters 2, 5 and 11, so add
`--source co-cdl-2023` when approving by section (use `--chapter 11` for 11M):

```bash
npm run review -- approve --by "Your Name" --source co-cdl-2023 --chapter 5
```
