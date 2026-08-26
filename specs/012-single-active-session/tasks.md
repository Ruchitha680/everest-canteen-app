# Tasks: Single Active Session

**Input**: Design documents from `/specs/012-single-active-session/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Tests are included as this project follows TDD per constitution (Principle X).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Client**: `client/src/features/auth/`
- **Server**: `server/src/`
- **Shared Types**: `server/src/types/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and shared types

- [ ] T001 Add session-related TypeScript types to `server/src/types/session.ts`
- [ ] T002 [P] Add session-related client types to `client/src/features/auth/types.ts`
- [ ] T003 [P] Add session-related strings to `client/src/constants/strings.json`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T004 Implement `sessionModel.ts` with Firestore operations (create, get, update, delete) in `server/src/models/sessionModel.ts`
- [ ] T005 [P] Write tests for `sessionModel` in `server/src/models/sessionModel.test.ts`
- [ ] T006 Implement `sessionService.ts` with business logic (checkConflict, invalidateSession, logoutSession, getStatus, heartbeat) in `server/src/services/sessionService.ts`
- [ ] T007 [P] Write tests for `sessionService` in `server/src/services/sessionService.test.ts`
- [ ] T008 Implement `sessionController.ts` with HTTP handlers in `server/src/controllers/sessionController.ts`
- [ ] T009 [P] Write tests for `sessionController` in `server/src/controllers/sessionController.test.ts`
- [ ] T010 Register session routes in `server/src/routes/index.ts`

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - New Login with Conflict Detection (Priority: P1) 🎯 MVP

**Goal**: Detect existing session during login and display conflict prompt with Continue Here / Go Back to Last Session options

**Independent Test**: Open two browser windows, log in on first, attempt to log in on second. Verify conflict prompt appears and both options work correctly.

### Implementation for User Story 1

- [ ] T011 [P] [US1] Implement `sessionService.ts` API client functions (checkSession, invalidateSession, logoutSession, getSessionStatus, sendHeartbeat) in `client/src/features/auth/services/sessionService.ts`
- [ ] T012 [P] [US1] Write tests for `sessionService` in `client/src/features/auth/services/sessionService.test.ts`
- [ ] T013 [P] [US1] Implement `SessionConflictPrompt.tsx` component in `client/src/features/auth/components/SessionConflictPrompt/SessionConflictPrompt.tsx`
- [ ] T014 [P] [US1] Implement `SessionConflictPrompt.styles.ts` in `client/src/features/auth/components/SessionConflictPrompt/SessionConflictPrompt.styles.ts`
- [ ] T015 [P] [US1] Write tests for `SessionConflictPrompt` in `client/src/features/auth/components/SessionConflictPrompt/SessionConflictPrompt.test.tsx`
- [ ] T016 [US1] Implement `useSessionConflict.ts` hook in `client/src/features/auth/hooks/useSessionConflict.ts`
- [ ] T017 [US1] Write tests for `useSessionConflict` hook in `client/src/features/auth/hooks/useSessionConflict.test.ts`
- [ ] T018 [US1] Integrate session conflict detection into `authService.ts` sign-in flow in `client/src/features/auth/services/authService.ts`

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - No Active Session on Login (Priority: P1)

**Goal**: Ensure normal login flow is unaffected when no session conflict exists

**Independent Test**: Log out completely, then log in fresh. Verify login completes without conflict prompt and new session is registered.

### Implementation for User Story 2

- [ ] T019 [P] [US2] Write integration test for no-conflict login flow in `client/src/features/auth/services/sessionService.test.ts`
- [ ] T020 [US2] Verify session registration occurs on successful login without conflict in `client/src/features/auth/services/authService.ts`

**Checkpoint**: User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 3 - Explicit Logout (Priority: P2)

**Goal**: Clear session on explicit logout and allow new login without conflict

**Independent Test**: Log in on one window, explicitly log out, then log in from another window. Verify logout clears session and new login succeeds.

### Implementation for User Story 3

- [ ] T021 [P] [US3] Add `POST /api/v1/sessions/logout` endpoint handler in `server/src/controllers/sessionController.ts`
- [ ] T022 [P] [US3] Add `logoutSession` method to `sessionService.ts` in `server/src/services/sessionService.ts`
- [ ] T023 [P] [US3] Write tests for logout endpoint in `server/src/controllers/sessionController.test.ts`
- [ ] T024 [US3] Integrate session logout into `useSignOut.ts` hook in `client/src/features/profile/hooks/useSignOut.ts`

**Checkpoint**: User Stories 1, 2, AND 3 should all work independently

---

## Phase 6: User Story 4 - Session Invalidation Failure Handling (Priority: P2)

**Goal**: Handle invalidation failures gracefully — do not create new session if invalidation fails

**Independent Test**: Simulate network failure during invalidation request. Verify new session is not established and error message is shown.

### Implementation for User Story 4

- [ ] T025 [P] [US4] Write tests for invalidation failure scenarios in `client/src/features/auth/hooks/useSessionConflict.test.ts`
- [ ] T026 [US4] Add error handling and retry logic to `useSessionConflict.ts` hook in `client/src/features/auth/hooks/useSessionConflict.ts`
- [ ] T027 [US4] Add error state display to `SessionConflictPrompt.tsx` in `client/src/features/auth/components/SessionConflictPrompt/SessionConflictPrompt.tsx`

**Checkpoint**: User Stories 1-4 should all work independently

---

## Phase 7: User Story 5 - Cross-Tab Session Synchronization (Priority: P2)

**Goal**: Detect session invalidation across all open browser windows/tabs without manual refresh

**Independent Test**: Open three browser windows, log in on Window A, load app on Window B, use Window C to invalidate session. Verify Window B detects invalidation.

### Implementation for User Story 5

- [ ] T028 [P] [US5] Implement `sessionTracker.ts` with BroadcastChannel + localStorage fallback in `client/src/features/auth/services/sessionTracker.ts`
- [ ] T029 [P] [US5] Write tests for `sessionTracker` in `client/src/features/auth/services/sessionTracker.test.ts`
- [ ] T030 [P] [US5] Implement `SessionInvalidatedNotice.tsx` component in `client/src/features/auth/components/SessionInvalidatedNotice/SessionInvalidatedNotice.tsx`
- [ ] T031 [P] [US5] Implement `SessionInvalidatedNotice.styles.ts` in `client/src/features/auth/components/SessionInvalidatedNotice/SessionInvalidatedNotice.styles.ts`
- [ ] T032 [P] [US5] Write tests for `SessionInvalidatedNotice` in `client/src/features/auth/components/SessionInvalidatedNotice/SessionInvalidatedNotice.test.tsx`
- [ ] T033 [US5] Integrate `sessionTracker` into `SessionContext.tsx` for cross-tab invalidation detection in `client/src/features/auth/context/SessionContext.tsx`
- [ ] T034 [US5] Add `GET /api/v1/sessions/status` polling fallback for browsers without BroadcastChannel in `client/src/features/auth/services/sessionService.ts`

**Checkpoint**: User Stories 1-5 should all work independently

---

## Phase 8: User Story 6 - Multiple Invalidated Sessions Cannot Persist (Priority: P3)

**Goal**: Ensure invalidated sessions cannot be restored by refreshing or making authenticated requests

**Independent Test**: Log in on Window A, use Window B to invalidate Window A's session, then refresh Window A. Verify Window A does not restore old session.

### Implementation for User Story 6

- [ ] T035 [P] [US6] Write tests for invalidated session persistence prevention in `client/src/features/auth/services/sessionTracker.test.ts`
- [ ] T036 [US6] Add session status check before authenticated requests in `client/src/services/api/apiClient.ts`
- [ ] T037 [US6] Ensure refreshed windows with invalidated sessions redirect to login in `client/src/features/auth/components/AuthGuard/AuthGuard.tsx`

**Checkpoint**: All user stories should now be independently functional

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] T038 [P] Add `POST /api/v1/sessions/heartbeat` endpoint for session liveness in `server/src/controllers/sessionController.ts`
- [ ] T039 [P] Write tests for heartbeat endpoint in `server/src/controllers/sessionController.test.ts`
- [ ] T040 Implement session timeout handling via Firestore TTL in `server/src/models/sessionModel.ts`
- [ ] T041 Run full test suite (`npm run test:client` and `npm run test:server`)
- [ ] T042 Run typecheck (`npm run typecheck` and `npm run typecheck:server`)
- [ ] T043 Run lint and format checks for both client and server

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3-8)**: All depend on Foundational phase completion
  - User Story 1 (P1) and User Story 2 (P1) can proceed in parallel
  - User Story 3 (P2), 4 (P2), 5 (P2) can proceed in parallel after US1/US2
  - User Story 6 (P3) can proceed after US5
- **Polish (Phase 9)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational (Phase 2) - Depends on US1 for session registration
- **User Story 3 (P2)**: Can start after Foundational (Phase 2) - Independent of US1/US2 for logout
- **User Story 4 (P2)**: Can start after US1 - Depends on session conflict prompt for error handling
- **User Story 5 (P2)**: Can start after Foundational (Phase 2) - Independent cross-tab sync
- **User Story 6 (P3)**: Can start after US5 - Depends on session tracker for invalidation detection

### Within Each User Story

- Tests written FIRST and FAIL before implementation (TDD)
- Models before services
- Services before endpoints
- Core implementation before integration
- Story complete before moving to next priority

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel
- All Foundational tasks marked [P] can run in parallel (within Phase 2)
- Once Foundational phase completes, US1 and US2 can start in parallel
- All tests for a user story marked [P] can run in parallel
- Models within a story marked [P] can run in parallel
- Different user stories can be worked on in parallel by different team members

---

## Parallel Example: User Story 1

```bash
# Launch all tests for User Story 1 together:
Task: "Write tests for sessionService in client/src/features/auth/services/sessionService.test.ts"
Task: "Write tests for SessionConflictPrompt in client/src/features/auth/components/SessionConflictPrompt/SessionConflictPrompt.test.tsx"
Task: "Write tests for useSessionConflict hook in client/src/features/auth/hooks/useSessionConflict.test.ts"

# Launch all implementation tasks for User Story 1 together (after tests fail):
Task: "Implement sessionService.ts in client/src/features/auth/services/sessionService.ts"
Task: "Implement SessionConflictPrompt.tsx in client/src/features/auth/components/SessionConflictPrompt/SessionConflictPrompt.tsx"
Task: "Implement SessionConflictPrompt.styles.ts in client/src/features/auth/components/SessionConflictPrompt/SessionConflictPrompt.styles.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Add User Story 4 → Test independently → Deploy/Demo
6. Add User Story 5 → Test independently → Deploy/Demo
7. Add User Story 6 → Test independently → Deploy/Demo
8. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1 + User Story 2 (P1)
   - Developer B: User Story 3 + User Story 4 (P2)
   - Developer C: User Story 5 + User Story 6 (P2/P3)
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing (TDD)
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
