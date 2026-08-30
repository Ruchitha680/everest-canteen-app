# Tasks: Cart Persistence

**Input**: Design documents from `/specs/011-cart-persistence/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Included — TDD is mandatory per constitution (Principle X). Tests are written FIRST and must FAIL before implementation.

**Organization**: Tasks grouped by user story for independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Exact file paths included in every description

---

## Phase 1: Setup

**Purpose**: Verify existing infrastructure and project conventions

- [ ] T001 Verify AsyncStorage dependency is installed in client/package.json
- [ ] T002 Review existing storage pattern in client/src/features/menu/services/menuStorage.ts for load/save conventions
- [ ] T003 Review existing CartContext in client/src/features/cart/context/CartContext.tsx and CartContext.test.tsx for test patterns

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Create `cartStorage.ts` module — the persistence layer that ALL user stories depend on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Tests for cartStorage (write FIRST — must FAIL)

- [ ] T004 [P] Write failing test: loadCartQuantities returns empty object when AsyncStorage is empty — client/src/features/cart/services/cartStorage.test.ts
- [ ] T005 [P] Write failing test: loadCartQuantities returns valid quantities when stored JSON is valid — client/src/features/cart/services/cartStorage.test.ts
- [ ] T006 [P] Write failing test: loadCartQuantities returns empty object when stored JSON is malformed — client/src/features/cart/services/cartStorage.test.ts
- [ ] T007 [P] Write failing test: loadCartQuantities returns empty object when values are wrong type — client/src/features/cart/services/cartStorage.test.ts
- [ ] T008 [P] Write failing test: loadCartQuantities returns empty object when stored value is an array — client/src/features/cart/services/cartStorage.test.ts
- [ ] T009 [P] Write failing test: saveCartQuantities writes JSON to AsyncStorage with correct key — client/src/features/cart/services/cartStorage.test.ts
- [ ] T010 [P] Write failing test: saveCartQuantities swallows AsyncStorage errors — client/src/features/cart/services/cartStorage.test.ts
- [ ] T011 [P] Write failing test: clearCartQuantities removes the AsyncStorage key — client/src/features/cart/services/cartStorage.test.ts
- [ ] T012 [P] Write failing test: storage key is namespaced by userId (cart:{uid} vs cart:guest) — client/src/features/cart/services/cartStorage.test.ts
- [ ] T013 [P] Write failing test: isValidCartQuantities returns true for valid shape — client/src/features/cart/services/cartStorage.test.ts
- [ ] T014 [P] Write failing test: isValidCartQuantities returns false for negative numbers — client/src/features/cart/services/cartStorage.test.ts
- [ ] T015 [P] Write failing test: isValidCartQuantities returns false for Infinity/NaN values — client/src/features/cart/services/cartStorage.test.ts

### Implementation for cartStorage

- [ ] T016 Create isValidCartQuantities type guard in client/src/features/cart/services/cartStorage.ts
- [ ] T017 Implement loadCartQuantities(userId) with shape validation in client/src/features/cart/services/cartStorage.ts
- [ ] T018 Implement saveCartQuantities(userId, quantities) with error swallowing in client/src/features/cart/services/cartStorage.ts
- [ ] T019 Implement clearCartQuantities(userId) with error swallowing in client/src/features/cart/services/cartStorage.ts
- [ ] T020 Run cartStorage tests — verify all 12 tests pass (RED → GREEN complete)

**Checkpoint**: cartStorage module is complete and tested in isolation. User story implementation can begin.

---

## Phase 3: User Story 1 + 2 — Cart Survives Restart & Hot Reload (Priority: P1) 🎯 MVP

**Goal**: Cart items and quantities persist across app restarts, page refreshes, and hot reloads with no flash of empty cart

**Independent Test**: Add items → force-close app/refresh page → reopen → verify exact same items and quantities

### Tests for Cart Hydration (write FIRST — must FAIL)

- [ ] T021 [P] [US1] Write failing test: CartProvider restores quantities from AsyncStorage on mount — client/src/features/cart/context/CartContext.test.tsx
- [ ] T022 [P] [US1] Write failing test: CartProvider starts with empty cart when AsyncStorage is empty — client/src/features/cart/context/CartContext.test.tsx
- [ ] T023 [P] [US1] Write failing test: CartProvider ignores malformed stored data and starts with empty cart — client/src/features/cart/context/CartContext.test.tsx
- [ ] T024 [P] [US2] Write failing test: increment persists quantities to AsyncStorage — client/src/features/cart/context/CartContext.test.tsx
- [ ] T025 [P] [US2] Write failing test: decrement persists updated quantities to AsyncStorage — client/src/features/cart/context/CartContext.test.tsx
- [ ] T026 [P] [US2] Write failing test: remove persists updated quantities to AsyncStorage — client/src/features/cart/context/CartContext.test.tsx

### Implementation for Cart Hydration

- [ ] T027 [US1] Add hydration useEffect to CartProvider: read session uid, call loadCartQuantities, setQuantities on success — client/src/features/cart/context/CartContext.tsx
- [ ] T028 [US1] Add persistence useEffect to CartProvider: debounce writes via saveCartQuantities on every quantities change — client/src/features/cart/context/CartContext.tsx
- [ ] T029 [US2] Ensure reset() triggers persistence write (quantities becomes {}) — client/src/features/cart/context/CartContext.test.tsx
- [ ] T030 Run CartContext tests — verify hydration + persistence tests pass alongside existing tests

**Checkpoint**: Cart items survive restart and refresh. No flash of empty cart. Core persistence complete.

---

## Phase 4: User Story 3 — Clear Cart & Checkout Clear Persisted Data (Priority: P1)

**Goal**: Clear-cart and successful checkout remove persisted data so cleared carts don't reappear on restart

**Independent Test**: Add items → clear cart → restart → verify empty. Add items → complete checkout → restart → verify empty.

### Tests for Clear Persistence (write FIRST — must FAIL)

- [ ] T031 [P] [US3] Write failing test: reset() clears persisted cart in AsyncStorage — client/src/features/cart/context/CartContext.test.tsx
- [ ] T032 [P] [US3] Write failing test: after reset + provider remount, quantities are empty — client/src/features/cart/context/CartContext.test.tsx

### Implementation for Clear Persistence

- [ ] T033 [US3] Verify reset() triggers persistence useEffect which writes empty cart to AsyncStorage (should work via existing T028 wiring) — client/src/features/cart/context/CartContext.tsx
- [ ] T034 [US3] Run CartContext tests — verify clear/checkout persistence tests pass

**Checkpoint**: Cart clear and checkout properly persist empty state.

---

## Phase 5: User Story 4 — Per-User Cart Isolation (Priority: P2)

**Goal**: Carts are namespaced per user so shared devices don't leak data between accounts

**Independent Test**: Sign in as User A, add items, sign out → sign in as User B → verify empty → add items → sign out → sign in as User A → verify original items

### Tests for Per-User Isolation (write FIRST — must FAIL)

- [ ] T035 [P] [US4] Write failing test: different userId values produce different storage keys — client/src/features/cart/services/cartStorage.test.ts
- [ ] T036 [P] [US4] Write failing test: null userId uses 'cart:guest' key — client/src/features/cart/services/cartStorage.test.ts
- [ ] T037 [P] [US4] Write failing test: CartProvider reads uid from session context for storage key — client/src/features/cart/context/CartContext.test.tsx

### Implementation for Per-User Isolation

- [ ] T038 [US4] Wire CartProvider to read user.uid from useSession() and pass to loadCartQuantities/saveCartQuantities — client/src/features/cart/context/CartContext.tsx
- [ ] T039 [US4] Run cartStorage + CartContext tests — verify per-user isolation tests pass

**Checkpoint**: Different users see different carts. Guest cart isolated from authenticated carts.

---

## Phase 6: User Story 5 — Malformed Stored Data Graceful Degradation (Priority: P2)

**Goal**: Corrupted, outdated, or invalid stored data results in empty cart with no crash

**Independent Test**: Write invalid JSON to cart storage key → restart → verify empty cart and app works normally

### Tests for Graceful Degradation (write FIRST — must FAIL)

- [ ] T040 [P] [US5] Write failing test: CartProvider handles AsyncStorage.getItem throwing an error — client/src/features/cart/context/CartContext.test.tsx
- [ ] T041 [P] [US5] Write failing test: CartProvider handles JSON.parse returning non-object (e.g., string, number, array) — client/src/features/cart/context/CartContext.test.tsx
- [ ] T042 [P] [US5] Write failing test: CartProvider handles object with negative quantity values — client/src/features/cart/context/CartContext.test.tsx
- [ ] T043 [P] [US5] Write failing test: CartProvider handles object with float quantity values — client/src/features/cart/context/CartContext.test.tsx

### Implementation for Graceful Degradation

- [ ] T044 [US5] Ensure loadCartQuantities catches all error paths (AsyncStorage failure, JSON parse failure, shape validation failure) — client/src/features/cart/services/cartStorage.ts
- [ ] T045 [US5] Run all tests — verify degradation tests pass alongside all previous tests

**Checkpoint**: All malformed data scenarios handled. No crashes. App degrades to empty cart.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Final validation, cleanup, and verification

- [ ] T046 Run full test suite: npm run test:client — verify zero regressions
- [ ] T047 Run typecheck: npm run typecheck — verify no type errors
- [ ] T048 Run lint: npm run lint:client — verify no lint errors
- [ ] T049 Manual validation: Run quickstart.md Scenario 1 (cart survives page refresh on web)
- [ ] T050 Manual validation: Run quickstart.md Scenario 3 (clear cart persists)
- [ ] T051 Manual validation: Run quickstart.md Scenario 5 (per-user isolation)
- [ ] T052 Manual validation: Run quickstart.md Scenario 6 (malformed storage data)
- [ ] T053 Verify CartValue interface is unchanged — no new properties or methods added
- [ ] T054 Verify existing CartContext.test.tsx tests still pass (no regressions)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — can start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 — BLOCKS all user stories
- **Phase 3 (US1+US2)**: Depends on Phase 2 — MVP
- **Phase 4 (US3)**: Depends on Phase 3 (uses same persistence wiring)
- **Phase 5 (US4)**: Depends on Phase 2 — can run in parallel with Phase 3/4 if staffed
- **Phase 6 (US5)**: Depends on Phase 2 — can run in parallel with Phase 3/4/5 if staffed
- **Phase 7 (Polish)**: Depends on all desired stories complete

### User Story Dependencies

- **US1 + US2 (P1)**: Cart survives restart/hot reload — depends on Phase 2 only
- **US3 (P1)**: Clear/checkout persists — depends on US1+US2 (same persistence wiring)
- **US4 (P2)**: Per-user isolation — depends on Phase 2 only, can parallelize with US1-US3
- **US5 (P2)**: Graceful degradation — depends on Phase 2 only, can parallelize with US1-US4

### Within Each Phase

- Tests MUST be written and FAIL before implementation (TDD RED → GREEN)
- All [P] tasks can run in parallel
- Implementation tasks run sequentially after their test dependencies

### Parallel Opportunities

- Phase 2: All 12 test tasks (T004-T015) can run in parallel
- Phase 3: All 6 test tasks (T021-T026) can run in parallel
- Phase 4: Both test tasks (T031-T032) can run in parallel
- Phase 5: All 3 test tasks (T035-T037) can run in parallel
- Phase 6: All 4 test tasks (T040-T043) can run in parallel
- Phases 3, 4, 5, 6 are independent of each other (only depend on Phase 2)

---

## Parallel Example: Phase 2 (Foundational)

```bash
# Launch all cartStorage test tasks together:
Task: "Write failing test: loadCartQuantities returns empty object when AsyncStorage is empty — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: loadCartQuantities returns valid quantities — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: loadCartQuantities returns empty object when malformed — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: loadCartQuantities returns empty object when wrong type — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: loadCartQuantities returns empty object when array — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: saveCartQuantities writes JSON — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: saveCartQuantities swallows errors — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: clearCartQuantities removes key — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: key namespaced by userId — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: isValidCartQuantities true for valid — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: isValidCartQuantities false for negative — client/src/features/cart/services/cartStorage.test.ts"
Task: "Write failing test: isValidCartQuantities false for Infinity/NaN — client/src/features/cart/services/cartStorage.test.ts"

# Then implement all cartStorage functions:
Task: "Create isValidCartQuantities type guard in client/src/features/cart/services/cartStorage.ts"
Task: "Implement loadCartQuantities in client/src/features/cart/services/cartStorage.ts"
Task: "Implement saveCartQuantities in client/src/features/cart/services/cartStorage.ts"
Task: "Implement clearCartQuantities in client/src/features/cart/services/cartStorage.ts"
```

---

## Implementation Strategy

### MVP First (User Stories 1 + 2 Only)

1. Complete Phase 1: Setup (verify infrastructure)
2. Complete Phase 2: Foundational — create and test cartStorage module
3. Complete Phase 3: Wire hydration + persistence into CartProvider
4. **STOP and VALIDATE**: Run all tests, verify cart survives restart
5. Deploy/demo if ready — core persistence is complete

### Incremental Delivery

1. Phase 1 + 2 → cartStorage module ready and tested
2. Phase 3 → Cart persists across restarts (MVP!)
3. Phase 4 → Clear/checkout properly clears persisted data
4. Phase 5 → Per-user isolation on shared devices
5. Phase 6 → Graceful handling of corrupted data
6. Phase 7 → Final validation and polish

### Recommended Sequence (Solo Developer)

Since this is a small feature (2 files changed), implement sequentially:
1. T001-T003 (Setup)
2. T004-T020 (cartStorage: tests → implementation)
3. T021-T030 (CartProvider hydration + persistence: tests → implementation)
4. T031-T034 (Clear persistence: tests → verify)
5. T035-T039 (Per-user isolation: tests → implementation)
6. T040-T045 (Graceful degradation: tests → verify)
7. T046-T054 (Polish and validation)

---

## Notes

- [P] tasks = different files or independent test cases, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable after Phase 2
- All test tasks assume Jest with `jest.mock()` for AsyncStorage (matching existing patterns)
- Commit after each phase completion
- Stop at any checkpoint to validate story independently
