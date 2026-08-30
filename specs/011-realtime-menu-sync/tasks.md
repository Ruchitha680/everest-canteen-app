# Tasks: Real-Time Menu Sync

**Input**: Design documents from `/specs/011-realtime-menu-sync/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: TDD approach — tests written first, confirmed failing, then implemented per constitution Principles X–XI.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Add centralized user-facing strings for the new feature

- [x] T001 [P] Add toast, unavailable, and inline warning strings to `client/src/constants/strings.json` under new `"realtimeSync"` key

---

## Phase 2: Foundational — Global Toast System

**Purpose**: Global toast notification infrastructure that US1 depends on

**⚠️ CRITICAL**: US1 cannot be completed until this phase is done

### Tests (RED → GREEN)

- [x] T002 [P] Write tests for ToastContext in `client/src/features/toast/context/ToastContext.test.tsx` — verify `show()` renders message, auto-dismiss after duration, queuing multiple toasts
- [x] T003 [P] Write tests for Toast component in `client/src/features/toast/components/Toast/Toast.test.tsx` — verify renders message, applies correct styling, dismiss button works

### Implementation (GREEN)

- [x] T004 [P] Create Toast types in `client/src/features/toast/types.ts` — `ToastMessage`, `ToastContextValue` interfaces
- [x] T005 Create ToastContext and ToastProvider in `client/src/features/toast/context/ToastContext.tsx` — state management, `show()` function, auto-dismiss timer, toast queue
- [x] T006 [P] Create Toast component in `client/src/features/toast/components/Toast/Toast.tsx` — absolutely-positioned overlay, auto-dismiss, dismiss button
- [x] T007 [P] Create Toast styles in `client/src/features/toast/components/Toast/Toast.styles.ts` — theme-aware styling matching existing LoginScreen toast pattern
- [x] T008 Wire ToastProvider into `client/app/_layout.tsx` — add between ThemeProvider and SessionProvider; export `useToast` hook

**Checkpoint**: Toast system functional — `useToast().show("test")` displays a toast anywhere in the app

---

## Phase 3: Foundational — Cart Menu Listener + Validation Hook

**Purpose**: Core infrastructure that reacts to menu changes and validates cart state. US1, US2, US3 all depend on this.

### Tests (RED → GREEN)

- [x] T009 [P] Write tests for `useCartValidation` hook in `client/src/features/cart/hooks/useCartValidation.test.tsx` — verify detects unavailable items, detects below-minimum quantities, computes `canPlaceOrder` correctly, recomputes when menu changes

### Implementation (GREEN)

- [x] T010 Create `useCartValidation` hook in `client/src/features/cart/hooks/useCartValidation.ts` — reads `useCart()` and `useMenuData()`, returns `CartValidationResult` with `hasUnavailableItems`, `hasQuantityViolations`, `canPlaceOrder`, `itemValidations[]`
- [x] T011 Add menu-change listener to `CartContext` in `client/src/features/cart/context/CartContext.tsx` — `useEffect` that subscribes to `items` from `useMenuData()`, on each change: removes cart entries for newly unavailable items (with toast), removes entries with qty 0 after clamp
- [x] T012 Write tests for the menu-change listener behavior in `client/src/features/cart/context/CartContext.test.tsx` — verify item removed from cart when menu marks unavailable, verify toast shown on removal, verify cart total recalculates

**Checkpoint**: Cart auto-removes unavailable items and shows toasts when menu changes

---

## Phase 4: User Story 1 — Chef Disables an Item (Priority: P1) 🎯 MVP

**Goal**: When Chef disables an item, User sees it as Unavailable with toast; if in cart, item is removed and Place Order is disabled

**Independent Test**: Disable an item on Chef side → User sees Unavailable label + toast, item removed from cart, Place Order disabled

### Implementation

- [x] T013 [P] [US1] Create `InlineWarning` component in `client/src/components/InlineWarning/InlineWarning.tsx` — reusable warning display with icon + message, theme-aware
- [x] T014 [P] [US1] Create `InlineWarning` styles in `client/src/components/InlineWarning/InlineWarning.styles.ts`
- [x] T015 [P] [US1] Write tests for `InlineWarning` in `client/src/components/InlineWarning/InlineWarning.test.tsx`
- [x] T016 [US1] Update `OrdersScreen` in `client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx` — import `useCartValidation`, compute `canPlaceOrder`, disable Place Order button when `!canPlaceOrder`, render unavailable items with reduced opacity + strikethrough + "Unavailable" label, show `InlineWarning` for items below minimum
- [x] T017 [US1] Update `OrdersScreen` styles in `client/src/features/orders/components/OrdersScreen/OrdersScreen.styles.ts` — add unavailable item styling (opacity, strikethrough), inline warning positioning
- [x] T018 [US1] Write tests for `OrdersScreen` unavailable item behavior in `client/src/features/orders/components/OrdersScreen/OrdersScreen.test.tsx` — verify Place Order disabled when cart has unavailable items, verify unavailable visual treatment rendered

**Checkpoint**: US1 complete — Chef disabling item → User sees Unavailable + toast + cart cleaned + Place Order disabled

---

## Phase 5: User Story 2 — Chef Changes Minimum Quantity (Priority: P1)

**Goal**: When Chef increases minimum quantity, User sees inline warning if cart qty is below new minimum; Place Order disabled until corrected

**Independent Test**: Change min qty on Chef side → User sees inline warning below cart item, Place Order disabled, re-enabled when qty meets minimum

### Implementation

- [x] T019 [US2] Verify `useCartValidation` hook already detects below-minimum quantities (from T010) — ensure `itemValidations` includes `isBelowMinimum`, `requiredMinimum`, `currentQuantity` for each cart item
- [x] T020 [US2] Verify `OrdersScreen` already renders `InlineWarning` for below-minimum items (from T016) — ensure warning text matches spec: "{itemName} requires minimum {minQty} units"
- [x] T021 [US2] Write tests for minimum quantity warning behavior in `client/src/features/orders/components/OrdersScreen/OrdersScreen.test.tsx` — verify inline warning shown when cart qty < min, verify warning disappears when qty increased to meet min, verify Place Order re-enabled

**Checkpoint**: US2 complete — Chef increasing min qty → User sees persistent inline warning, Place Order disabled until qty corrected

---

## Phase 6: User Story 3 — Order Placement Validation (Priority: P1)

**Goal**: Server validates cart items against current menu before creating order; rejects if unavailable or below minimum

**Independent Test**: Add items to cart, disable/change on Chef side, attempt to place order → server rejects with descriptive error

### Implementation (Server)

- [x] T022 [P] [US3] Extend `MenuItemDocument` in `server/src/types/cart.ts` — add `minQuantity: number | null` and `categoryId: string` fields
- [x] T023 [P] [US3] Update `getMenuItem()` in `server/src/models/menuModel.ts` — read `minQuantity` and `categoryId` from Firestore document
- [x] T024 [US3] Add menu validation to `confirmPaymentAndCreateOrder()` in `server/src/services/orderService.ts` — after reading cart, for each item: fetch via `getMenuItem()`, check `available === true`, check `qty >= (minQuantity ?? 1)`, use current `price` for line amounts; throw `OrderValidationError` with item name and details on failure
- [x] T025 [US3] Write contract test for order validation in `server/src/orderValidation.contract.test.ts` — test: order rejected when cart has unavailable item (400 VALIDATION), order rejected when qty below minimum (400 VALIDATION), order succeeds when all items valid (201)
- [x] T026 [US3] Write unit test for order validation logic in `server/src/services/orderService.test.ts` — test: validation catches unavailable items, validation catches below-minimum quantities, validation uses current price not cart price

**Checkpoint**: US3 complete — server rejects orders with unavailable items or below-minimum quantities

---

## Phase 7: User Story 4 — Chef Changes Item Category (Priority: P2)

**Goal**: Item moves to new category on both sides with no duplicates; attributes preserved

**Independent Test**: Move item to different category on Chef side → appears in new category on User side, not in old, all attributes unchanged

### Implementation

- [x] T027 [P] [US4] Verify existing category change flow works correctly — `MenuDataContext.saveItem(draft, existingItemId)` already calls `syncUpdatedItem(id, draft)` which pushes `categoryId` change to server; confirm `subscribeToMenuItems` picks up the change
- [x] T028 [US4] Write tests to verify no duplicate items after category change in `client/src/features/menu/context/MenuDataContext.test.tsx` — test: item moved to new category not in old, item count unchanged, item attributes preserved
- [x] T029 [US4] Verify server PATCH endpoint preserves item attributes when only `categoryId` changes — confirm `updateMenuItemHandler` in `server/src/controllers/menuController.ts` only updates provided fields

**Checkpoint**: US4 complete — category changes propagate correctly with no duplicates

---

## Phase 8: User Story 5 — Past Orders Show Unavailable Items (Priority: P2)

**Goal**: Past orders display "UNAVAILABLE" label on items that are currently disabled

**Independent Test**: Place order, disable one item, view past order → disabled item shows "UNAVAILABLE" label

### Implementation
- [x] T030 [US5] Modify `OrderCard` in `client/src/features/orders/components/OrderCard/OrderCard.tsx` — import `useMenuData()`, for each line item check `items.find(m => m.id === line.itemId)?.isAvailable`, if `false` render "UNAVAILABLE" label with strikethrough styling on the line

- [x] T031 [US5] Update `OrderCard` styles in `client/src/features/orders/components/OrderCard/OrderCard.styles.ts` — add unavailable line styling (strikethrough text, "UNAVAILABLE" badge)

- [x] T032 [P] [US5] Write tests for `OrderCard` unavailable labeling in `client/src/features/orders/components/OrderCard/OrderCard.test.tsx` — test: unavailable item shows "UNAVAILABLE" label, available item does not, mixed order shows labels only on unavailable items
**Checkpoint**: US5 complete — past orders correctly label unavailable items

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Final validation, regression testing, and cleanup

- [x] T033 Run `npm run test:client` — verify all client tests pass
- [x] T034 Run `npm run test:server` — verify all server tests pass
- [x] T035 Run `npm run typecheck` — verify client TypeScript compiles
- [x] T036 Run `npm run typecheck:server` — verify server TypeScript compiles
- [x] T037 Run `npm run lint` (if configured) — verify no lint errors (not configured, skipped)
- [ ] T038 Manual smoke test: Chef disables item → User sees unavailable + toast + cart cleaned
- [ ] T039 Manual smoke test: Chef changes min qty → User sees inline warning, Place Order disabled
- [ ] T040 Manual smoke test: Place order with stale cart → server rejects with error
- [ ] T041 Manual smoke test: Chef moves category → item in new category, no duplicates
- [ ] T042 Manual smoke test: Past order shows "UNAVAILABLE" on disabled items
- [ ] T043 Verify existing order, cart, payment, and menu functionality not broken (regression)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — can start immediately
- **Phase 2 (Toast)**: No dependencies — can start immediately (parallel with Phase 1)
- **Phase 3 (Cart Listener)**: Depends on Phase 2 (uses `useToast`)
- **Phase 4 (US1)**: Depends on Phase 3 (uses `useCartValidation`)
- **Phase 5 (US2)**: Depends on Phase 4 (extends `OrdersScreen` with inline warnings)
- **Phase 6 (US3)**: Server-side — can run in parallel with Phases 4–5 (independent codebase)
- **Phase 7 (US4)**: Depends on Phase 3 (verifies real-time category sync works)
- **Phase 8 (US5)**: Depends on Phase 3 (uses `useMenuData()` for availability check)
- **Phase 9 (Polish)**: Depends on all user stories complete

### User Story Dependencies

- **US1 (P1)**: Depends on Toast (Phase 2) + Cart Listener (Phase 3)
- **US2 (P1)**: Depends on US1 (shares OrdersScreen changes)
- **US3 (P1)**: Server-side only — can run parallel with US1/US2
- **US4 (P2)**: Depends on Cart Listener (Phase 3) — verifying existing flow
- **US5 (P2)**: Depends on Cart Listener (Phase 3) — uses `useMenuData()`

### Parallel Opportunities

- Phase 1 + Phase 2 can run simultaneously
- Phase 6 (server) can run parallel with Phases 4–5 (client)
- Phase 7 + Phase 8 can run in parallel (independent files)
- Within Phase 2: T002 + T003 (tests) parallel, T004 + T006 + T007 (new files) parallel
- Within Phase 4: T013 + T014 + T015 (InlineWarning) parallel

---

## Parallel Example: User Story 1

```bash
# Toast system (prerequisite) — tests first:
Task: "T002 Write tests for ToastContext in client/src/features/toast/context/ToastContext.test.tsx"
Task: "T003 Write tests for Toast component in client/src/features/toast/components/Toast/Toast.test.tsx"

# Toast implementation — parallel new files:
Task: "T004 Create Toast types in client/src/features/toast/types.ts"
Task: "T006 Create Toast component in client/src/features/toast/components/Toast/Toast.tsx"
Task: "T007 Create Toast styles in client/src/features/toast/components/Toast/Toast.styles.ts"

# Cart listener + validation — then:
Task: "T009 Write tests for useCartValidation hook"
Task: "T010 Create useCartValidation hook"
Task: "T011 Add menu-change listener to CartContext"

# US1 orders screen:
Task: "T013 + T014 + T015 InlineWarning (parallel)"
Task: "T016 Update OrdersScreen"
Task: "T018 Write OrdersScreen tests"
```

---

## Implementation Strategy

### MVP First (User Stories 1 + 2 + 3)

1. Complete Phase 1: Setup (strings)
2. Complete Phase 2: Toast system
3. Complete Phase 3: Cart menu listener + validation hook
4. Complete Phase 4: US1 (Chef disables item)
5. Complete Phase 5: US2 (Chef changes min qty)
6. Complete Phase 6: US3 (Server validation)
7. **STOP and VALIDATE**: Test all P1 stories together
8. Deploy/demo if ready

### Incremental Delivery

1. Setup + Toast + Cart Listener → Foundation ready
2. US1 (disable) → Test independently → MVP!
3. US2 (min qty) → Test independently → Enhanced MVP
4. US3 (server validation) → Test independently → Secure MVP
5. US4 (category) + US5 (past orders) → Test independently → Full feature
6. Polish → Regression testing → Release

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Toast + Cart Listener together
2. Once foundation is done:
   - Developer A: US1 + US2 (client-side cart + orders screen)
   - Developer B: US3 (server-side validation)
   - Developer C: US4 + US5 (category + past orders)
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- TDD enforced per constitution: tests written first, confirmed failing, then implemented
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
