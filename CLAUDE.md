# First In Exam Prep

Firefighter exam study app for iOS and Android. Expo SDK 58, React Native, TypeScript, Expo Router. Offline, no accounts, no backend. This repository is public: never commit secrets, promo codes, or business or personal details.

@AGENTS.md

## Commands

```bash
npm ci
npm start               # dev server
npm run check           # typecheck, lint and tests; run before every PR
npm run build:web       # web export to dist/
npm run review -- list  # list draft questions (also: approve, retire)
npm run icons           # rebuild icons (needs Python 3 and Pillow)
```

Dev-only flags, ignored in production builds: `EXPO_PUBLIC_UNLOCK_ALL=1` opens paid content, `EXPO_PUBLIC_SHOW_UNREVIEWED=1` shows drafts.

## Architecture

- `src/app/`: screens. Tabs are Study (`index`), Practice, Go Mode and Progress. Other routes: `track`, `reading`, `session`, `go-mode`, `test-date`, `unlock`.
- `src/content/`: `curriculum.json` (programs, tracks, sources, readings), `practice/reviewed.json` (the live question bank), `practice/memory-aids.json`, and `schema.ts`, which validates it all at startup and in tests.
- `src/lib/`: logic with no UI. `*.web.ts` files replace the native version on web.
- `src/state/`: `StudyProvider` (reducer, saved to AsyncStorage), `AccessProvider` (purchases), `ReminderSync` (notifications).
- `brand.json` holds the name, ids and scheme. `app.config.ts` holds native config.

## Rules

- Every feature must work in the native iOS and Android builds and meet store guidelines. The web version is only a preview with free content.
- Never change these, because it would break purchases, saved progress or store listings: product ids in `src/lib/access.ts`, `com.firstinexamprep.app`, the storage keys (`driver-operator-study/state`, `first-in.unlocks.v1`), and published reading and question ids.
- Chapter 1 of every book is free. Go Mode needs any unlock. The product ids must match both stores.
- Never invent questions, chapter titles, explanations or links. Only `reviewStatus: "reviewed"` items ship, and only the owner approves items.
- Don't copy or reword textbook text or its review questions. Write original questions with page references.
- Every reviewed item needs a memory aid: 240 characters at most, with no new facts.
- In app text, don't use "Colorado", "CBFPD", "July 2026" or "tender" (say "mobile water supply apparatus"). Keep "Firefighting with Brad" out of the title and branding.
- Keep Firefighter I and II ahead of Driver Operator everywhere. Keep the Study tab uncluttered.
- Go Mode uses the phone's own voices, with no paid or recorded audio. On web, call `speechSynthesis` directly in the tap handler, or Safari stays silent.

## Shipping

- Merging to `main` runs the checks and deploys the web version, including the privacy and support pages that the store listings link to. Get the owner's OK before merging.
- Store builds run on EAS and need the owner's sign-in: `npx eas-cli@latest build --platform ios|android --profile production`. Raise `version` in `app.config.ts` first; EAS counts build numbers. Don't add an `owner` field.
- See `docs/store/RELEASE.md`, `docs/store/in-app-purchases.md` and `docs/store/store-listing.md`.

## Known gaps

- `e2e/web-smoke.mjs` is out of date: it stops at a CDL section that now needs an unlock. `npm run check` is the reliable check.
- Parts of `README.md` describe an early version (Driver Operator only, no chapter titles). Trust the code.
