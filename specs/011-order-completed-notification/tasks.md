# Tasks: Order Completed Notification

**Input**: Design documents from `/specs/011-order-completed-notification/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Tests are included for this feature to ensure notification delivery reliability and duplicate suppression.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: User Story 1 - User Receives Order Completed Notification (Priority: P1) 🎯 MVP

**Goal**: Owning user receives an FCM notification (with order ID, items, quantities, total, and a clear "completed" indication) after the chef marks the order done.

**Independent Test**: Chef marks an order as done and verify the owning user receives the completed notification.

### Implementation for User Story 1

- [ ] T001 [P] [US1] Add `buildOrderCompletedNotificationPayload(order)` to server/src/services/notificationService.ts (title "Order Ready", body "Your order #<id> is ready", data `{ orderId, items, total }`)
- [ ] T002 [P] [US1] Add `sendOrderCompletedNotification(order)` to server/src/services/notificationService.ts sending user-only tokens via `getTokensByUid(order.uid)` and `sendWithRetry`
- [ ] T003 [US1] Trigger `sendOrderCompletedNotification` in `markOrderDone` (server/src/services/orderService.ts) only on `'updated'`

**Checkpoint**: Owning user receives the completion notification when the chef marks the order done.

---

## Phase 2: User Story 2 - No Notification When Status Update Fails (Priority: P1)

**Goal**: Ensure no notification is sent when the order status update to `Done` fails, or the order is missing/already done.

**Independent Test**: Attempt to mark an order done and have the update fail; verify no notification is sent.

### Implementation for User Story 2

- [ ] T004 [US2] Gate `sendOrderCompletedNotification` to the `'updated'` outcome only (return before notify on `'missing'`/`'already-done'`) in server/src/services/orderService.ts

**Checkpoint**: Failed/missing/already-done completions do not trigger notifications.

---

## Phase 3: User Story 3 - Notification Failure Does Not Affect Order Status (Priority: P2)

**Goal**: Order status remains `Done` even if the notification system fails.

**Independent Test**: Mark an order done with the notification system unavailable and verify the order is still `Done`.

### Implementation for User Story 3

- [ ] T005 [US3] Wrap `sendOrderCompletedNotification` call in try-catch in server/src/services/orderService.ts so failures are logged and swallowed
- [ ] T006 [US3] Add error logging for completion notification failures in server/src/services/notificationService.ts and server/src/services/orderService.ts

**Checkpoint**: Order status is not affected by notification failures.

---

## Phase 4: User Story 4 - No Duplicate Notifications (Priority: P2)

**Goal**: Each user receives only one completion notification per order.

**Independent Test**: Trigger the completion event multiple times for the same order and verify only one notification is received.

### Implementation for User Story 4

- [ ] T007 [US4] Confirm duplicate suppression via the `'updated'`-only gate in server/src/services/orderService.ts (repeat attempts resolve to `'already-done'` and send nothing)
- [ ] T008 [US4] Add a regression test in server/src/services/orderService.test.ts covering repeated `markOrderDone` calls producing exactly one notification

**Checkpoint**: Duplicate completion notifications are prevented.

---

## Phase 5: Tests & Cross-Cutting Concerns

**Purpose**: Improve test coverage and validate the implementation.

- [ ] T009 [P] [All] Create server/src/services/notificationService.test.ts covering the completed payload and user-only delivery
- [ ] T010 [All] Extend server/src/services/orderService.test.ts `markOrderDone` suite: notify on `updated`, not on `missing`/`already-done`, swallow notification errors
- [ ] T011 [All] Run quickstart.md validation and verify all success criteria

---

## Dependencies & Execution Order

### Phase Dependencies

- **User Story 2, 3, 4**: Depend on User Story 1 (notification service + trigger must exist).
- **Tests (Phase 5)**: Depends on all user stories being complete.

### Within Each User Story

- Core implementation before integration.
- Service layer before integration into the order service.
- Story complete before moving to next priority.

### Parallel Opportunities

- T001 and T002 (notification service helpers) can run in parallel.
- T009 (new notification service test) can run in parallel with service integration.

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: User Story 1 (payload builder + sender + trigger).
2. **STOP and VALIDATE**: Test User Story 1 independently - owning user receives notification.
3. Deploy/demo if ready.

### Incremental Delivery

1. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
2. Add User Story 2 → Test independently → Deploy/Demo (No false notifications)
3. Add User Story 3 → Test independently → Deploy/Demo (Order status reliability)
4. Add User Story 4 → Test independently → Deploy/Demo (No duplicates)
5. Tests phase → Final validation

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Notification failures must NEVER affect the order status update (FR-007)
- Notifications are user-only; no chef notification for completion (FR-010)
