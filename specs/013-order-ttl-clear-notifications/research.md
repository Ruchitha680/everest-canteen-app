# Research Notes: Firestore TTL + Android FCM

## Firestore native TTL

- Firestore TTL automatically deletes documents when a **timestamp field** passes a retained age. The policy is configured per **collection group** / field via the Firestore field-config API (not through firebase-admin's Firestore client).
- REST endpoint to activate the policy:

  ```
  PATCH https://firestore.googleapis.com/v1/projects/{project}/databases/{db}/collectionGroups/orders/fields/expireAt
  body: { "ttlConfig": { "state": "ACTIVE" } }
  ```

- A **bearer token** minted from the firebase-admin service-account credential (`ServiceAccountCredential.getAccessToken()`) authorizes the PATCH; the function/service-account identity has Firestore admin within the project.
- TTL only deletes documents that **have the field**. Docs missing `expireAt` (e.g. pre-feature `Done` orders) are never deleted → the one-time backfill stamps them.
- Deletion is asynchronous (typically within 24h of the timestamp passing) and does NOT traverse Firestore security rules; client `onSnapshot` subscribers see removal automatically.
- Enabling/disabling TTL is idempotent; re-running the script is safe.

## Android FCM (no Expo push)

- `firebase/messaging` (Firebase **JS** SDK) is web-browser-only — it cannot obtain a device token on React Native / Expo native.
- Android FCM requires the native Firebase Android SDK via `@react-native-firebase/app` + `@react-native-firebase/messaging` (Expo config plugins; the `app` plugin wires the `google-services` gradle plugin, which needs a local `google-services.json` — never committed per project decision).
- RNFirebase does **not** render notifications itself. To display a notification on Android (foreground, background, and quit states) the standard companion is `@notifee/react-native`.
- Token from `messaging().getToken()` is a raw FCM device token — identical token format to web FCM tokens, so firebase-admin `messaging.send({ token })` delivers to both. Storing both under kind `'web'` requires zero server delivery changes.
- Expo Go cannot host native modules → FCM token registration only works in a dev/standalone build; documented in quickstart.

## Web path (unchanged)

- Web keeps the Firebase JS SDK `/firebase-messaging-sw-v3.js` service worker + `getToken()` and the `POST /api/v1/users/fcm-token {token, kind:'web'}` registration. Only client-side console.log trimming touches this path.