# Feature Specification: Cart Persistence

**Feature Branch**: `011-cart-persistence`

**Created**: 2026-08-25

**Status**: Draft

**Input**: User description: "Fix cart persistence in the React Native (Expo) app.
Currently, when the user refreshes, reloads, or restarts the app, cart items
disappear because cart state only lives in memory (React context state). Persist
cart state to local device storage so items survive app restarts, reloads, and
cold starts. Save automatically on every cart mutation with debounced writes.
Load persisted cart before the cart screen renders so there is no flash of an
empty cart. Validate stored data and fall back to empty cart on malformed data.
Namespace storage per signed-in user so carts do not leak between accounts.
Clear persisted cart on explicit clear-cart and checkout completion. All
user-facing messages must come from the existing strings catalog."

## Clarifications

### Session 2026-08-25

- Q: How should the cart handle the async load from storage on restart?
  → A: Silent load. AsyncStorage completes in under 50ms on device. The
  existing font-loading gate in `_layout.tsx` (returns `null` until fonts load)
  masks the async load window. No loading indicator is added; CartValue
  interface stays unchanged.
- Q: Should the cart validate stored item IDs against the live menu, or only
  check the JSON data shape?
  → A: Shape-only validation. The persistence layer checks that the stored
  value is a JSON object where every key is a string and every value is a
  finite non-negative integer. No cross-reference against menu data. Stale
  item IDs remain in the cart until the user removes them manually.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cart items survive app restart (Priority: P1)

A member adds several items to their cart, closes the app completely, and
reopens it later. The cart screen shows exactly the items and quantities they
had before closing, with no manual restoration step required.

**Why this priority**: This is the core value of the feature — without it the
cart resets on every launch and members lose their selections.

**Independent Test**: Add items to cart → force-close the app → reopen → verify
all items and quantities are restored.

**Acceptance Scenarios**:

1. **Given** a member has 3 items in the cart, **When** the app is fully closed
   and reopened, **Then** all 3 items appear with their correct quantities.
2. **Given** a member adjusts an item's quantity to 5, **When** the app is
   restarted, **Then** the quantity is 5, not the original add quantity.
3. **Given** a member has items in the cart, **When** the browser tab is
   refreshed (web) or the app is killed and relaunched (Android), **Then** the
   cart is identical before and after.
4. **Given** the device is offline when items are added, **When** the app is
   restarted while still offline, **Then** the cart is fully restored from local
   storage.

---

### User Story 2 - Cart items persist during hot reload (Priority: P1)

A member is actively adding items and the development server triggers a hot
reload, or the web page refreshes. The cart state is immediately available
with no visible empty-cart flash.

**Why this priority**: Developers and web users experience frequent reloads;
flashing an empty cart erodes trust even when persistence technically works.

**Independent Test**: Add items → trigger hot reload or page refresh → verify
cart renders immediately with no empty flash.

**Acceptance Scenarios**:

1. **Given** a member has items in the cart, **When** a hot reload occurs,
   **Then** the cart screen renders with persisted items before any paint of an
   empty state.
2. **Given** persisted cart data exists, **When** the cart provider mounts for
   the first time in a session, **Then** loading completes before any cart UI
   renders.

---

### User Story 3 - Clear cart and checkout clear persisted data (Priority: P1)

A member taps "Clear Cart" on the orders screen or completes a successful
checkout. After either action, the persisted cart is empty. A subsequent app
restart shows an empty cart.

**Why this priority**: If cleared carts reappear on restart, the feature would
actively harm the experience.

**Independent Test**: Add items → clear cart → restart app → verify cart is
empty. Add items → complete checkout → restart → verify cart is empty.

**Acceptance Scenarios**:

1. **Given** a member has items, **When** they tap "Clear Cart," **Then** the
   persisted cart is emptied and a restart shows no items.
2. **Given** a member completes a checkout successfully, **When** the order
   confirmation renders, **Then** the persisted cart is emptied and a restart
   shows no items.
3. **Given** the clear-cart action, **When** the member returns to the menu and
   adds new items, **Then** those new items persist correctly for the next
   restart.

---

### User Story 4 - Per-user cart isolation (Priority: P2)

On a shared device, two members sign in with different accounts. Each member
sees only their own cart — never the other person's items — and signing out
does not expose the previous user's cart to the next user.

**Why this priority**: Prevents data leakage between accounts; important when
the app is used on shared devices (e.g., a canteen kiosk or family tablet).

**Independent Test**: Sign in as User A, add items, sign out → sign in as User
B → verify User B has an empty cart → add items as User B, sign out → sign in
as User A → verify User A's original items are restored.

**Acceptance Scenarios**:

1. **Given** User A has items in the cart, **When** User A signs out and User B
   signs in, **Then** User B sees an empty cart.
2. **Given** User B adds items, **When** User B signs out and User A signs in,
   **Then** User A sees their original items, not User B's.
3. **Given** no user is signed in, **When** items are added, **Then** the cart
   is stored under a guest namespace and does not appear for any signed-in
   user.

---

### User Story 5 - Malformed stored data degrades gracefully (Priority: P2)

If the local storage contains corrupted, incomplete, or outdated cart data
(for example, from a schema change in a prior app version), the app does not
crash. Instead, it starts with an empty cart and continues normally.

**Why this priority**: Prevents crashes and broken states from stale or
corrupted local data, which is inevitable across app version upgrades.

**Independent Test**: Manually write invalid JSON to the cart storage key →
restart the app → verify the cart is empty and the app functions normally.

**Acceptance Scenarios**:

1. **Given** the cart storage contains invalid JSON, **When** the app loads,
   **Then** the cart starts empty with no crash or error screen.
2. **Given** the cart storage contains a JSON object with missing or wrong-type
   fields, **When** the app loads, **Then** the cart starts empty.
3. **Given** the cart storage is completely empty (null), **When** the app
   loads, **Then** the cart starts empty normally.

---

### Edge Cases

- What happens when two rapid mutations fire back-to-back (e.g., tapping the
  quantity stepper twice quickly)? → Only one debounced write occurs, capturing
  the final state.
- What happens when the device runs out of storage space? → The write fails
  silently (best-effort persistence); the in-memory cart remains authoritative
  for the running session. No crash, no error screen.
- What happens when the user is signed in but the auth token is expired at
  mount time, before the session provider resolves? → The cart loads from
  storage using the user ID already available from the auth context; token
  refresh happens independently.
- What happens when the app version upgrades and the cart data shape changes?
  → The validation layer detects the outdated shape and falls back to an empty
  cart rather than rendering broken entries.
- What happens when the cart contains item IDs that no longer exist on the
  menu? → Those entries remain in the cart. The cart only stores IDs and
  quantities; it does not validate against the menu catalog. If the menu
  screen encounters an unknown item, it renders without that item's details
  (the existing UI already handles missing menu data gracefully).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST persist the cart state (item IDs and quantities) to
  device local storage using the existing AsyncStorage dependency already present
  in the project.
- **FR-002**: System MUST write to storage automatically on every cart mutation:
  add item, remove item, update quantity, and clear cart.
- **FR-003**: System MUST debounce storage writes (approximately 300–500ms) so
  that rapid successive mutations (e.g., quantity stepper taps) result in a
  single write capturing the final state.
- **FR-004**: System MUST load persisted cart data from storage when the cart
  provider mounts. The load is silent (no loading indicator): AsyncStorage
  completes in under 50ms on device, and the existing font-loading gate in the
  root layout masks the brief async window. The `CartValue` interface MUST NOT
  change to include a loading state.
- **FR-005**: System MUST validate data read from storage at the JSON shape
  level: the stored value must be a plain JSON object where every key is a
  string and every value is a finite non-negative integer. If validation fails
  (malformed JSON, wrong types, unexpected shape), system MUST fall back to an
  empty cart instead of crashing or rendering broken UI.
- **FR-006**: System MUST namespace the storage key per authenticated user
  (e.g., `cart:{userId}` for signed-in users, `cart:guest` for signed-out
  users) so that carts do not leak between accounts on a shared device.
- **FR-007**: System MUST clear the persisted cart when the member explicitly
  clears the cart or completes a successful checkout.
- **FR-008**: System MUST follow the existing AsyncStorage-based storage
  pattern used by `menuStorage.ts`, `canteenStatusStorage.ts`,
  `userOrdersStorage.ts`, and `kitchenQueueStorage.ts` — separate `load` and
  `save` functions with error swallowing on writes and null-return on invalid
  reads.
- **FR-009**: System MUST NOT introduce a new state management library;
  persistence layers into the existing React context provider using the
  established AsyncStorage pattern.
- **FR-010**: All user-facing messages (if any are added beyond the existing
  error strings) MUST come from the centralized
  `client/src/constants/strings.json` file; no hardcoded strings in
  components.
- **FR-011**: The persistence layer MUST be transparent to consuming components;
  the `CartValue` interface exposed by the context MUST NOT change — existing
  `MenuScreen`, `OrdersScreen`, `TicketsScreen`, and any other consumers
  continue to work without modification.
- **FR-012**: Existing server-sync behavior (debounced `setCart` mirror to the
  API for authenticated users) MUST continue to work unchanged alongside local
  persistence.
- **FR-013**: On sign-out, the persisted cart for the outgoing user MUST NOT be
  readable by the next signed-in user; the namespace isolation (FR-006)
  enforces this.

### Key Entities

- **Cart Quantities Map**: A dictionary mapping menu item IDs (strings) to
  non-negative integer quantities — the core data being persisted. Shape:
  `Record<string, number>`.
- **Persisted Cart Record**: The JSON-serialized form of the cart quantities
  map, written to AsyncStorage under a user-namespaced key. Must be a plain
  JSON object where every value is a finite non-negative integer.
- **Storage Key**: The AsyncStorage key string, namespaced per user:
  `cart:{userId}` for authenticated sessions, `cart:guest` for unauthenticated
  sessions.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of app restarts and page refreshes (both Android and Web)
  restore the cart to its exact pre-restart state when stored data is valid.
- **SC-002**: Zero visible flashes of an empty cart on reload or restart when
  valid persisted data exists. The font-loading gate masks the async load
  window; no additional loading state is introduced.
- **SC-003**: 100% of clear-cart and successful-checkout actions result in an
  empty persisted cart that survives a subsequent restart.
- **SC-004**: 100% of malformed, corrupted, or outdated stored cart data
  results in a clean empty-cart fallback with no crash or error screen.
- **SC-005**: 100% of account switches on a shared device show the correct
  per-user cart with zero cross-account data leakage.
- **SC-006**: Cart state remains identical before and after rapid quantity
  stepper interactions (10+ taps in under 2 seconds), with exactly one write
  per debounce window.
- **SC-007**: All existing cart-consuming screens (Menu, Orders, Tickets) render
  and function identically before and after persistence is added — zero
  regressions.

## Assumptions

- AsyncStorage (`@react-native-async-storage/async-storage` 2.2.0) is already
  a project dependency and will be used for persistence. MMKV is not needed and
  will not be introduced.
- The existing `CartQuantities` type (`Record<string, number>`) is the data
  shape being persisted; no schema versioning beyond a simple shape check is
  required for this iteration.
- The cart provider already wraps the entire app at root level in `_layout.tsx`,
  so it has access to the session context for user-ID-based namespacing.
- The existing debounced server-sync `useEffect` in `CartContext.tsx` continues
  to operate independently; local persistence and server sync are orthogonal
  concerns that do not interfere with each other.
- Stale item IDs (items no longer on the menu) are NOT validated or dropped
  during load; the cart only stores IDs and quantities and does not
  cross-reference the menu catalog.
- The debounce window of 300ms (matching the existing
  `CART_SYNC_DEBOUNCE_MS`) is appropriate for both server sync and local
  persistence writes.
- Guest carts (unauthenticated) use a fixed `cart:guest` key; no per-device
  guest isolation is needed for this iteration.
- The existing font-loading gate in `_layout.tsx` (returns `null` until fonts
  are loaded) provides a natural masking window for the AsyncStorage read on
  mount, eliminating the need for an explicit loading state in CartValue.
