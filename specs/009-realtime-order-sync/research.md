# Research & Decisions: 009-realtime-order-sync

Feature: Real-time order sync between customer and chef (see [spec.md](./spec.md)).

Format: numbered decisions with Decision / Rationale / Alternatives considered.
All findings verified against the codebase on 2026-08-24.

---

## R1 — Chef identity: make chef sign-in produce a real Firebase ID token

**Decision**: Change the chef branch of `signIn()` in
`client/src/features/auth/services/authService.ts` (lines 63–72) to perform a
real `signInWithEmailAndPassword` (same call the user path already makes),
keeping role resolution `email === EXPO_PUBLIC_CHEF_EMAIL → 'chef'`. The
server gains a required `CHEF_EMAIL` env var (`config/env.ts`, following the
`requireRazorpayVar` pattern) and a new `middleware/requireChef.ts` that runs
after `requireAuth` and compares the decoded token's email against it
(lower-cased, length-checked `timingSafeEqual`). Both new endpoints chain
`requireAuth, requireChef`.

**Rationale**: FR-007 mandates server-side verification via "the caller's
authenticated sign-in email". Today that email does not exist server-side:
the chef login is a client-side fake (`authService.ts` returns
`{ ok: true, role: 'chef' }` after a 500ms delay — no Firebase call), so
`SessionContext.getIdToken()` returns `null` for chefs and no token-bearing
request from a chef can pass `requireAuth`. Making chef sign-in real is the
smallest change that produces a verifiable email claim; it also fixes the
latent gap where today's chef menu mutations only work because menu endpoints
are unauthenticated. Prerequisite: a Firebase Auth account must exist for the
chef email (setup step in quickstart.md; same Firebase project as users).

**Alternatives considered**:
- *Shared secret header* (e.g., `x-chef-key` env value): rejected — weakest
  option per the Q1 clarification round; long-lived static secret in the
  client bundle violates Principle XIII spirit.
- *Custom claims / role in user record*: rejected for now — requires an admin
  script to stamp claims plus token-refresh handling; heavier migration than
  this feature needs (revisit if multiple staff accounts arrive).
- *Keep fake login, verify nothing*: violates spec FR-007/SC-003 outright.

---

## R2 — Realtime delivery channel for orders (both directions)

**Decision**: Mirror the spec-007 machinery exactly, per audience:

| Audience | Web | Android |
|----------|-----|---------|
| Chef queue | `onSnapshot` on `orders` filtered `status == 'Confirmed'`, ordered `createdAt asc` (new `kitchenQueueStorage.ts` mirroring `canteenStatusStorage.ts`) | Poll `GET /api/v1/kitchen/orders` every `REMOTE_POLL_INTERVAL_MS` (2000ms) |
| Customer orders | `onSnapshot` on own-orders query `uid == mine` (new `orderRealtime.ts` mirroring `menuRealtime.ts`) | Poll `GET /api/v1/orders` every 2s while Orders screen visible |

Same gates as existing channels: web-only snapshots behind
`remoteSyncEnabled()` (`EXPO_PUBLIC_MENU_REMOTE_SYNC=on`); snapshot failure
degrades loudly (one `console.warn`) to polling; AsyncStorage caches
(`orders.user.v1`, `kitchen.queue.v1`) hydrate first paint and survive
offline; `window` storage events sync multiple tabs of the same browser.
The reuse gate flag keeps its current name — renaming to a generic
`REMOTE_SYNC` flag would touch unrelated files (Principle XII).

**Rationale**: Spec Assumptions explicitly commit to reusing the app's proven
live-update mechanism; 2s poll tick satisfies every ≤5s success criterion on
Android without new infrastructure.

**Alternatives considered**:
- *Polling everywhere incl. web*: zero rules change, but contradicts the spec
  assumption and diverges from the architecture direction set by spec 007.
- *WebSockets / FCM push*: new dependencies + infra for no measurable gain at
  this scale (SC targets are ≤5s).
- *Expo notifications*: explicitly out of scope (spec Edge Cases, v1).

---

## R3 — Firestore rules extension (least privilege)

**Decision**: Extend `firestore.rules`:

```
match /config/chefEmail {
  allow get: if request.auth != null;      // rules lookup doc, holds { email }
}
match /orders/{orderId} {
  allow read: if request.auth != null &&
    (resource.data.uid == request.auth.uid ||
     request.auth.token.email ==
       get(/databases/$(database)/documents/config/chefEmail).data.email);
  allow write: if false;                    // Admin SDK bypasses; clients never write
}
```

A one-time seeded document `config/chefEmail = { email: <chef email> }` is
the rules-side source of truth (setup step in quickstart.md). The server's
`CHEF_EMAIL` env var remains the API-side source of truth; both are set from
the same deployment configuration.

**Rationale**: Customers may read only their own order documents; the chef
may additionally read all (needed for the live queue); nobody writes through
client SDKs — preserving the Admin-SDK-write-only invariant from specs
007/008. Rules reads are receive-only by construction.

**Alternatives considered**:
- *No client listeners, keep orders default-deny (API-polling only)*: pairs
  with the rejected R2 alternative.
- *Hardcode the chef email literal in rules*: rejected — rotating the chef
  email would require a rules redeploy instead of a config/doc update.
- *Custom-claim-based rule (`request.auth.token.role == 'chef'`)*: cleaner
  rules but drags in the claims-migration complexity rejected in R1.

---

## R4 — Status model & transition semantics

**Decision**: Widen `OrderStatus` to `'Confirmed' | 'Done'` in exactly two
places (`server/src/types/order.ts:1`, `client/src/features/orders/types.ts`),
mirrored deliberately per repo convention and pinned by
contracts/http-api.md. No other fields change — notably **no** `doneAt`
timestamp (nothing in the spec consumes it; Principle XII). The transition is
enforced transactionally server-side: read order → if missing 404 NOT_FOUND;
if already `'Done'` → 409 CONFLICT; else update `status='Done'` inside a
Firestore `runTransaction` so concurrent double-submissions resolve to
exactly one win (spec US2 acceptance 3, FR-008). Only `'Done'` is accepted in
the request body; any other value is 400 VALIDATION.

**Rationale**: Two statuses are a locked product decision (Q-round during
specify). A transactional compare-and-set is the minimal race-safe primitive
already available in `firebase-admin/firestore`; queueing systems or version
fields would be over-engineering at this scale.

**Alternatives considered**:
- *Conditional update query (where status=='Confirmed') without transaction*:
  nearly equivalent but returns no document snapshot for the response body
  and splits read/write into two round trips.
- *Add `Preparing`/`Ready` now "while we're here"*: scope creep against the
  product decision; union widening later is additive and cheap.

---

## R5 — API surface

**Decision** (full details in contracts/http-api.md):

- `GET /api/v1/kitchen/orders` — requireAuth+requireChef → pending queue
  (`status=='Confirmed'`, sorted `createdAt` asc with `orderId` tiebreaker,
  matching FR-003).
- `PATCH /api/v1/orders/:orderId/status` — requireAuth+requireChef, body
  `{ status: 'Done' }` → `{ order }`.

Both live in the existing layered homes (`routes/index.ts`,
`controllers/ordersController.ts`, `services/orderService.ts`,
`models/orderModel.ts`). Error envelopes reuse `failure()` codes
`VALIDATION | CONFLICT | NOT_FOUND | INTERNAL` plus `UNAUTHORIZED`/`FORBIDDEN`
from the middleware chain; `apiClient.ts`'s `ApiErrorCode` union gains
`UNAUTHORIZED` and `FORBIDDEN` (currently absent — today's client collapses
401/403 into generic handling) so expired-session and denied-access paths are
distinguishable (spec Edge Cases).

PATCH (not POST/PUT): the action partially updates one resource and matches
REST semantics; Express routers accept PATCH out of the box; `apiClient.ts`
gains an `apiPatch` sibling of its existing three verbs.

**Alternatives considered**:
- `POST /orders/:orderId/done` (RPC-style): consistent with POST-heavy file
  but hides the state field from contracts and complicates future transitions.
- New `kitchenController.ts`: rejected — order-domain endpoints stay together
  per Principle IX layering; the kitchen screen is a client concern.

---

## R6 — Where the chef finds the Kitchen screen

**Decision**: Route-gate `/orders` by role: `client/app/orders.tsx` renders
`OrdersScreen` for users and `KitchenScreen` for chefs (same pattern as
`menu.tsx` role gating). The existing Menu/Orders/Tickets tab chrome is
unchanged — chefs already see an Orders tab; it now leads somewhere useful.
Additionally add `app/kitchen.tsx` as a thin alias route for deep links,
redirecting to `/orders` when signed in as chef (and to `/sign-in`
otherwise), keeping URLs stable for future nav changes.

**Rationale**: Zero new navigation components or tab-bar surgery (Principle
XII); the chef never had a personal cart/orders view to lose. Role gating in
the route file follows the established spec-006 security posture ("the URL
param alone never grants access").

**Alternatives considered**:
- Dedicated chef bottom-tab item: touches shared BottomTabBar/AppHeader for a
  single-role concern; more churn, no UX gain.
- Entry button inside MenuScreen header: buries the kitchen one level deeper
  and mixes concerns in MenuScreen.

---

## R7 — Client data flow for the customer side

**Decision**: Replace the one-shot fetch effect in `OrdersScreen.tsx`
(lines 80–97) with a subscription owned by the orders feature:
`userOrdersStorage.ts` exposes `loadUserOrders() / saveUserOrders() /
subscribeToUserOrders(handler)` mirroring `canteenStatusStorage.ts`
(cache → snapshot-or-poll → storage-events → handler reloads cache). The
screen keeps `listOrders(token)` for the initial authenticated fetch
(snapshot queries need no token; the REST fetch doubles as reconnect
refresh), then adopts pushed updates. Delivered tab renders cached orders
filtered `status === 'Done'` newest-first through the existing `OrderCard`;
Ongoing filters `'Confirmed'`. Payment-success flow keeps bumping
`ordersRefresh`.

**Rationale**: Keeps OrdersScreen a thin consumer; identical failure posture
to spec-007 (non-fatal sync, cached paint). Filtering in the feature (not the
server) matches the existing `GET /orders` contract which stays untouched.

**Alternatives considered**:
- Server-side filtering param (`?status=`): contract change with no consumer
  need yet.
- Global OrdersDataContext provider like MenuDataContext: only one screen
  consumes user orders today; a provider would be speculative structure.

---

## R8 — Mark-as-done UX semantics on the chef screen

**Decision**: Optimistic local removal from the queue cache immediately on
tap (button shows in-flight state, double-tap guarded by a per-order
`pendingRef`); fire `PATCH`; on success let the realtime/poll channel confirm
(no manual list rewrite beyond the optimistic one); on `CONFLICT` silently
drop (order was already completed elsewhere — convergence is correct); on
any other error restore the card to the queue from cache and surface
`strings.kitchen.markDoneFailed` inline near the card. Empty queue shows a
`CenteredState` with `strings.kitchen.empty`.

**Rationale**: Directly implements spec US2 acceptance scenarios 2–3 and the
"lost confirmation response" edge case: optimistic-but-revert beats spinner
blocking, and CONFLICT-as-noop gives idempotent feel (FR-008) without extra
round trips.

**Alternatives considered**:
- Block UI until server confirms: fails the interrupted-network scenario's
  "retry available" requirement gracefully.
- Toast/dialog system: none exists in-repo; introducing one is unrelated
  scope (inline notice matches OrdersScreen's paymentNotice precedent).

---

## R9 — Strings additions (centralized, single-sourced)

**Decision**: Extend `client/src/constants/strings.json`:
`orders.done` ("Done") alongside the existing `orders.confirmed`; new
`kitchen.*` section: `title`, `empty`, `markAsDone`, `marking`,
`markDoneFailed`, `queueHeading`. OrderCard badge maps
`Confirmed→orders.confirmed`, `Done→orders.done`. All chef-screen copy comes
from `kitchen.*`.

**Rationale**: Principle VII; badge fix also closes FR-012 (today's hardcoded
badge at `OrderCard.tsx:26`).

**Alternatives considered**: Reusing `payments.*` keys for kitchen notices —
rejected, wrong domain grouping.

---

## R10 — Test strategy mapping

**Decision**: TDD batches per story (RED before GREEN), mapped to existing
conventions:

- Server: extend `services/orderService.test.ts` (transition matrix incl.
  404/409/validation), new `middleware/requireChef.test.ts` (allowlist,
  case-insensitivity, missing config), extend `controllers/ordersController.test.ts`
  and `orders.contract.test.ts` (route wiring, auth chains, envelopes),
  extend `models/orderModel.test.ts`.
- Client: `KitchenScreen.test.tsx` (queue render, mark-done happy/failure/
  conflict, empty state, chef-only rendering), `kitchenApi.test.ts`,
  `kitchenQueueStorage.test.ts` + `orderRealtime.test.ts` +
  `userOrdersStorage.test.ts` (mirror existing storage/realtime test styles),
  extend `OrderCard.test.tsx` (real-status badges), extend
  `OrdersScreen.test.tsx` (delivered tab content, live update), extend
  `authService.test.ts` (chef real-signin branch).
- Quality gates: `npm run test:client`, `npm run test:server`, `typecheck`,
  `typecheck:server`, lint + format both sides (AGENTS.md DoD).

**Rationale**: Constitution X/XI; every RED test names observable behavior
from the spec's Given/When/Thens.

**Alternatives considered**: E2E framework — none exists in-repo; manual QA
via quickstart.md scenarios covers the cross-client timing claims.
