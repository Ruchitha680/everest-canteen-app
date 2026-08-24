---
description: "Task list for Razorpay Checkout & Place Order (008-razorpay-place-order)"
---

# Tasks: Razorpay Checkout & Place Order

**Input**: Design documents from `/specs/008-razorpay-place-order/`

**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/http-api.md ✅, quickstart.md ✅

**Tests**: REQUIRED — Constitution X mandates TDD (RED → GREEN → REFACTOR). Tasks marked **TDD** begin with a failing test that must fail for the expected reason before implementation.

**Organization**: Grouped by user story. US1 is fully client-side (no server needed); US2–US4 depend on the Foundational phase only, not on each other's UI work.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story from spec.md (US1–US4)
- Exact file paths included in every task

## Path Conventions

Monorepo (per plan.md): `client/` (React Native + Expo) and `server/` (Express on Firebase Functions). Tests sit beside sources (`*.test.ts` / `*.test.tsx`) per Constitution XI.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependencies and environment scaffolding

- [X] T001 Add `react-native-razorpay@^3.0.0` to `client/package.json` dependencies and run `npm install --prefix client`; verify Metro resolves the module and record that Android now requires a dev build (`npm run android`)
- [X] T002 Add `RAZORPAY_KEY_ID=` / `RAZORPAY_KEY_SECRET=` placeholder entries to `server/.env.example` with a comment that real values come from Infisical dev env only (never commit secrets — Constitution XIII)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared types, config, auth plumbing, and strings needed by ALL user stories

**⚠️ CRITICAL**: No user-story work can begin until this phase is complete

- [X] T003 [P] Create server payment DTOs in `server/src/types/payments.ts`: `CheckoutSessionRequest`, `CheckoutSessionResponse` (razorpayOrderId, keyId, amountPaise, currency:'INR', displayTotal), `ConfirmPaymentRequest` (razorpayOrderId/razorpayPaymentId/razorpaySignature) exactly matching contracts/http-api.md
- [X] T004 [P] Create server order types in `server/src/types/order.ts`: `OrderStatus = 'Confirmed'`, `OrderLineItem` (itemId, name, unitPriceRupees, quantity, lineAmountPaise), `OrderDocument`, `OrdersListResponse` per data-model.md
- [X] T005 [P] TDD: extend `server/src/config/env.test.ts` with failing cases, then add Razorpay credential accessors to `server/src/config/env.ts` returning `razorpayKeyId` / `razorpayKeySecret` (read lazily; empty string allowed at load so non-payment endpoints keep working)
- [X] T006 [P] TDD: create failing `client/src/services/api/apiClient.test.ts` cases for Bearer-token requests, then extend `request()` in `client/src/services/api/apiClient.ts` with an optional `authToken` parameter attached as `Authorization: Bearer <token>` header
- [X] T007 TDD: extend `client/src/features/auth/context/SessionContext.test.tsx` with failing cases, then expose `uid: string | null` and `getIdToken(): Promise<string | null>` (from Firebase auth current user) on the session value in `client/src/features/auth/context/SessionContext.tsx`
- [X] T008 [P] Create client checkout types in `client/src/features/payments/types.ts`: `CheckoutSession { razorpayOrderId, keyId, amountPaise, currency, displayTotal }` and unified `CheckoutResult = { kind: 'success'; razorpayOrderId; razorpayPaymentId; razorpaySignature } | { kind: 'cancelled' } | { kind: 'failed'; message?: string }`
- [X] T009 [P] Add user-facing copy to `client/src/constants/strings.json`: new `payments` section (`checkoutFailed`, `paymentCancelled`, `paymentFailed`, `processing`) and extended `orders` section (`active`, `activeEmpty`, `confirmed`, `today`, `orderTotal`, `placeOrder` label template `Place Order · ₹{amount}`)

**Checkpoint**: Foundation ready — US1 can begin immediately after this phase.

---

## Phase 3: User Story 1 — Review cart total and start checkout (Priority: P1) 🎯 MVP

**Goal**: Accurate dynamic Total section (summed quantities, singular/plural, ₹ two decimals, soft-accent band, accent bold amount) + full-width primary Place Order pill button (96px desktop / 64px compact) that disables on empty cart. No network calls yet.

**Independent Test**: With only this phase built: add/increment/remove cart items on `/orders` and verify count wording ("1 item"/"3 items"), `₹X.XX` parity between total band and button label, live updates, empty-cart disablement, Light/Dark rendering — zero server involvement.

### Tests for User Story 1 ⚠️

> Write FIRST; confirm they FAIL against current `OrdersScreen` (which counts unique lines, formats integers, has no button)

- [X] T010 [P] [US1] Add failing behavior tests to `client/src/features/orders/components/OrdersScreen/OrdersScreen.test.tsx`: summed-quantity count (two products, one qty 2 → "Total · 3 items"), singular wording at 1, `₹20.00`-style two-decimal totals, button label `Place Order · ₹<total>` matching `orders-grand-total`, button disabled + unpressable when cart emptied (existing disabled treatment asserted via accessibilityState), prior cart-line/empty-state tests still passing unchanged (FR-001..009, SC-002, SC-007)

### Implementation for User Story 1

- [X] T011 [US1] In `client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx`: replace unique-line counting with a single-source-of-truth memo pair — `totalItems = lines.reduce((sum, l) => sum + l.qty, 0)` and `total = lines.reduce((sum, l) => sum + l.price * l.qty, 0)` with `formattedTotal = \`₹${total.toFixed(2)}\`` consumed by BOTH `totalBand` texts and a new `placeOrderButton` Pressable (`accessibilityRole="button"`, label from `strings.orders.placeOrder` with formatted total, `disabled={lines.length === 0 || placing}`, `onPress={handlePlaceOrder}` declared as a safe no-op stub filled in during US2); keep all existing cart-item JSX byte-identical
- [X] T012 [US1] Update `client/src/features/orders/components/OrdersScreen/OrdersScreen.styles.ts`: change signature to `createStyles(theme, isCompact)` (update caller), restyle `totalBand` (keep `colors.accentSoft`; padding `spacing.xl`; gap), make `totalValue` accent-colored (`colors.accent`) extrabold at `typography.size.xl`, add `placeOrderButton` (backgroundColor `colors.accent`, borderRadius `radius.button`, minHeight `isCompact ? 64 : 96`, stretch width, centered content) and `placeOrderButtonLabel` (white text, `typography.family.bold`) plus `placeOrderButtonDisabled` (backgroundColor `colors.disabled`) — zero new colors/fonts/tokens (Constitution VIII)

**Checkpoint**: `npm run test:client && npm run typecheck` green; quickstart S1 passes on Web. US1 ships standalone value.

---

## Phase 4: User Story 2 — Pay successfully and see the order under Active Orders (Priority: P2)

**Goal**: Full happy path: Place Order → server-created Razorpay order (authoritative amount) → native/Web sheet → verified confirmation persists Confirmed ORD-#### → cart cleared → new "Active" tab lists orders newest-first via OrderCard.

**Independent Test**: With foundation + this phase: populate cart, pay via Razorpay test mode (`success@razorpay` / test card), observe confirmed order card under Active tab and empty cart; restart app, order persists (quickstart S2).

### Tests for User Story 2 ⚠️

> Server: mock ALL Razorpay HTTP via jest fetch mocks; Firebase Admin mocked following existing `registrationSession.contract.test.ts` patterns. Write FIRST; confirm failures.

- [X] T013 [P] [US2] Create failing `server/src/services/paymentsService.test.ts`: recomputes amountPaise from authoritative menu prices (×100, duplicate itemIds merged), returns session response with provider order id + public keyId + `displayTotal` "₹20.98"; missing item→NOT_FOUND error class, unavailable→CONFLICT, provider fetch failure or missing creds→INTERNAL-class error (FR-011, FR-023)
- [X] T014 [P] [US2] Create failing `server/src/services/orderService.test.ts`: valid HMAC-SHA256(`orderId|paymentId`, secret) timing-safe verify → persists via orderModel, returns OrderResponse; tampered/missing fields → VALIDATION error class with NO model write; ORD-#### minted in 1000–9999 with collision retry; `listOrders(uid)` filters uid and sorts createdAt desc (FR-013/014/017, US4 server half)
- [X] T015 [P] [US2] Create failing `server/src/orders.contract.test.ts` (supertest over `createApp()`): POST `/api/v1/payments/order` → 200/400/401/404/409/500 envelope shapes; POST `/api/v1/orders` → 201 payload / 400 invalid-signature / 401; GET `/api/v1/orders` → 200 newest-first list / 200 `[]` / 401 — all per contracts/http-api.md
- [X] T016 [P] [US2] Create failing `client/src/features/payments/services/razorpayCheckout.test.ts` (mock `Platform.OS`, dynamic import of react-native-razorpay, injected window.Razorpay): android success/error/cancel promise mapping AND web handler/modal.ondismiss mapping produce unified `CheckoutResult`; script injected once via cached loader; options carry key/order_id/amount/currency/theme.color from session (research R3/R4)
- [X] T017 [P] [US2] TDD (thin wrappers — RED+GREEN folded): create failing `client/src/features/payments/services/paymentsApi.test.ts` and `client/src/features/orders/services/ordersApi.test.ts`, then implement both modules — `createCheckoutSession(items, authToken)` → POST `/api/v1/payments/order`, `confirmAndCreateOrder(confirmation, authToken)` → POST `/api/v1/orders`, `listOrders(authToken)` → GET `/api/v1/orders`, all Bearer-authed through apiClient
- [X] T018 [P] [US2] Add failing render tests to `client/src/features/orders/components/OrderCard/OrderCard.test.tsx`: ORD reference heading, `Today · h:mm A` for same-day createdAt (date otherwise), `Confirmed` badge, `2× Egg & Veggie Plate` lines with rupee amounts, `Total ₹20.98` row; theme-token-only styling assertions (FR-016, SC-006)

### Implementation for User Story 2

- [X] T019 [P] [US2] TDD (folded): failing `server/src/models/orderModel.test.ts` (mocked firebase-admin following `cartModel.test.ts`), then implement `createOrder(doc)` auto-id write to `orders` collection and `listOrdersByUid(uid)` read in `server/src/models/orderModel.ts`
- [X] T020 [US2] Implement `server/src/services/paymentsService.ts` to satisfy T013: merge+validate items, read prices via existing `getMenuItem`, compute paise, Basic-auth `POST https://api.razorpay.com/v1/orders` via global `fetch`, typed error classes (depends on T005, T013)
- [X] T021 [US2] Implement `server/src/services/orderService.ts` to satisfy T014: `node:crypto` createHmac + timingSafeEqual verification, ORD-#### minting with bounded collision retries, snapshot assembly, persistence via orderModel, listing (depends on T014, T019)
- [X] T022 [P] [US2] Implement `server/src/controllers/paymentsController.ts` + `server/src/controllers/ordersController.ts` with co-located `.test.ts` units: parse bodies, enforce auth uid, call services, map errors to `failure()` statuses exactly per contracts tables, success via `ok()`/`created()` (depends on T020, T021)
- [X] T023 [US2] Register `POST /api/v1/payments/order`, `POST /api/v1/orders`, `GET /api/v1/orders` behind `requireAuth` in `server/src/routes/index.ts` — turns T015 contract tests green (depends on T022)
- [X] T024 [US2] Implement `client/src/features/payments/services/razorpayCheckout.ts` to satisfy T016: single `openCheckout(session): Promise<CheckoutResult>` seam — web branch loads checkout.js once (cached promise) using `handler`/`modal.ondismiss`; Android branch dynamically imports react-native-razorpay Promise API; native module never loaded on web paths (depends on T016)
- [X] T025 [US2] Implement `client/src/features/orders/components/OrderCard/OrderCard.tsx` + `OrderCard.styles.ts` to satisfy T018 — theme tokens only, strict `ComponentName/.tsx/.styles.ts/.test.tsx` trio convention (Constitution V; depends on T018)
- [X] T026 [P] [US2] Add failing flow tests to `OrdersScreen.test.tsx`: pressing Place Order calls paymentsApi with current cart items + auth token; mocked sheet success → confirm called → `cart.reset()` invoked → view auto-switches to Active segment rendering fetched orders via OrderCard; Active tab selectable via SegmentedToggle and shows `orders.activeEmpty` state when history empty (FR-010/015/016)
- [X] T027 [US2] Implement in `client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx`: full `handlePlaceOrder` (single-flight `placing` guard → `createCheckoutSession` → `openCheckout` → success branch: `confirmAndCreateOrder` → `cart.reset()` → `listOrders` → switch tab to `'active'`), extend `StatusTab` union + SegmentedToggle options with `'active'`, Active-tab ScrollView of OrderCards or `CenteredState` empty view, processing label via `strings.payments.processing` (depends on T024, T025, T026, T017)

**Checkpoint**: Quickstart S2 passes end-to-end on Web (and Android dev build); `npm run test:server` green including contract suite.

---

## Phase 5: User Story 3 — Cancelled or failed payment keeps the cart intact (Priority: P3)

**Goal**: Dismissal and provider-failure outcomes produce distinct friendly messages, zero order writes, untouched cart, immediate retryability.

**Independent Test**: Start checkout then dismiss the sheet → cancellation message, no Active-order entry, quantities intact; force `failure@razorpay` → failure message, same guarantees; retry works (quickstart S3/S4).

### Tests for User Story 3 ⚠️

- [X] T028 [P] [US3] Add failing tests to `OrdersScreen.test.tsx`: `openCheckout` resolving `{kind:'cancelled'}` → cancellation message rendered (`strings.payments.paymentCancelled`), NO `confirmAndCreateOrder` call, NO `cart.reset()`, stays on cart tab, button re-enabled; `{kind:'failed'}` → `strings.payments.paymentFailed` message, same invariants (FR-018/019)

### Implementation for User Story 3

- [X] T029 [US3] Implement unhappy-path branches in `handlePlaceOrder` in `OrdersScreen.tsx`: switch on `CheckoutResult.kind` — cancelled/failed render a dismissible inline message styled with existing theme tokens (LoginScreen-error precedent) and clear `placing`; ensure confirm/reset execute ONLY on `kind==='success'` (depends on T027, T028)

**Checkpoint**: Quickstart S3/S4 pass; no order documents created on either unhappy path.

---

## Phase 6: User Story 4 — Invalid payment results are rejected (Priority: P3)

**Goal**: Tampered/unverifiable confirmations never persist orders (covered server-side in T014/T015/T021/T023); client treats a rejected confirmation exactly like a failure.

**Independent Test**: Mock `confirmAndCreateOrder` rejecting with ApiError VALIDATION → failure message shown, cart intact, no Active navigation; curl tamper check (quickstart S5) returns 400 and leaves history unchanged.

### Tests for User Story 4 ⚠️

- [X] T030 [P] [US4] Add failing test to `OrdersScreen.test.tsx`: sheet succeeds but `confirmAndCreateOrder` rejects (400 `{code:'VALIDATION'}`) → failure-style message rendered, `cart.reset()` NOT called, stays on cart tab, retry possible (completes FR-020 client contract)

### Implementation for User Story 4

- [X] T031 [US4] In `OrdersScreen.tsx`, wrap the confirmation call in try/catch mapping any rejection onto the T029 failure-message path (`strings.payments.checkoutFailed`), mutating nothing besides clearing `placing` (depends on T029, T030)

**Checkpoint**: Quickstart S5 passes; client never navigates to Active on rejected confirmation.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Gates, cross-platform validation, regression proof

- [X] T032 Run full quality gates and fix fallout: `npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`, `npm run lint:client`, `npm run lint:server`, `npm run format:check:client`, `npm run format:check:server`
- [ ] T033 [P] Execute all six scenarios in `specs/008-razorpay-place-order/quickstart.md` manually — Web browser AND Android development build (`cd client && npm run android`); capture any Expo Go limitation encountered in PR notes
- [ ] T034 Regression sweep (SC-007): exercise cart add/increment/decrement/remove, Menu browsing, and Tickets screens on Web confirming zero visual/behavioral drift; verify pre-existing OrdersScreen tests were extended not rewritten; remove dead code introduced by the feature

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (T001–T002)**: none — start immediately
- **Foundational (T003–T009)**: depends on Setup — BLOCKS all stories
- **US1 (T010–T012)**: depends on Foundational (needs T009 strings); fully independent of other stories
- **US2 (T013–T027)**: depends on Foundational; server slice (T013–T015 RED, T019–T023 GREEN) and client slice (T016–T018 RED, T024–T025 GREEN) are mutually parallel until integration tasks T026–T027
- **US3 (T028–T029)**: depends on US2's T027 (extends `handlePlaceOrder`)
- **US4 (T030–T031)**: depends on US3's T029 (shares the failure-message path); server-side tamper coverage already delivered inside US2
- **Polish (T032–T034)**: depends on all stories complete

### User Story Dependencies

- **US1**: Fully independent (client-only) — shippable MVP alone
- **US2**: Foundation only; integrates US1's button handler
- **US3**: Extends US2's flow; verifiable via mocked checkout results without provider
- **US4**: Thin client slice over US2/US3 machinery

### Within Each Story

RED tests before GREEN implementation; models before services before controllers/routes; API seams before screen integration; complete story before next priority.

### Parallel Opportunities

- Foundational: T003, T004, T005, T006, T008, T009 all [P]
- US2 RED batch: T013–T018 together (six distinct files); server GREEN ∥ client GREEN across different trees
- US1 (one developer) proceeds while another builds the US2 server slice — zero file overlap

---

## Parallel Example: User Story 2

```bash
# RED batch — six files, launch together:
Task: "T013 paymentsService.test.ts"   Task: "T014 orderService.test.ts"
Task: "T015 orders.contract.test.ts"   Task: "T016 razorpayCheckout.test.ts"
Task: "T017 paymentsApi/ordersApi TDD" Task: "T018 OrderCard.test.tsx"

# Server GREEN chain: T019 (∥ T020 start) → T020 → T021 → T022 → T023
# Client GREEN chain: T024 → T025 → T026 → T027
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phases 1–2 (Setup + Foundation)
2. Phase 3 (US1) → **STOP and VALIDATE**: totals/button behaviors + gates
3. Demo-ready: accurate totals and a disabled-safe Place Order button (no charging yet)

### Incremental Delivery

- Add US2 → real payment path + persistent Active history (validate quickstart S2)
- Add US3 → guard rails (S3/S4) → add US4 → security closure (S5)
- Polish (T032–T034) → Constitution Definition of Done

### Notes

- Every TDD-labeled task starts with the failing test; commit per logical group using the `Implemented <scope>` convention
- Thin delegation units (api wrappers T017, orderModel T019, controllers T022) fold RED+GREEN into one task deliberately; core logic keeps them split for clear RED evidence
- Do NOT touch shared `PrimaryButton`/`AppButton`, cart-item JSX, Menu, or Tickets screens (spec FR-009)
