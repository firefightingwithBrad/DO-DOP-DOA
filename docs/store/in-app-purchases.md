# In-app purchases: setup steps

The app is free to download. Chapter 1 of every book is free on the Study and Practice tabs.
Everything else is unlocked with one of three one-time purchases ("non-consumable" on Apple,
"one-time product" on Google). There are no subscriptions.

## The three products

Type the **Product ID** exactly as shown, in both stores. Product IDs can never be changed or reused,
and the app looks for these exact IDs.

| Product ID | Name shown to buyers | What it unlocks | Suggested price |
|---|---|---|---|
| `firefighter_unlock` | Firefighter I & II | Every Firefighter I and II chapter, plus Go Mode | $19.99 |
| `driver_operator_unlock` | Driver Operator | Driver Operator, Pumper and Aerial (with their CDL Manual sections), plus Go Mode | $14.99 |
| `everything_unlock` | Everything | Both of the above | $27.99 |

Description to paste (both stores, change the name for each):
`Unlocks every Firefighter I & II chapter, all of their practice questions, and Go Mode. One-time purchase.`

Prices live only in the stores. Change them any time there; no app update is needed.

## Before you start: get set up to be paid

- **Google:** Play Console > Setup > **Payments profile**. Create or link a payments profile and add
  your bank account. Google needs this before you can sell anything.
- **Apple:** App Store Connect > **Business**. Accept the **Paid Apps Agreement**, then add your bank
  account and fill in the tax forms (W-9 for the US). Purchases can't be created or tested until
  the agreement shows **Active**.

## Google Play Console

1. Upload a build that includes in-app purchases first. Google only shows the products page after an
   app with billing has been uploaded to a testing track (internal testing is fine). Use a build made
   **after** this change was merged.
2. Open the app > **Monetize with Play** > **Products** > **One-time products** > **Create one-time product**.
3. Product ID: `firefighter_unlock`. Name: `Firefighter I & II`. Paste the description.
4. Add a **purchase option** of type **Buy**, set the price ($19.99 in the US; let Google convert the
   other countries), and save.
5. Click **Activate**.
6. Repeat for `driver_operator_unlock` and `everything_unlock`.
7. To test without being charged: Setup > **License testing**, add your Google account email. Then buy
   in the internal-testing app: Google shows "Test card, always approves".

## App Store Connect

1. Open the app > **Monetization** > **In-App Purchases** > **+**.
2. Type: **Non-Consumable**. Reference name: `Firefighter I & II`. Product ID: `firefighter_unlock`.
3. **Availability:** all countries. **Price schedule:** $19.99 (Apple fills in other countries).
4. **App Store Localization** (English U.S.): Display name `Firefighter I & II`, paste the description.
5. **Review information:** a screenshot of the Unlock screen from the app, and this note:
   `Open the Study tab, tap any chapter after Chapter 1, then tap the unlock button. Restore purchases is on the same screen.`
6. Save. Repeat for `driver_operator_unlock` and `everything_unlock`.
7. **The first purchases must go to review together with an app version.** On the version page,
   scroll to **In-App Purchases and Subscriptions**, click **+**, tick all three, then submit the version.
8. To test before release: Users and Access > **Sandbox** > add a test Apple ID, then buy in the
   TestFlight build. You won't be charged.

## What the app does

- Locked chapters show a lock. Tapping one opens the Unlock screen with the store's real price.
- **Restore purchases** is on the Unlock screen (Apple requires it) and is linked from the Study tab.
- Purchases are remembered on the device so the app keeps working offline, and re-checked with the
  store each time the app opens, which also removes refunded purchases.
- The website version (GitHub Pages) shows the same free chapters, but can't take payments: its
  Unlock screen tells people to get the app.
- Developer builds can open everything with `EXPO_PUBLIC_UNLOCK_ALL=1`, for screenshots and content
  review. Store builds ignore it.
