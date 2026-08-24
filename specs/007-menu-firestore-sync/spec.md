# Feature Specification: Menu Firestore Sync (Saved & Shared Live Menu)

**Feature Branch**: `feature/menu-firestore-sync`

**Created**: 2026-08-24

**Status**: Draft

**Input**: User description: "Chef-side changes (add, edit, delete, hide/show)
must be SAVED permanently — pick whichever storage is best for this app long-term
— and those changes must reflect on the user side everywhere, not just the same
browser."

## Context

Today the menu lives in AsyncStorage (`menu.items.v1`) behind a single service
(`client/src/features/menu/services/menuStorage.ts`). That makes changes survive
a refresh **on one device only**; two different browsers, incognito windows, or
devices can never see each other's changes because local storages are isolated.
This feature moves the source of truth to Cloud Firestore so every client shares
one live menu, while AsyncStorage is demoted to an offline cache.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chef edits publish to every device (Priority: P1)

Ramesh adds, edits, hides, or deletes a menu item on his device. The change is
saved to the shared backend (not just his browser) and appears on every other
signed-in device viewing the menu within moments, without anyone reloading.

**Why this priority**: Cross-device propagation of chef changes is the entire
point of the feature and the fix for the reported bug.

**Independent Test**: Open the app as chef in one browser profile and as user in
another profile/device → chef performs each mutation → verify the user view
updates without reload.

**Acceptance Scenarios**:

1. **Given** a chef and a user session on separate devices/browsers, **When**
   the chef saves a new item, **Then** it appears in the user view without any
   reload or manual refresh.
2. **Given** the same setup, **When** the chef renames/re-prices an item,
   **Then** the updated name/price shows for users within seconds.
3. **Given** the chef deletes an item, **Then** it disappears from every user
   view without crashing screens that previously rendered it.
4. **Given** the chef hides an item, **Then** users see it greyed out with the
   "Unavailable" badge exactly as today.
5. **Given** any chef change, **When** a user fully closes and reopens the app
   later, **Then** the reopened app shows the post-change menu (persisted, not
   reverted to seed).

---

### User Story 2 - Users always load the authoritative menu (Priority: P1)

An employee opens the app on a fresh browser or new phone. Instead of built-in
seed data, the app loads the real current menu from the shared backend. If the
network is unavailable, the app still renders instantly from the last cached
copy rather than a blank screen.

**Why this priority**: Users on new devices are the second half of "saved"
— data must outlive any single device.

**Independent Test**: Clear site data (fresh browser) → sign in as user →
confirm the menu matches what the chef last saved; then repeat with network
disconnected and confirm the cached menu still renders.

**Acceptance Scenarios**:

1. **Given** a fresh browser with no local cache, **When** a user signs in,
   **Then** the menu shown comes from the shared store (includes chef-created
   items, excludes deleted ones).
2. **Given** the network drops after a successful load, **When** the user
   reopens the app, **Then** the last-known menu renders from local cache.
3. **Given** connectivity restored, **Then** the view converges to the latest
   shared state automatically.

---

### User Story 2b - Chef writes are trusted-server writes (Priority: P2)

Menu mutations travel through the Express API on Firebase Functions using the
admin SDK. Client apps hold **read-only** database access; attempting a direct
client-side write fails. This keeps the constitution's layered architecture
(routes → controllers → services) and prevents spoofed menus.

**Why this priority**: Security/architecture correctness matters, but it can be
layered onto Story 1's pipeline without changing user-visible outcomes.

**Independent Test**: Attempt a direct Firestore write from client config →
denied by rules; call the API without chef authority → 4xx response.

**Acceptance Scenarios**:

1. **Given** the public client Firebase config, **When** any code attempts a
   Firestore write, **Then** security rules reject it.
2. **Given** a request to a menu-mutation endpoint lacking chef credentials,
   **Then** the API responds with an authentication/authorization error and
   changes nothing.

---

### User Story 3 - One-time idempotent seeding (Priority: P3)

The first deployment against an empty database bootstraps it from the existing
static dataset (`menuData.ts`) so the app is usable immediately. Re-running or
restarting never duplicates items or overwrites chef-made changes.

**Why this priority**: Convenience/migration step; harmless if manual.

**Independent Test**: Point dev at an empty database → launch → seeded menu
appears; relaunch → no duplicates; make a chef change → relaunch → change
survives.

**Acceptance Scenarios**:

1. **Given** an empty menu collection, **When** any client loads the menu,
   **Then** the seed dataset is written once and served.
2. **Given** a populated collection with chef modifications, **When** seeding
   logic runs again, **Then** nothing is overwritten or duplicated.

## Edge Cases

- Chef loses connectivity mid-edit → the edit is not silently lost or half-applied;
  the UI surfaces a clear failure and the local view stays consistent until retry.
- Two rapid edits to the same item → item-level last-write-wins; no corrupted
  merge states.
- Item deleted while a user holds a quantity in cart → cart entry remains but the
  card renders as unavailable (no crash); deeper cart policy stays out of scope.
- Backend unreachable at launch → cached menu renders; screens never blank-crash.
- Invalid payload sent to mutation endpoint → 400 with existing validation rules;
  stored data untouched.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-1**: ALL menu reads/writes flow through the existing single storage
  service (`menuStorage.ts` interface); components/context/screens MUST NOT
  import Firestore or fetch wrappers directly.
- **FR-2**: Chef mutations MUST be persisted to the shared backend (Firestore)
  via the Express API layer on Firebase Functions (admin SDK), keeping the
  constitution's routes → controllers → services layering.
- **FR-3**: User-facing clients MUST observe live updates (Firestore snapshot
  listeners) so cross-device reflection completes without reload, targeting
  under 2 seconds end-to-end.
- **FR-4**: Firestore security rules MUST allow client reads and deny all
  client writes; only the server (admin SDK) writes.
- **FR-5**: AsyncStorage continues to hold the last-known menu as an offline
  cache and first-paint source; the live listener reconciles over it.
- **FR-6**: Seeding from `menuData.ts` MUST be idempotent (safe to repeat,
  never clobber chef changes).
- **FR-7**: The `MenuItem` type, UI, testIDs, and existing behaviors (skeleton
  images for photo-less items, unavailable styling, category filters, search)
  MUST remain unchanged.
- **FR-8**: All Firebase/env configuration follows Constitution secret rules
  (public client config allowed in env; admin/service-account keys never in
  client env; never commit keys).

### Key Entities

- **MenuItem (document)**: id, categoryId, name, description, price (INR),
  imageUrl (nullable), isAvailable, minQuantity (nullable), updatedAt.
  Mirrors today's client type 1:1 so the swap is invisible to UI code.
- **Menu collection**: single-canteen v1 layout — one flat collection of menu
  items (branch/region scoping deferred; see Open Questions).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A chef mutation made on device A is visible on device B without
  user action within 2 seconds under normal connectivity.
- **SC-002**: A brand-new browser/device signs in and displays the shared menu
  (not seed defaults) once any chef change exists.
- **SC-003**: Direct client-side Firestore write attempts are rejected (rules)
  and non-chef API mutation attempts are rejected (API 401/403).
- **SC-004**: With zero connectivity, the app launches showing the last cached
  menu instead of an error/blank state.
- **SC-005**: All quality gates stay green: client + server tests (including
  new integration tests), typecheck, lint, format.

## Assumptions

- Single canteen/branch for v1 ("everest-hq"); multi-branch scoping is future
  work but the schema should not preclude it.
- Dev runs against a dedicated Firebase project (or emulator suite) configured
  via env vars; production rollout is a separate operational task.
- Role/auth hardening arrives with spec 003-email-registration-verification;
  until then the mutation endpoint accepts the established temporary chef
  credential mechanism (clearly stubbed, per existing patterns).

## Resolved Decisions (was: Open Questions)

1. **Offline chef edits** → v1 keeps the optimistic local change and warns
   once that the shared store is unreachable; a visible retry/queue UX is
   recorded as a follow-up, not silently dropped.
2. **Pre-auth write guard** → accepted as a temporary stub: mutating API
   calls require the `x-menu-write-token` header when `MENU_WRITE_TOKEN`
   (server) / `EXPO_PUBLIC_MENU_WRITE_TOKEN` (client) is configured. The
   guard FAILS CLOSED when no token is configured — local development must
   explicitly opt out via `MENU_WRITE_ALLOW_OPEN=on` (Infisical dev env) —
   so an unconfigured deployment never leaves mutations open (PR #18
   review). Replaced by spec 003 tokens later.
3. **Collection shape** → flat `menuItems` collection now, every record
   carrying a reserved `branchId: "everest-hq"` so multi-branch scoping can
   be added without a migration.

## Implementation Notes

- Server store auto-selects **Firestore** when Firebase env vars exist
  (`FIREBASE_SERVICE_ACCOUNT` / `FIREBASE_PROJECT_ID` / `GCLOUD_PROJECT`),
  else an explicit in-memory dev store with a startup warning; override
  with `MENU_STORE=inmemory|firestore`.
- Client remote traffic is opt-in via `EXPO_PUBLIC_MENU_REMOTE_SYNC=on`;
  live updates arrive by polling `GET /api/v1/menu/items` every 2s plus the
  existing same-browser `storage` events. Firestore snapshot listeners are
  the planned web-only upgrade once the client SDK init lands.

## Review & Acceptance Checklist

- [ ] Chef add/edit/delete/hide on one browser reflects in an independent
      browser profile and on Android without reload
- [ ] Fresh-browser user sees the shared (post-change) menu
- [ ] Offline launch renders cached menu; no blank screens
- [ ] Security rules deny client writes (verified test/probe)
- [ ] Re-seeding never duplicates or overrides chef changes
- [ ] All quality gates green (tests, typecheck, lint, format both sides)
