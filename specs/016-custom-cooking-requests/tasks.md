# Tasks: Custom Cooking Requests on Orders

**Input**: Design documents from `/specs/016-custom-cooking-requests/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included — TDD is mandated by `.specify/memory/constitution.md` (Principle X, non-negotiable) and plan.md enumerates test files. Per-story test tasks come FIRST and must be observed RED before the matching implementation task. Exception: US3 regression guards may pass immediately by design (they pin existing behaviour).

**Organization**: Tasks are grouped by user story so each story can be implemented, tested, and delivered independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (US1–US4)
- Every task names an exact file path

## Path Conventions

Structure per plan.md: client feature folders under `client/src/features/`, shared client
components under `client/src/components/`, strings in `client/src/constants/strings.json`,
layered Express backend under `server/src/`.

---

## Phase 1: Setup

**Purpose**: Confirm a green baseline so any post-change failure is attributable to this feature

- [X] T001 Run baseline quality gates (`npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`) from repository root and record a green baseline before any edits — GREEN: client 154 suites/2007 tests, server 70 suites/1150 tests, both typechecks exit 0

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared type + string foundations every user story depends on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T002 [P] Add optional `cookingRequest?: string` to `CartLine` and `OrderLineItem` in `client/src/features/orders/types.ts` (per data-model.md entities 2 and 5)
- [X] T003 [P] Add optional `cookingRequest?: string` to `CheckoutItemRequest` and `PaymentIntentItem` in `server/src/types/payments.ts` and to `OrderLineItem` in `server/src/types/order.ts` (per contracts/)
- [X] T004 [P] Add user-facing strings under `orders.*` in `client/src/constants/strings.json`: `customizeOrder` (option label), `customizeOrderTitle`, `customizeOrderPlaceholder`, `customizeOrderSave`, `customizeOrderCancel`, `cookingRequestLabel`, `customizeOrderAccessibilityLabel` (constitution VII — no hardcoded UI copy)

**Checkpoint**: Foundation ready — user story implementation can now begin

---

## Phase 3: User Story 1 - Customer Adds a Cooking Request to an Item (Priority: P1) 🎯 MVP

**Goal**: Customer taps **Customize Order** below a cart line, saves/cancels a free-text request in a popup, sees it displayed below the item, and it survives navigation/app restart before checkout.

**Independent Test**: Open the cart → tap Customize Order under an item → type a request → Save → text appears below that line; Cancel discards changes; restart/navigate away and back → text persists; clearing → text disappears.

### Tests for User Story 1 (TDD — write FIRST, confirm RED)

- [X] T005 [P] [US1] Request-storage tests (per-user key round-trip, missing key → `{}`, corrupt JSON → `{}`, non-string values rejected) in `client/src/features/cart/services/cartStorage.test.ts`
- [X] T006 [P] [US1] Cart request-state tests (save stores trimmed text; empty/whitespace save clears; `remove(itemId)` drops the request; hydration prunes requests for zero-qty items; `reset()` clears all; persisted via storage) in `client/src/features/cart/context/CartContext.test.tsx`
- [X] T007 [P] [US1] Dialog behaviour tests (opens pre-filled with existing request; Save emits trimmed text and closes; Cancel and outside-tap close without emitting; input bounded at 200 chars) in `client/src/features/orders/components/CustomizeOrderDialog/CustomizeOrderDialog.test.tsx`
- [X] T008 [P] [US1] Cart-line UI tests (Customize Order option visible below each line; tapping opens dialog; saved request rendered below its own line; cleared request disappears; no request → no placeholder) in `client/src/features/orders/components/CartLineRow/CartLineRow.test.tsx`

### Implementation for User Story 1

- [X] T009 [US1] Implement `loadCartRequests` / `saveCartRequests` / request validation (string values, ≤200 after trim, empty dropped) with AsyncStorage key `cartRequests:<userId>` in `client/src/features/cart/services/cartStorage.ts` (depends on T005)
- [X] T010 [US1] Add `requests` map, `setRequest(itemId, text)`, prune-on-remove, prune-on-hydration, and `reset()` clearing to `client/src/features/cart/context/CartContext.tsx` — requests stay local, never sent in `cartApi.ts` (depends on T006, T009)
- [X] T011 [P] [US1] Create `CustomizeOrderDialog.tsx` + `CustomizeOrderDialog.styles.ts` in `client/src/features/orders/components/CustomizeOrderDialog/` using existing `AppModal` + `TextInputField` (`multiline`, `maxLength=200`) with Save/Cancel buttons styled after `ConfirmDialog` (depends on T007, T004)
- [X] T012 [US1] Wire the **Customize Order** option, saved-request display, and dialog open/save/cancel into `client/src/features/orders/components/CartLineRow/CartLineRow.tsx` + `CartLineRow.styles.ts`, reading/writing `cart.requests` directly (depends on T008, T011, T010)

**Checkpoint**: US1 fully functional and testable independently — cart capture works with no server changes

---

## Phase 4: User Story 2 - Chef Sees Highlighted Requests While Preparing (Priority: P1)

**Goal**: A saved request travels checkout → payment intent → order document and renders highlighted under the correct item on the chef's Orders screen (and every `OrderCard` consumer).

**Independent Test**: As customer, place an order with a request on one item and none on another; as chef, open the queue → request appears highlighted under its item, other item shows nothing; no push notification content changed.

### Tests for User Story 2 (TDD — write FIRST, confirm RED)

- [X] T013 [P] [US2] Checkout-validation tests in `server/src/services/paymentsService.test.ts`: valid request stored on intent item; >200 chars → `CheckoutValidationError`; whitespace-only → dropped; non-string → error; duplicate `itemId` with conflicting non-empty requests → error (contract rules in `contracts/checkout-session-request.md`)
- [X] T014 [P] [US2] Order-construction tests in `server/src/services/orderService.test.ts`: `createOrderForPaidIntent` copies `cookingRequest` onto the line; intent without request → key omitted entirely; `amountPaise` identical with/without request
- [X] T015 [P] [US2] OrderCard render tests in `client/src/features/orders/components/OrderCard/OrderCard.test.tsx`: highlighted request block under the owning line; multi-item order attributes each request to its own line; absent request → no block (FR-010); legacy order shape unchanged
- [X] T016 [P] [US2] Client payload tests in `client/src/features/payments/services/paymentsApi.test.ts`: `createCheckoutSession` includes `cookingRequest` when provided, omits the key when absent (exact body assertions alongside existing `apiPost` expectations)

### Implementation for User Story 2

- [X] T017 [US2] Validate and normalize `cookingRequest` inside `mergeAndValidateItems` in `server/src/services/paymentsService.ts` (trim, ≤200, whitespace→absent, conflict→400) and store on `PaymentIntentItem` in `createCheckoutSession` (depends on T013)
- [X] T018 [P] [US2] Copy `entry.cookingRequest` onto `OrderLineItem` in `createOrderForPaidIntent` in `server/src/services/orderService.ts`, omitting the key when absent (depends on T014)
- [X] T019 [P] [US2] Extend the checkout item payload type and emit `cookingRequest` in `createCheckoutSession` in `client/src/features/payments/services/paymentsApi.ts` (depends on T016)
- [X] T020 [US2] Map `cart.requests` into `CartLine.cookingRequest` in `client/src/features/orders/hooks/useCartLines.ts` (depends on T010, T002)
- [X] T021 [US2] Pass `line.cookingRequest` (present-only, post-trim) into `createCheckoutSession` items inside `handlePlaceOrder` in `client/src/features/orders/hooks/useCheckout.ts` (depends on T020, T019)
- [X] T022 [US2] Render the highlighted cooking-request block (accent-tinted style from theme tokens + `cookingRequestLabel`) beneath each line in `client/src/features/orders/components/OrderCard/OrderCard.tsx` + `OrderCard.styles.ts` with testID `cooking-request-<itemId>` (depends on T015, T002, T004)

**Checkpoint**: End-to-end pipeline works — request captured, charged order carries it, chef sees it highlighted

---

## Phase 5: User Story 3 - Empty Requests Never Disrupt Ordering (Priority: P2)

**Goal**: Orders with no (or emptied) requests behave byte-identically to today through checkout, payment, and placement; requests never change amounts.

**Independent Test**: Place an order with zero requests end to end and compare against current behaviour; place paired orders (with/without requests) and verify identical charges.

### Tests for User Story 3 (regression guards)

- [X] T023 [P] [US3] Regression test in `server/src/services/orderValidation.contract.test.ts`: intent items without `cookingRequest` produce an order with no such key and unchanged `amountPaise`; confirm request body unchanged (pins contracts/order-line-item.md compatibility matrix)
- [X] T024 [P] [US3] Integration test in `client/src/features/orders/components/OrdersScreen/OrdersScreen.test.tsx`: placing an order with no stored requests calls `createCheckoutSession` with items lacking the `cookingRequest` key (existing mocked-checkout harness at line 64)
- [X] T025 [P] [US3] Guard test in `client/src/features/orders/services/orderSummaryGuard.test.ts`: legacy cached order JSON (no `cookingRequest` on lines) and new order JSON (with it) both pass `isOrderSummary` identically

### Implementation for User Story 3

- [X] T026 [US3] Add a defensive trim-and-omit filter for empty/whitespace requests in the `handlePlaceOrder` payload mapping in `client/src/features/orders/hooks/useCheckout.ts` so a request can never reach checkout as `""` (depends on T024, T021)

**Checkpoint**: US3 verified — request-free ordering provably unchanged, amount parity covered by T014

---

## Phase 6: User Story 4 - Customer Can Review Their Own Requests (Priority: P3)

**Goal**: After placement, the customer sees their saved request beneath the corresponding item on their own order card; legacy/request-free orders show nothing.

**Independent Test**: Place an order with a request, open the customer Orders screen → request appears beneath the same item; an order without a request (or a legacy order) shows no placeholder.

### Tests for User Story 4

- [X] T027 [P] [US4] Customer-surface test in `client/src/features/orders/components/OrdersScreen/OrdersScreen.test.tsx`: an ongoing order whose line carries `cookingRequest` renders the text beneath that line in the customer list; order without the field renders no placeholder

**Implementation note for US4**: No separate implementation tasks — FR-014 is satisfied by
the shared `OrderCard` render delivered in T022 (US2), and orphan prevention
(FR-015 / US4 scenario 2) is delivered by T010's prune-on-remove plus T006's tests. This
phase verifies the customer-facing surface independently. Reaching this checkpoint without
US2 would require T022 first (see Dependencies).

**Checkpoint**: All four user stories independently verified

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Constitution gates and end-to-end validation across all stories

- [X] T028 [P] Run full gates from repository root: `npm run lint:client`, `npm run lint:server`, `npm run format:check:client`, `npm run format:check:server`, `npm run typecheck`, `npm run typecheck:server`, `npm run test:client`, `npm run test:server` — fix any failures introduced by this feature
- [X] T029 [P] Constitution spot-check: no iOS-specific files, no new npm dependencies, all new UI copy resolves via `client/src/constants/strings.json`, all new colors/spacing come from theme tokens (`.specify/memory/constitution.md` II/V/VII/VIII)
- [ ] T030 Execute the manual smoke path in `specs/016-custom-cooking-requests/quickstart.md` (Android or Web) covering spec SC-001 through SC-007: save/cancel/persist, amount parity, chef highlight, customer view, legacy rendering, unchanged notifications
- [ ] T031 Create the feature commit with the convention message `Implemented custom cooking requests` — only when a commit is explicitly requested (constitution commit standard)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — starts immediately
- **Foundational (Phase 2)**: Depends on Phase 1 — BLOCKS all user stories
- **US1 (Phase 3)**: Depends on Foundational — no dependency on other stories
- **US2 (Phase 4)**: Depends on Foundational + **US1's T010** (requests state feeds `useCartLines`/checkout) — server-side tasks T013/T014/T016/T018 are independent of US1 and can start right after Foundational
- **US3 (Phase 5)**: Depends on US2 (T021/T026 extend the same checkout mapping in `useCheckout.ts`)
- **US4 (Phase 6)**: Depends on US2's T022 (shared OrderCard render) and US1's T010 (orphan prevention)
- **Polish (Phase 7)**: Depends on all desired stories being complete

### User Story Dependencies

```text
Phase 1 → Phase 2 ──┬→ US1 (T005–T012) ──→ US2 client tasks (T020–T022) ──→ US3 (T023–T026) ──┐
                    │                        ↑                                    ↗          │
                    └→ US2 server tasks ─────┘                              US4 (T027) ←──────┤
                       (T013, T014, T016, T018 — need only Foundational)  (needs T022+T010)  │
                                                                                             ↓
                                                                                  Phase 7 Polish
```

- **US1 (P1)**: Start after Foundational; fully independent; MVP deliverable
- **US2 (P1)**: Server tasks parallel with US1; client tasks need US1's cart state
- **US3 (P2)**: After US2 (same file `useCheckout.ts` — avoids conflicts)
- **US4 (P3)**: After US2 (render) + US1 (state); verification-only

### Within Each Story

- All test tasks before their matching implementation task (RED → GREEN)
- Types (Phase 2) before code that uses them
- Storage before context, dialog before wiring (US1)
- Validation before snapshot before render (US2)

## Parallel Opportunities

- **Phase 2**: T002 ∥ T003 ∥ T004 (three different files)
- **US1 tests**: T005 ∥ T006 ∥ T007 ∥ T008 (four different test files)
- **US1 implementation**: T011 ∥ (T009 → T010 sequence); T012 last
- **US2 tests**: T013 ∥ T014 ∥ T015 ∥ T016 (server + client, four files)
- **US2 implementation**: T018 ∥ T019 ∥ T022's file work ∥ (server vs client); T017 ∥ T018 are independent of all client tasks
- **US2 server stream ∥ US1 client stream**: after Foundational, T013/T014/T016 run alongside all of US1
- **US3 tests**: T023 ∥ T024 ∥ T025 (three files)
- **Polish**: T028 ∥ T029

### Parallel Example: User Story 2

```bash
# Launch all US2 tests together (after Foundational):
Task: "Checkout-validation tests in server/src/services/paymentsService.test.ts"
Task: "Order-construction tests in server/src/services/orderService.test.ts"
Task: "OrderCard render tests in client/src/features/orders/components/OrderCard/OrderCard.test.tsx"
Task: "Client payload tests in client/src/features/payments/services/paymentsApi.test.ts"

# Then implementation (server stream can run with US1 client stream):
Task: "Validate cookingRequest in mergeAndValidateItems (server/src/services/paymentsService.ts)"
Task: "Copy cookingRequest in createOrderForPaidIntent (server/src/services/orderService.ts)"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001)
2. Complete Phase 2: Foundational (T002–T004) — CRITICAL, blocks stories
3. Complete Phase 3: User Story 1 (T005–T012)
4. **STOP and VALIDATE**: run the US1 independent test (save/cancel/display/persist in cart)
5. Demo-ready: customers can capture requests locally, zero server risk

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. US1 → test independently → deliver (MVP: capture + local persistence)
3. US2 → test independently → deliver (pipeline + chef highlight — feature complete end to end)
4. US3 → regression-verify ordering/payment unchanged → hardens the release
5. US4 → customer-surface verification → closes spec coverage
6. Polish (T028–T031) → constitution gates + quickstart sign-off

### Recommended execution order

`T001 → T002–T004 → (US1 ∥ US2-server) → US2-client → US3 → US4 → T028–T031`

---

## Notes

- [P] tasks touch different files with no dependencies on incomplete tasks
- [Story] labels (US1–US4) map to spec.md user stories for traceability
- Each story is independently completable and testable; stop at any checkpoint to validate
- Tests must be observed failing (RED) for new behaviour before implementation; US3 guards
  are pinned-regression tests that may pass immediately
- Avoid editing `useCheckout.ts` from two stories simultaneously (US2 and US3 both touch it — hence the ordering constraint)
- Total: 31 tasks — Setup 1, Foundational 3, US1 8, US2 10, US3 4, US4 1, Polish 4
