# Tasks: Ticket Resolved Notification

**Input**: Design documents from `/specs/012-ticket-resolved-notification/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/, quickstart.md

**Tests**: TDD is mandatory per the project constitution (Principle X). Test tasks are therefore INCLUDED and MUST be written first (RED), then minimal implementation (GREEN).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2)
- Include exact file paths in descriptions

## Repository structure reference

This is a server-only change. All paths are under `server/`.
- `server/src/types/notification.ts` — notification payload types
- `server/src/services/notificationService.ts` — FCM send logic (reuse `sendWithRetry`, `getTokensByUid`)
- `server/src/services/notificationService.test.ts` — notification service tests
- `server/src/services/ticketService.ts` — `resolveTicketAsChef` (line ~243)
- `server/src/services/ticketService.test.ts` — ticket service tests

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm working context before implementation. No new project scaffolding is required — the server project already exists and the FCM infrastructure is already present (spec 010/011).

- [X] T001 Verify current branch is `012-ticket-resolved-notification` and the server typecheck/tests pass at baseline (`npm run typecheck:server` and `npm run test:server`)
- [X] T002 [P] Re-read `server/src/services/notificationService.ts` (confirm `sendWithRetry`, `getTokensByUid`, `sendOrderCompletedNotification`) and `server/src/services/ticketService.ts` `resolveTicketAsChef` to confirm the integration points before editing

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared type required by US1's notification service. Blocks US1.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T003 Add `TicketResolvedNotificationData` type (`{ type: "ticket-resolved"; ticketId: string; title: string; location: string; category: string }`) to `server/src/types/notification.ts`, following the existing `OrderPlacedNotificationData` / `OrderCompletedNotificationData` pattern

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Notify the Ticket Reporter When a Chef Resolves Their Ticket (Priority: P1) 🎯 MVP

**Goal**: Send an FCM push to exactly the reporter (`ticket.uid`) when their ticket is successfully resolved, carrying relevant ticket information (title/location/category). This story delivers the notification-building and sending capability.

**Independent Test**: Call the new `sendTicketResolvedNotification(ticket)` for a ticket with a reporter who has tokens and assert an FCM message with the ticket-resolved payload is sent to exactly that reporter's tokens — and that a reporter with no tokens produces a no-op.

### Tests for User Story 1 (write FIRST, confirm they FAIL) ⚠️

- [X] T004 [P] [US1] Add tests to `server/src/services/notificationService.test.ts` asserting `sendTicketResolvedNotification(ticket)` builds the ticket-resolved payload and sends via `sendWithRetry` to exactly `getTokensByUid(ticket.uid)` tokens (reporter only, no chef branch); no-op when no tokens (mock `getMessaging().sendEach` and `getTokensByUid`)

### Implementation for User Story 1

- [X] T005 [P] [US1] Add `buildTicketResolvedNotificationPayload(ticket)` in `server/src/services/notificationService.ts` returning `{ title: "Ticket Resolved", body, data: TicketResolvedNotificationData }`, following the existing payload-builder pattern
- [X] T006 [US1] Add `sendTicketResolvedNotification(ticket)` in `server/src/services/notificationService.ts` that calls `getTokensByUid(ticket.uid)`, builds per-token messages via `buildTicketResolvedNotificationPayload`, sends via existing `sendWithRetry`, and never throws (depends on T003, T004, T005)

**Checkpoint**: At this point, the notification capability exists and is testable in isolation.

---

## Phase 4: User Story 2 - Ticket Status Remains Resolved Even if Notification Fails (Priority: P2)

**Goal**: Trigger the ticket-resolved notification from the existing resolve flow only on the first successful `Open → Resolved` transition, and guarantee that a notification failure never rolls back the resolution. This story wires the notification from US1 into `resolveTicketAsChef`.

**Independent Test**: Resolve a ticket via `resolveTicketAsChef`; assert the notification is sent once on first `'applied'`, NOT on `'missing'` (404) or `'wrong-status'`/already-resolved (409), and that a throwing notification service still leaves the ticket `Resolved` and the call resolves without error.

### Tests for User Story 2 (write FIRST, confirm they FAIL) ⚠️

- [X] T007 [P] [US2] Add/extend tests in `server/src/services/ticketService.test.ts` for `resolveTicketAsChef`: (a) notifies exactly once when outcome is `'applied'`, (b) does NOT notify on `'missing'` and `'wrong-status'`, (c) swallows a notification error while still resolving successfully (mock `sendTicketResolvedNotification` and `resolveOpenTicketAtomically`)

### Implementation for User Story 2

- [X] T008 [US2] Modify `resolveTicketAsChef` in `server/src/services/ticketService.ts`: when `resolveOpenTicketAtomically` returns `'applied'`, call `sendTicketResolvedNotification(ticketDocument)` (using the resolved document that has `uid`), awaited and wrapped in try/catch so failures are logged and never thrown; do NOT call it on `'missing'` or `'wrong-status'` (depends on T003, T006, T007)

**Checkpoint**: At this point, User Stories 1 AND 2 are both fully functional and testable together — resolving a ticket sends exactly one notification to the reporter, and notification failure leaves the ticket resolved.

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Verification and quality gates before the feature is done.

- [X] T009 [P] Run `npm run typecheck:server` and fix any type errors introduced
- [X] T010 [P] Run `npm run test:server` and confirm the full server test suite passes (including new US1/US2 tests)
- [X] T011 Run lint + format checks for the server side and fix any issues
- [X] T012 Run the server-only validation steps from `specs/012-ticket-resolved-notification/quickstart.md` (Success Criteria Verification) and confirm all boxes pass

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup; BLOCKS all user stories (T003 is the shared type)
- **User Stories (Phase 3+)**:
  - US1 (Phase 3): Depends on Foundational (T003)
  - US2 (Phase 4): Depends on Foundational (T003) and US1 (T006) — US2 integrates the US1 service into the resolve flow
- **Polish (Final Phase)**: Depends on all user stories complete

### User Story Dependencies

- **User Story 1 (P1)**: Starts after Foundational (T003). No dependency on US2.
- **User Story 2 (P2)**: Starts after Foundational AND after US1's `sendTicketResolvedNotification` (T006). It wires US1 into the resolve flow.

### Within Each User Story

- Tests MUST be written and FAIL before implementation (TDD: RED → GREEN)
- Test tasks T004 and T007 are marked [P] (separate files) and can run at the same time
- Implement the notification capability (US1) before wiring it into the resolve flow (US2)

### Parallel Opportunities

- T002 [P] and T001 can run independently in Setup
- T004 [P] (US1 test) and T007 [P] (US2 test) can run in parallel (different files)
- T005 [P] (payload builder) can be written in parallel with T004
- T009 and T010 (typecheck/test) can run in parallel in Polish

---

## Parallel Example: Notifications

```bash
# Launch both test files together (different files):
Task: "Add sendTicketResolvedNotification tests in server/src/services/notificationService.test.ts"
Task: "Add resolveTicketAsChef notification tests in server/src/services/ticketService.test.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Complete Phase 1: Setup (T001, T002)
2. Complete Phase 2: Foundational (T003)
3. Write US1 test (T004) FAIL, then implement (T005, T006)
4. **STOP and VALIDATE**: Run notification service tests independently

### Then User Story 2

1. Write US2 test (T007) FAIL, then implement (T008)
2. **STOP and VALIDATE**: Run ticket service tests — resolution triggers one notification, failed notifications leave the ticket resolved

### Final

1. Run Polish (T009–T012) — full server typecheck, tests, lint
2. This completes FR-001 → FR-008 and SC-001 → SC-005

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable
- Verify tests fail before implementing (TDD)
- Commit after each logical group
- Stop at any checkpoint to validate the story independently
- Avoid: vague tasks, same-file conflicts, cross-story dependencies that break independence
