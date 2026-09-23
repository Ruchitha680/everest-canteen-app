# Feature Specification: Order TTL Cleanup + Clear FCM Order Notifications

**Feature Branch**: `feature/order-ttl-clear-notifications`

**Created**: 2026-08-30

**Status**: Approved

**Input**: User description:

> Fix order cleanup and add clear notifications for both User and Chef when an order is placed.

**Acceptance Criteria**

1. Orders should be automatically removed after 72 hours using TTL.
2. When a user successfully places an order, both User and Chef should receive a notification.
3. User notification should clearly say "Your order is confirmed."
4. Chef should receive a clear notification that a new order has been placed.
5. Notifications should be shown clearly without affecting the existing order flow.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Orders Auto-Removed 72 Hours After Completion (Priority: P1)

Once an order is marked `Done` (delivery), Firestore's native TTL deletes that order document 72 hours later. Confirmed (ongoing) orders are never touched. The existing nightly 10 PM IST sweep (spec 011) is removed — TTL is the single cleanup mechanism.

**Why this priority**: Core acceptance criterion #1 and replaces the old age-agnostic sweep.

**Independent Test**: Create an order, mark it Done, set/observe `expireAt = completedAt + 72h`, fast-forward TTL (or inspect the TTL policy state via the enable script), verify the document is gone after expiry and that `Confirmed` orders keep `expireAt` absent.

**Acceptance Scenarios**:

1. **Given** a `Done` order, **When** it is completed, **Then** the order document gains `completedAt` (ISO string) and `expireAt` (Firestore Timestamp) equal to `completedAt + 72 hours`.
2. **Given** a `Confirmed` order, **When** it is placed, **Then** it has no `expireAt` (TTL never deletes ongoing orders).
3. **Given** the order TTL policy, **When** Firestore applies the TTL, **Then** any order whose `expireAt` has elapsed is deleted automatically.
4. **Given** existing `Done` orders that predate the feature, **When** the backfill runs, **Then** all of them receive `expireAt = now + 72h` (so legacy orders are not stranded).
5. **Given** the feature, **When** the old nightly sweep would have run, **Then** no `scheduledCleanup` function deletes orders anymore.

### User Story 2 - User Receives "Your order is confirmed." (Priority: P1)

When a user successfully places an order, the ordering user receives a push notification whose body clearly reads "Your order is confirmed." delivered over Firebase Cloud Messaging — web browser tokens and Android FCM device tokens.

**Why this priority**: Acceptance criteria #2 and #3.

**Independent Test**: Place an order on web and on Android; verify a push arrives on the ordering device with the exact wording.

**Acceptance Scenarios**:

1. **Given** a user places an order, **When** the notification is sent, **Then** the user's device receives a FCM notification with title "Order is Confirmed" and body starting "Your order is confirmed · <items> (<total>)".
2. **Given** a web user, **When** they place an order, **Then** the notification targets the ordering device's web FCM token.
3. **Given** an Android user with an FCM token, **When** they place an order, **Then** the notification reaches the Android device via FCM (no Expo push).
4. **Given** the order flow, **When** the notification is sent, **Then** the order creation/HTTP flow is never blocked or rolled back by a notification failure.

### User Story 3 - Chef Receives Clear "New order placed" (Priority: P1)

When any user places an order, the Chef's registered devices receive a clear FCM notification that a new order has been placed, including who ordered and the items.

**Why this priority**: Acceptance criteria #2 and #4.

**Acceptance Scenarios**:

1. **Given** a Chef with registered web FCM tokens, **When** an order is placed, **Then** the Chef receives title "New order placed" with body "<name> ordered: <items> (<total>)".
2. **Given** a Chef with an Android FCM token, **When** an order is placed, **Then** the Chef's Android device receives the same notification via FCM.

### User Story 4 - No Console Output During Normal Operations (Priority: P2)

Normal operations — login, placing an order, navigating back from a legal page opened without history — produce zero console output from the client (web and Android). Fatal-error logging remains one line.

**Why this priority**: Follow-up to PR #60 cleanup; ensures the remaining 14 notification-module console statements are removed and the web back button no longer emits a `GO_BACK not handled` warning.

**Acceptance Scenarios**:

1. **Given** a web login, **When** FCM token registration runs, **Then** no `[FCM]`/`[Notification]` console logs are emitted.
2. **Given** a legal page opened with no navigation history on web, **When** back is pressed, **Then** no `GO_BACK not handled` error appears (falls back to Profile).
3. **Given** a logout flow, **When** token cleanup runs, **Then** no warn/error console output is emitted.

---

## Edge Cases

- TTL field missing on a `Done` order (e.g. created before feature) → covered by the one-time backfill; TTL only deletes docs that carry `expireAt`.
- Order placed, notification send fails → failure is caught/logged once server-side; the order and HTTP response are unaffected (existing FR-008 behavior preserved).
- Android without `google-services.json` at build time → native build fails; documented in quickstart (file is deliberately not committed).
- Expo Go on Android → no FCM token available; user/chef simply receive web notifications until a dev build is installed (same caveat as before, now with FCM instead of Expo push).
- `GO_BACK` on web where `canGoBack()` is true → normal `router.back()`.

## Requirements *(mandatory)*

### Functional Requirements

- FR-001: Firestore TTL policy is active on `orders.expireAt` (enabled once via the bootstrap script; verified by the script output).
- FR-002: `transitionOrderToDone` writes `status: 'Done'`, `completedAt` (ISO), and `expireAt` (Timestamp, `completedAt + 72h`).
- FR-003: `Confirmed` orders never carry `expireAt`.
- FR-004: Legacy `Done` orders get `expireAt` via a one-time backfill.
- FR-005: The old nightly sweep (`scheduledCleanup`, `cleanupDoneOrders`, `listDoneOrdersForDeletion` and its tests) is removed.
- FR-006: Order-placed notifications deliver over Firebase Cloud Messaging only (firebase-admin messaging for web + Android tokens); no Expo push in the order path.
- FR-007: User order notification body begins with "Your order is confirmed."
- FR-008: Chef order notification title is "New order placed" with body "<name> ordered: <items> (<total>)".
- FR-009: Notification sends are failure-isolated (never block/rollback the order).
- FR-010: Android push token registration uses FCM (`@react-native-firebase/messaging`) instead of `expo-notifications`; notifications display via `@notifee/react-native`.
- FR-011: Client emits no console output during normal operations; the web legal back button is guarded with `canGoBack()`.
- FR-012: Web notification path (service worker v3 + Firebase JS SDK) is unchanged.

### Non-Functional / Constraints

- No new server dependencies.
- `google-services.json` is intentionally NOT committed; build steps documented.
- All quality gates green: `npm run test:server`, `npm run test:client`, both typechecks, both lint and format checks.
- TTL enable + backfill are one-time infra steps documented in `quickstart.md` and executed after first deploy.