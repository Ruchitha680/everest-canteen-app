# Tasks: Order Placed Notification

**Input**: Design documents from `/specs/010-order-placed-notification/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Tests are included for this feature to ensure reliability of notification delivery.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and notification infrastructure

- [X] T001 Add notification-related strings to client/src/constants/strings.json
- [X] T002 [P] Create client/src/features/notifications/types.ts with notification-related types
- [X] T003 [P] Create server/src/types/notification.ts with server notification types

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 Add fcmTokens field to server/src/types/user.ts UserDocument type
- [X] T005 [P] Create server/src/services/fcmTokenService.ts with registerToken, removeToken, getTokensByUid methods
- [X] T006 [P] Create server/src/controllers/fcmTokenController.ts with POST and DELETE handlers
- [X] T007 Update server/src/routes/index.ts to register FCM token endpoints

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - User Receives Order Confirmation (Priority: P1) 🎯 MVP

**Goal**: Customer receives FCM notification with order ID, items, quantities, and total after successful order placement

**Independent Test**: Place an order and verify the user receives a notification with order details

### Implementation for User Story 1

- [X] T008 [P] [US1] Create client/src/features/notifications/services/fcmTokenService.ts with registerToken API call
- [X] T009 [P] [US1] Create client/src/features/notifications/hooks/useFCMToken.ts hook
- [X] T010 [US1] Update client/src/app/_layout.tsx to integrate useFCMToken hook
- [X] T011 [US1] Create server/src/services/notificationService.ts with sendOrderPlacedNotification method
- [X] T012 [US1] Update server/src/services/orderService.ts to call notificationService after order creation

**Checkpoint**: User can place order and receive confirmation notification

---

## Phase 4: User Story 2 - Chef Receives Order Notification (Priority: P1)

**Goal**: Chef receives FCM notification with order ID, items, quantities, total, and customer username

**Independent Test**: Place an order and verify the chef receives a notification with order details and username

### Implementation for User Story 2

- [X] T013 [US2] Update server/src/services/notificationService.ts to send chef notification with username
- [X] T014 [US2] Add chef FCM token retrieval logic in server/src/services/notificationService.ts

**Checkpoint**: Chef receives notification with customer username when order is placed

---

## Phase 5: User Story 3 - No Notification on Order Failure (Priority: P2)

**Goal**: Ensure no notification is sent when order creation fails

**Independent Test**: Attempt to place an order that fails and verify no notification is sent

### Implementation for User Story 3

- [X] T015 [US3] Add conditional check in server/src/services/orderService.ts to only call notificationService on successful order creation

**Checkpoint**: Failed orders do not trigger notifications

---

## Phase 6: User Story 4 - Notification Failure Does Not Affect Order (Priority: P2)

**Goal**: Order creation succeeds even if notification system fails

**Independent Test**: Place an order when the notification system is unavailable and verify the order is still created

### Implementation for User Story 4

- [X] T016 [US4] Wrap notificationService.sendOrderPlacedNotification() call in try-catch in server/src/services/orderService.ts
- [X] T017 [US4] Add error logging for notification failures in server/src/services/notificationService.ts

**Checkpoint**: Order creation is not affected by notification failures

---

## Phase 7: User Story 5 - No Duplicate Notifications (Priority: P2)

**Goal**: Each recipient receives only one notification per order

**Independent Test**: Trigger the same order event multiple times and verify only one notification is received per recipient

### Implementation for User Story 5

- [X] T018 [US5] Add duplicate prevention logic in server/src/services/notificationService.ts using order ID tracking
- [X] T019 [US5] Implement retry with exponential backoff in server/src/services/notificationService.ts

**Checkpoint**: Duplicate notifications are prevented; retries work with backoff

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [X] T020 [P] Add notification token cleanup on invalid token error in server/src/services/notificationService.ts
- [X] T021 [P] Add client-side notification display handler in client/src/features/notifications/services/notificationHandler.ts
- [X] T022 Update client/src/app/_layout.tsx to register notification listeners
- [X] T023 Run quickstart.md validation and verify all success criteria

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3-7)**: All depend on Foundational phase completion
  - User Stories 1 & 2 (P1) can proceed in parallel after Foundational
  - User Stories 3, 4, 5 (P2) can proceed after US1 & US2 are complete
- **Polish (Phase 8)**: Depends on all user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational (Phase 2) - Extends US1 notification service
- **User Story 3 (P2)**: Depends on US1 (notification service must exist)
- **User Story 4 (P2)**: Depends on US1 (notification service must exist)
- **User Story 5 (P2)**: Depends on US1 (notification service must exist)

### Within Each User Story

- Core implementation before integration
- Service layer before controller/route updates
- Story complete before moving to next priority

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel
- T005 and T006 (server services) can run in parallel
- T008 and T009 (client services) can run in parallel
- US1 and US2 can be worked on in parallel after Foundational phase

---

## Parallel Example: User Story 1

```bash
# Launch client tasks together:
Task: "Create client/src/features/notifications/services/fcmTokenService.ts"
Task: "Create client/src/features/notifications/hooks/useFCMToken.ts"

# Then integrate:
Task: "Update client/src/app/_layout.tsx to integrate useFCMToken hook"

# Server tasks:
Task: "Create server/src/services/notificationService.ts"
Task: "Update server/src/services/orderService.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently - user receives notification
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo (Chef gets notified)
4. Add User Story 3 → Test independently → Deploy/Demo (No false notifications)
5. Add User Story 4 → Test independently → Deploy/Demo (Order reliability)
6. Add User Story 5 → Test independently → Deploy/Demo (No duplicates)
7. Polish phase → Final validation

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1 (user notification)
   - Developer B: User Story 2 (chef notification)
3. After US1 & US2:
   - Developer A: User Stories 3 & 4 (failure handling)
   - Developer B: User Story 5 (duplicate prevention)
4. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Notification failures must NEVER affect order creation (FR-008)
