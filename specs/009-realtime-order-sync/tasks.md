---
description: "Task list for feature 009-realtime-order-sync"
---

# Tasks: Real-Time Order Sync Between Customer and Chef

**Input**: Design documents from `/specs/009-realtime-order-sync/`

**Prerequisites**: plan.md ✅ · spec.md ✅ · research.md ✅ · data-model.md ✅ · contracts/http-api.md ✅ · quickstart.md ✅

**Tests**: INCLUDED — constitution Principle X mandates TDD (RED → GREEN → REFACTOR); every story phase starts with a RED test batch that must FAIL for the expected reason before its implementation tasks begin.

**Organization**: Tasks grouped by user story (US1 chef sees orders live → US2 mark-as-done → US3 customer reflection), matching spec.md priorities.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Owning user story ([US1], [US2], [US3]); omitted in Setup/Foundational/Polish phases
- Exact file paths included in every description

## Path Conventions

Monorepo per plan.md: `client/` (React Native + Expo + TS), `server/` (Express + Firebase Functions + TS). All paths below are repo-root relative.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Type/contract primitives every later task consumes.

- [X] T001 [P] Add centralized strings to client/src/constants/strings.json: `"done": "Done"` beside `"confirmed"` in the `orders` section, plus a new top-level `"kitchen"` section with keys `title`, `queueHeading`, `empty`, `markAsDone`, `marking`, `markDoneFailed`, `accessDenied`, `signInRequired` (values per research.md R9; English copy, sentence case)
- [X] T002 [P] Widen the status union in server/src/types/order.ts line 1 to `export type OrderStatus = 'Confirmed' | 'Done';` — no other field changes (data-model.md)
- [X] T003 [P] Mirror the same widening in client/src/features/orders/types.ts (`OrderStatus`, consumed by `OrderSummary.status`) — type-only change; all consumers must still compile

**Checkpoint**: Status model exists on both sides; strings ready for consumption.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Chef identity (real Firebase sign-in + server allowlist), API client verbs/codes, and security rules — nothing in any story works without these.

**⚠️ CRITICAL**: No user-story work may start until this phase is complete.

- [X] T004 [P] RED: write failing tests for chef-email config in server/src/config/env.test.ts — present value returns lower-cased email; missing/blank `CHEF_EMAIL` throws with message naming the variable (mirror the Razorpay var test style)
- [X] T005 GREEN: implement `getChefEmail()` in server/src/config/env.ts following the existing `requireRazorpayVar` pattern (required var, trimmed, lower-cased); make T004 pass
- [X] T006 [P] RED: write failing tests for the new server/src/middleware/requireChef.test.ts — valid chef token passes; valid non-chef token → 403 FORBIDDEN envelope via `failure()`; missing uid → 401; case-insensitive email comparison using timing-safe compare; malformed Authorization header rejected
- [X] T007 GREEN: implement server/src/middleware/requireChef.ts — runs after `requireAuth`, reads `(req as AuthenticatedRequest)` decoded token email (extend server/src/types/http.ts `AuthenticatedRequest` with an optional `email` field populated by requireAuth from `decoded.email ?? ''`), compares against `getChefEmail()` with length-guarded `timingSafeEqual`; 403 `failure(res, 403, 'FORBIDDEN', 'Chef access required')` on mismatch; make T006 pass
- [X] T008 Extend client/src/services/api/apiClient.ts: add `'UNAUTHORIZED' | 'FORBIDDEN'` to the `ApiErrorCode` union (map unknown-but-received codes through existing `toApiError`) and add `apiPatch<T>(path, payload, options?)` alongside the three existing verbs (method `'PATCH'`)
- [X] T009 [P] RED: write failing tests in client/src/features/auth/services/authService.test.ts for the chef branch performing a REAL Firebase sign-in: matching chef email/password calls `signInWithEmailAndPassword` with normalized email and resolves `{ ok: true, role: 'chef' }`; wrong password resolves `{ ok: false, error: 'invalidCredentials' }`; mock the firebase auth module (follow the existing mocking style in that file)
- [X] T010 GREEN: modify the chef path in client/src/features/auth/services/authService.ts (lines ~63–72): replace the local delay+compare shortcut with `await signInWithEmailAndPassword(getFirebaseAuth(), normalizedEmail, password.trim())`, keeping `matchesChefCredentials` as the credential check and returning `{ ok: true, role: 'chef' }`; make T009 pass (prerequisite for any chef call passing `requireAuth`, research.md R1)
- [X] T011 Extend firestore.rules: add `match /config/chefEmail { allow get: if request.auth != null; }` and replace default-deny coverage for orders with `match /orders/{orderId}` granting read only when signed-in AND (`resource.data.uid == request.auth.uid` OR `request.auth.token.email == get(/databases/$(database)/documents/config/chefEmail).data.email`), writes always false; keep the catch-all deny for everything else (data-model.md + research.md R3)

**Checkpoint**: Foundation ready — chef can hold a verifiable token, server can enforce FR-007, clients can send PATCH and distinguish 401/403, rules allow scoped realtime reads.

---

## Phase 3: User Story 1 — Chef Sees New Paid Orders Automatically (Priority: P1) 🎯 MVP

**Goal**: Every newly paid order appears on the chef-only Kitchen screen within ~5s without refresh (web snapshot, Android 2s poll), oldest-first, with reference/items/amount/time/customer.

**Independent Test**: Sign in as chef, place a paid order as a customer elsewhere → order card appears in the queue on its own; fully valuable even with no completion action yet (quickstart.md S1).

### Tests for User Story 1 (write FIRST, confirm FAIL ⚠️)

- [x] T012 [P] [US1] RED: failing model tests in server/src/models/orderModel.test.ts — `listConfirmedOrdersAscending()` returns only `status:'Confirmed'` docs sorted `createdAt` asc with `orderId` asc tiebreaker (data-model.md deterministic ordering edge case)
- [x] T013 [P] [US1] RED: failing service tests in server/src/services/orderService.test.ts — `listPendingOrders()` returns `{ orders }` in the same ascending order and excludes `'Done'`
- [x] T014 [P] [US1] RED: failing controller/route tests in server/src/controllers/ordersController.test.ts and server/src/orders.contract.test.ts for `GET /api/v1/kitchen/orders` — 200 chef with ascending queue envelope; 401 UNAUTHORIZED without token; 403 FORBIDDEN with non-chef token; response shape matches contracts/http-api.md
- [x] T015 [P] [US1] RED: failing tests for client/src/features/kitchen/services/kitchenQueueStorage.test.ts mirroring canteenStatusStorage.test.ts — AsyncStorage cache round-trip (`loadKitchenQueue`/`saveKitchenQueue`), subscribe handler fires when cached value replaced, poll fallback compares remote vs previous, web `storage` event triggers handler, snapshot error degrades loudly to polling once (console.warn spy)
- [x] T016 [P] [US1] RED: failing component tests in client/src/features/kitchen/components/KitchenScreen/KitchenScreen.test.tsx — renders pending cards oldest-first showing orderId, item lines `"{quantity}× {name}"`, ₹ amount (paise÷100), timestamp, customer uid; empty queue renders `CenteredState` with `strings.kitchen.empty`; pushing a new queue via the subscription re-renders without refresh; screen exposes no cart/menu actions

### Implementation for User Story 1

- [x] T017 [US1] GREEN: add `listConfirmedOrdersAscending()` to server/src/models/orderModel.ts (where `status=='Confirmed'`, in-memory sort by createdAt then orderId) — make T012 pass
- [x] T018 [US1] GREEN: add `listPendingOrders()` to server/src/services/orderService.ts wrapping T017 — make T013 pass
- [x] T019 [US1] GREEN: add `kitchenListController` to server/src/controllers/ordersController.ts (reuse `ok(res, result)`, 401 guard identical to siblings) and register `GET /api/v1/kitchen/orders` with `requireAuth, requireChef` in server/src/routes/index.ts — make T014 pass
- [x] T020 [US1] Create client/src/features/kitchen/services/kitchenApi.ts: `fetchPendingKitchenQueue(authToken)` calling `apiGet('/api/v1/kitchen/orders', …)` and narrowing to `OrderSummary[]` re-exported type from ../../orders/types (type-only import; Principle VI)
- [x] T021 [US1] Create client/src/features/kitchen/services/kitchenRealtime.ts mirroring menuRealtime.ts: `kitchenRealtimeSupported()` (= web && remoteSyncEnabled imported from ../../../menu/services/menuApi) and `subscribeRemotePendingOrders(onOrders, onError?)` — Firestore query `collection('orders')` filtered `status=='Confirmed'`, `orderBy('createdAt','asc')`, documents narrowed through a strict toOrderDocument mapper (skip malformed)
- [x] T022 [US1] Create client/src/features/kitchen/services/kitchenQueueStorage.ts mirroring canteenStatusStorage.ts (key `kitchen.queue.v1`, poll via T020 every REMOTE_POLL_INTERVAL_MS imported from ../../../menu/services/menuStorage, snapshot via T021, loud single-warn degradation, cross-tab storage events) — make T015 pass
- [x] T023 [US1] Routing (research.md R6): create client/src/app/kitchen.tsx as thin role-gated delegate rendering KitchenScreen (redirect `/sign-in` when unauthenticated, redirect `/orders` when not chef) and edit client/app/orders.tsx to render KitchenScreen when `session.role === 'chef'`, OrdersScreen otherwise
- [x] T024 [US1] Build client/src/features/kitchen/components/KitchenScreen/KitchenScreen.tsx (+ .styles.ts following OrdersScreen.styles.ts conventions: theme tokens, `isCompact` responsive variants): AppHeader + BottomTabBar chrome (activeTab "orders"), queue heading, order cards from `useKitchenQueue()` hook reading T022 storage, empty state — make T016 pass; no completion button yet (that is US2)

**Checkpoint**: US1 demoable end-to-end (quickstart S1): chef opens Orders tab → live queue; Android polls at 2s. Validate independently before US2.

---

## Phase 4: User Story 2 — Chef Marks an Order as Done (Priority: P1)

**Goal**: Chef-only "Mark as Done" completes exactly one order via a transactional server transition; failures roll back visibly; repeats/races converge silently.

**Independent Test**: With ≥1 pending card, tap Mark as Done → card leaves queue and order records Done; offline tap keeps card + shows notice; repeat taps safe (quickstart S2/S3/S6).

### Tests for User Story 2 (write FIRST, confirm FAIL ⚠️)

- [x] T025 [P] [US2] RED: failing model tests in server/src/models/orderModel.test.ts — `transitionOrderToDone(orderId)` inside runTransaction returns outcome `'updated' | 'missing' | 'already-done'`; concurrent double-call yields exactly one `'updated'`
- [x] T026 [P] [US2] RED: failing service tests in server/src/services/orderService.test.ts — `markOrderDone(orderId, rawBody)`: body without exactly `status:'Done'` throws `OrderValidationError`; unknown id maps to NOT_FOUND outcome; already-done maps to CONFLICT outcome; success returns updated `OrderResponse`
- [x] T027 [P] [US2] RED: failing controller/route tests in server/src/controllers/ordersController.test.ts and server/src/orders.contract.test.ts for `PATCH /api/v1/orders/:orderId/status` — 200 `{order}` with status Done; 400 VALIDATION bad body; 404 NOT_FOUND unknown id; 409 CONFLICT repeat; 401/403 chain (contracts/http-api.md error matrix)
- [x] T028 [P] [US2] RED: failing component tests added to client/src/features/kitchen/components/KitchenScreen/KitchenScreen.test.tsx — button labeled `strings.kitchen.markAsDone` rendered per pending card ONLY; tap optimistically removes card and disables sibling buttons for that order while in flight (`marking` label); rejected promise (network) restores card + inline `markDoneFailed` notice; CONFLICT rejection removes card silently; double-tap issues a single API call; 401 shows `kitchen.signInRequired`, 403 shows `kitchen.accessDenied`

### Implementation for User Story 2

- [x] T029 [US2] GREEN: add `findOrderByOrderId(orderId)` and transactional `transitionOrderToDone(orderId)` to server/src/models/orderModel.ts (runTransaction re-read → outcome union per T025) — make T025 pass
- [x] T030 [US2] GREEN: add `markOrderDone(orderId, rawBody)` to server/src/services/orderService.ts validating body and mapping T029 outcomes to a discriminated result (`{kind:'ok', order}` | `{kind:'not-found'}` | `{kind:'conflict'}`) — make T026 pass
- [x] T031 [US2] GREEN: add `orderStatusUpdateController` to server/src/controllers/ordersController.ts (400 VALIDATION / 200 `ok(res,{order})` / 404 / 409 envelopes) and register `PATCH /api/v1/orders/:orderId/status` with `requireAuth, requireChef` in server/src/routes/index.ts — make T027 pass
- [x] T032 [US2] Add `markOrderDone(authToken, orderId)` to client/src/features/kitchen/services/kitchenApi.ts using `apiPatch` (T008); let ApiError propagate untouched
- [x] T033 [US2] Add local-mutation helpers to client/src/features/kitchen/services/kitchenQueueStorage.ts — `optimisticallyRemoveOrder(orderId)` and `restoreOrder(order)` writing through the same cache key so all views converge
- [x] T034 [US2] Wire Mark-as-Done into client/src/features/kitchen/components/KitchenScreen/KitchenScreen.tsx: per-card Pressable (testID `mark-done-{orderId}`, accessibilityLabel incl. orderId) with per-order pendingRef guard, optimistic remove → `markOrderDone` → on ApiError code CONFLICT stay removed, NETWORK/others restore + inline notice, UNAUTHORIZED/FORBIDDEN notices per T028 — make T028 pass

**Checkpoint**: US1 + US2 both functional (quickstart S2/S3/S6). Validate independently.

---

## Phase 5: User Story 3 — Customer Sees Completion Automatically (Priority: P2)

**Goal**: Customer's Orders screen follows status changes live: badge shows true status, completed orders move Ongoing → Delivered tab without refresh, converging after reconnect.

**Independent Test**: Customer keeps Orders open; chef completes their order → badge flips and card moves to Delivered within ~5s; second tab matches (quickstart S4/S5).

### Tests for User Story 3 (write FIRST, confirm FAIL ⚠️)

- [x] T035 [P] [US3] RED: failing tests for client/src/features/orders/services/orderRealtime.test.ts mirroring menuRealtime.test.ts — `realtimeOrdersSupported()` gates on web+remoteSyncEnabled; `subscribeRemoteUserOrders(uid, onOrders, onError?)` builds query `where('uid','==',uid)` ordered `createdAt desc`, mapper drops malformed docs
- [x] T036 [P] [US3] RED: failing tests for client/src/features/orders/services/userOrdersStorage.test.ts mirroring kitchenQueueStorage.test.ts — cache key `orders.user.v1`, subscribe/poll/storage-event behavior, poll hits authenticated `GET /api/v1/orders` via listOrders with fresh token
- [x] T037 [P] [US3] RED: failing tests added to client/src/features/orders/components/OrderCard/OrderCard.test.tsx — badge text maps `Confirmed→strings.orders.confirmed`, `Done→strings.orders.done` (replaces today's hardcoded badge, FR-012)
- [x] T038 [P] [US3] RED: failing tests added to client/src/features/orders/components/OrdersScreen/OrdersScreen.test.tsx — Delivered tab renders Done orders newest-first via OrderCard (stub empty state gone when non-empty, kept when empty); Ongoing tab shows only Confirmed; subscription push flips a card between tabs without refresh (spec US3 acceptance 1)

### Implementation for User Story 3

- [x] T039 [US3] Create client/src/features/orders/services/orderRealtime.ts per T035 (reuse remoteSyncEnabled from ../../menu/services/menuApi) — make T035 pass
- [x] T040 [US3] Create client/src/features/orders/services/userOrdersStorage.ts orchestrating cache + T039 snapshot + poll fallback + storage events (mirror T022 structure; poll interval constant co-located) — make T036 pass
- [x] T041 [US3] Update client/src/features/orders/components/OrderCard/OrderCard.tsx badge to render `strings.orders[order.status === 'Done' ? 'done' : 'confirmed']` — make T037 pass
- [x] T042 [US3] Rewire client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx data flow: replace the one-shot fetch effect (lines 80–97) with T040 subscription (keep initial authenticated `listOrders` fetch as reconnect refresh + payment-success bump), derive Ongoing/Delivered lists by status, render Delivered tab content through OrderCard — make T038 pass

**Checkpoint**: Full loop works (quickstart S1–S5): pay → chef sees → chef done → customer sees.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Repo hygiene, end-to-end manual QA, quality gates.

- [x] T043 [P] Update the active-feature pointer in AGENTS.md (`<!-- SPECKIT START -->` block) from specs/008-razorpay-place-order/plan.md to specs/009-realtime-order-sync/plan.md
- [ ] T044 Execute quickstart.md validation scenarios S1–S7 manually on Web and Android (incl. offline/convergence and 403 checks); record results in PR description
- [x] T045 Run ALL quality gates and fix fallout: `npm run test:client` · `npm run test:server` · `npm run typecheck` · `npm run typecheck:server` · `npm run lint:client` · `npm run lint:server` · `npm run format:check:client` · `npm run format:check:server`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies — start immediately
- **Foundational (Phase 2)**: requires T002/T003 unions; BLOCKS all stories (chef token + requireChef + apiPatch + rules are preconditions)
- **US1 (Phase 3)**: requires Phase 2; server slice (T012–T019) and client slice (T015–T016 RED → T020–T024) are internally ordered but independent of other stories
- **US2 (Phase 4)**: requires US1's queue UI (cards to attach buttons to) and foundational middleware; server slice parallelizable with US1 client slice
- **US3 (Phase 5)**: requires Phase 2 + meaningful statuses existing (T029/T031 produce Done orders to observe); independent of US2 UI work
- **Polish (Phase 6)**: requires all stories complete

### Within Each Story

1. RED tests first (all [P] tasks in the story's test batch) — confirm each fails for the expected reason
2. Model → Service → Controller/Route → client service/storage → UI
3. Story checkpoint before advancing

### Parallel Opportunities

- Phase 1: T001–T003 all parallel (three disjoint files)
- Phase 2: {T004,T006,T009} parallel RED batch; T008/T011 anytime after their inputs
- Each story's RED test batch is fully parallel (disjoint files)
- Server slices and client slices of different stories touch disjoint files (e.g., T017–T019 ∥ T020–T024)

## Parallel Example: User Story 1

```bash
# RED batch (one message, five agents/tasks):
Task: "T012 orderModel.test.ts listConfirmedOrdersAscending"
Task: "T013 orderService.test.ts listPendingOrders"
Task: "T014 ordersController.test.ts + orders.contract.test.ts kitchen GET"
Task: "T015 kitchenQueueStorage.test.ts"
Task: "T016 KitchenScreen.test.tsx render/live/empty"

# Then sequential GREEN chain: T017 → T018 → T019 ∥ (T020 → T021 → T022) → T023 → T024
```

## Implementation Strategy

### MVP First (US1 only)

1. Phases 1–2 → foundation
2. Phase 3 → chef sees paid orders live (web + Android)
3. **STOP & VALIDATE** with quickstart S1 (+S6 unauthorized spot-check)
4. Deploy/demo if desired — kitchen can operate off this alone

### Incremental Delivery

- +Phase 4 → chef closes orders safely (S2/S3)
- +Phase 5 → feedback loop closed for customers (S4/S5)
- Phase 6 → gates green, AGENTS pointer moved, manual QA logged

## Notes

- Commit after each task or logical group using convention: `Implemented <thing>` / `Fixed <thing>` (constitution)
- One-time ops prerequisites (Firebase Auth chef account, `CHEF_EMAIL` env, `config/chefEmail` doc, rules deploy) are listed in quickstart.md Prerequisites — perform before S-scenarios, not tracked as code tasks
- Avoid: editing the same file in parallel tasks; skipping RED confirmation; letting UI call fetch directly (Component → Hook/service → apiClient only)
