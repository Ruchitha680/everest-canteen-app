# Quickstart & Validation Guide: 013-order-ttl-clear-notifications

## Purpose

Prove that (a) orders are auto-removed via TTL 48 hours after being marked Done, and (b) placing an order notifies the User ("Your order is confirmed.") and the Chef ("New order placed") over FCM on web and Android.

## One-time infrastructure (after first deploy)

```bash
# From repo root, with firebase-admin credentials available (dev env via Infisical):
npm run ttl:enable
```

This script:
1. Mints a bearer token from the configured service-account credential.
2. Activates Firestore TTL on `orders.expireAt` (idempotent).
3. Backfills legacy `Done` orders missing `expireAt` with `now + 48h`.
4. Prints the resulting field policy state.

Expected output snippet:

```
✔ TTL policy ACTIVE on orders.expireAt
✔ Backfilled 12 legacy Done order(s)
```

## Android build (local-only file, by design)

`google-services.json` and the generated `client/android/` project are gitignored — each machine must place the file and prebuild.

```bash
cp /secret-path/google-services.json client/google-services.json   # never commit
cd client
npx expo prebuild -p android      # regenerates android/ with RNFirebase + notifee plugins
npm install                       # RNFirebase + notifee deps
# build/install a dev APK, e.g. gradlew installDebug, then attach a device
```

## Validation Scenarios

### S1 — Done order gains expireAt (+48h)

1. Mark an order Done as chef.
2. Check Firestore: document now has `completedAt` (ISO) and `expireAt` (Timestamp ≈ completedAt + 48h).
3. `Confirmed` orders have neither field.

### S2 — TTL deletes after expiry

1. Run `npm run ttl:enable` (activates policy).
2. Force a test `Done` order's `expireAt` into the past, or wait past the 48h window.
3. Within the TTL propagation window the document is deleted from Firestore and disappears from the user/chef views automatically.

### S3 — User + Chef receive clear order notifications (web)

1. Sign in as a user on web, place an order.
2. User's browser shows: "Order is Confirmed — Your order is confirmed · <items> (<total>)".
3. Chef's browser (registered FCM token) shows: "New order placed — <name> ordered: <items> (<total>)".
4. Confirm no console output appears during login/order in the browser devtools console.

### S4 — Android receives order notification over FCM

1. Build/install the dev APK (above), attach a device, grant notification permission.
2. Place an order as the user → device shows "Your order is confirmed.".
3. Sign in as chef on the device → placing an order notifies the chef "New order placed".

### S5 — Web back is safe on legal pages

1. Open a Privacy/Terms page directly (no history) on web.
2. Press the back chevron → navigates to Profile, no `GO_BACK not handled` error in console.

### S6 — Old nightly sweep is gone

1. Deployed functions list no longer contains `scheduledCleanup`.

## Deploy

```bash
# functions + hosting (IPv4-first recommended on flaky networks):
NODE_OPTIONS=--dns-result-order=ipv4first firebase deploy --only functions:api,onTicketCreated --project everest-canteen-71e5a
NODE_OPTIONS=--dns-result-order=ipv4first firebase deploy --only hosting:everest-canteen-71e5a --project everest-canteen-71e5a
npm run ttl:enable   # once, after deploy
```