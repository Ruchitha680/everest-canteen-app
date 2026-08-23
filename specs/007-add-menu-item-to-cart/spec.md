# Feature Specification: Add Menu Item to Cart (Server Cart)

**Feature Branch**: `feature/add-menu-item-to-cart`

**Created**: 2026-08-23

**Status**: Draft

**Input**: User description: "Allow the User to add available menu items to the cart
using the increment control. User can increase the quantity of an available menu item.
Item is added to the cart when quantity is increased. Selected quantity is displayed.
Cart data belongs to the logged-in User. Same item should not create duplicate cart
entries; its quantity should increase."

## What already exists (spec 006) and what this adds

The stepper UI is done. Tapping "+" on a menu card already bumps a number on screen
through `CartContext`, unavailable items already block the stepper, and quantities
never go negative. But that cart lives in React state only — close the app and it is
gone, and it has no idea who the user is.

This feature makes that cart real: it saves each tap to the server under the
signed-in user's own cart document, keeps working when two taps land almost together,
and shows a friendly message (and undoes the number) when saving fails.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tapping + really saves my cart (Priority: P1)

A signed-in user opens the Menu, finds an available item, and taps "+". The number on
the stepper goes up right away (no spinner), and in the background the app asks the
server to add that item to their cart. The server stores it in Firestore under that
user's cart document with the item name, unit price, and quantity. If the user kills
the app and opens it again later, the cart can be loaded back from the server because
it was saved, not just held in memory.

**Why this priority**: This is the whole point of the card — a cart that belongs to a
user instead of a variable that dies with the screen.

**Independent Test**: Sign in, tap "+" twice on the same item, inspect the stored
cart document: one entry for the item with quantity 2, correct name and price.

**Acceptance Scenarios**:

1. **Given** a signed-in user and an available item, **When** they tap "+" once,
   **Then** the server cart contains exactly one entry for that item with quantity 1.
2. **Given** the same item already sits in the cart, **When** they tap "+" again,
   **Then** no second entry appears — the existing entry's quantity increases by one.
3. **Given** any tap, **Then** the stepper count updates immediately, before the
   server answers.
4. **Given** the saved cart, **When** it is read back later, **Then** entries carry
   itemId, name, unitPrice, and qty so the summary screen can render without asking
   the menu again.

---

### User Story 2 - Bad items never reach a cart (Priority: P1)

The server re-checks every request against its own menu data. If the item id does not
exist, or the chef has made that item unavailable, the request is refused with a clear
error code. The client then puts the stepper count back the way it was and shows a
short human message. The client-side disabled stepper stays as the first line of
defence; the server check is the second.

**Why this priority**: The card explicitly says unavailable items cannot be added.
Trusting the client alone would let stale screens write dead items into carts.

**Independent Test**: POST a cart-add for an unknown id (expect NOT_FOUND) and for a
seeded-unavailable item (expect CONFLICT); verify the client rolls the count back and
shows the matching message.

**Acceptance Scenarios**:

1. **Given** an itemId that does not exist in `menuItems`, **When** the add runs,
   **Then** the server answers 404 NOT_FOUND and the cart document is unchanged.
2. **Given** an item whose `available` is false, **When** the add runs, **Then** the
   server answers 409 CONFLICT and nothing is written.
3. **Given** either failure, **When** the app receives it, **Then** the optimistic
   bump is rolled back and one friendly string from strings.json explains what
   happened (no error codes, no stack traces on screen).

---

### User Story 3 - Carts belong to signed-in users only (Priority: P1)

Every cart request must carry a Firebase ID token. The server checks it, works out
who the caller is, and only ever touches that caller's cart document. No token, a
garbage token, or an expired token means the request never reaches cart logic. On the
client there is a small seam that produces the token; today sign-in itself is still a
stub being rebuilt by another team, so the seam is in place but returns nothing until
their work lands — the server side is fully tested with mock tokens in the meantime.

**Why this priority**: "Cart data belongs to the logged-in User" is a hard
requirement on this card, and auth enforcement cannot be bolted on later cheaply.

**Independent Test**: Call the endpoint with no header (401), a malformed header
(401), and a valid mocked token (200); verify writes land under the uid from the
token, never from the request body.

**Acceptance Scenarios**:

1. **Given** a request with no Authorization header, **Then** the answer is 401 and
   no cart document is created.
2. **Given** a malformed or expired token, **Then** the answer is 401 with the same
   generic shape as every other error.
3. **Given** a valid token for user A, **Then** writes go to `carts/<uid-of-A>` —
   the request body cannot name a different cart.
4. **Given** any role (user or chef), **Then** the cart works the same; roles gate
   other features, not carts.

---

### User Story 4 - Fast taps do not corrupt counts (Priority: P2)

People double-tap. Two devices can hold the same cart. Every increment runs inside a
Firestore transaction so two near-simultaneous adds both land as separate +1 steps
instead of one overwriting the other. The client also folds rapid taps sensibly: each
tap fires its own sync call, and responses apply in order without losing a step.

**Why this priority**: Correctness under tapping is what makes the counter
trustworthy; it is cheaper to get right now than to debug later.

**Independent Test**: Fire two concurrent add calls for the same item with a valid
token; the final stored quantity equals 2, not 1.

**Acceptance Scenarios**:

1. **Given** two concurrent add requests for the same item, **Then** the final
   stored quantity is the sum of both increments.
2. **Given** rapid taps in the UI, **Then** the visible count matches what the
   server eventually stores once all syncs settle.

## Edge Cases

- Item deleted by the chef between the menu loading and the tap → server 404, client
  rolls back and says the item is no longer available.
- Network drop mid-sync → ApiError NETWORK path, rollback, retry-friendly message;
  local count does not silently diverge forever.
- Malformed request body (missing/empty itemId) → 400 VALIDATION before any read.
- Firestore outage → 500 INTERNAL, cart document untouched, generic "try again"
  message.
- Token expires between page load and tap → next sync gets 401; client keeps local
  state but flags the session as needing sign-in again (message shown).
- Same user signed in on web and Android → both increment the same cart document via
  transactions; last-writer-wins is never used for quantity math.

## Requirements & Constraints

- **FR-1**: Server endpoint `POST /api/v1/cart/items` accepts `{ itemId }` with a
  Bearer ID token; responds `200 { cart }` or a `{ error: { code, message } }`
  envelope using existing response helpers.
- **FR-2**: Cart documents live at `carts/{uid}` with `items[]`
  (`itemId, name, unitPrice, qty`) and `updatedAt`; quantities are integers ≥ 1.
- **FR-3**: Availability is checked server-side against `menuItems/{id}`
  (`name, price, available`); the collection is seeded from the current static menu
  data by a script committed with this feature.
- **FR-4**: All increments run in a Firestore transaction; no read-modify-write race.
- **FR-5**: Client updates optimistically and rolls back on any ApiError; error copy
  comes from `strings.json` (`cart.errors.*`) — never inline literals, never raw codes.
- **FR-6**: A token-provider seam exists on the client (SessionContext gains uid +
  `getAuthToken()`); until real sign-in lands it yields null and sync calls skip
  gracefully rather than spamming errors.
- **FR-7**: No UI changes: MenuItemCard, QuantityStepper, theme tokens, and layouts
  stay exactly as spec 006 shipped them.
- **FR-8**: Secrets (service account, keys) come from env/Infisical only; nothing
  hardcoded (constitution XIII).

## Decisions already taken (from clarification)

1. Sync strategy is optimistic update + background save + rollback on failure.
2. `menuItems` gets seeded into Firestore from the existing static data so server
   availability checks are real.
3. Real sign-in is another team's card; this feature ships the seam and mocks tokens
   in tests. Live end-to-end wiring lands when they merge.
4. Roles do not gate carts — any authenticated identity may hold a cart.
5. Orders-tab empty screen is a separate follow-up spec; decrement/remove semantics
   and the cart summary screen belong to the next cards.

## Open Questions

None open at specification time — everything above was settled during planning.

## Review & Acceptance Checklist

- [ ] One entry per item after repeated taps; quantity maths verified by tests
- [ ] 401 / 404 / 409 / 500 paths each covered by supertest with clear envelopes
- [ ] Client rollback proven by component tests with a failing fetch mock
- [ ] Error copy lives only in strings.json
- [ ] Seed script runs against the local emulator/credentials cleanly
- [ ] No changes under `client/src/features/menu/**` visuals; diff review confirms
- [ ] Full gates green: test:client, test:server, typecheck(+server), lint+format
