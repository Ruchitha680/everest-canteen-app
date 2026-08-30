---
description: "Task list for feature 006-email-link-auto-auth"
---

# Tasks: Email Link Auto-Authentication to Profile Completion

**Input**: Design documents from `/specs/006-email-link-auto-auth/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/http-api.md, quickstart.md

**Tests**: INCLUDED — Constitution Principle X mandates TDD (RED → GREEN → REFACTOR); every behavior task below pairs a RED test task with its minimal GREEN implementation.

**Organization**: Grouped by user story from spec.md — US1 one-tap continuation (P1), US2 completing the account from the profile form (P2), US3 graceful recovery when continuation cannot complete (P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

Two-app repository per plan.md: client code under `client/src/`, server code under `server/src/`, routing-only route files under `client/app/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm a green baseline before any feature work begins.

- [x] T001 Run baseline quality gates from repo root (`npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`) and record results; all must pass before T002

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared plumbing every user story depends on — the link must land in-app carrying `mode`/`oobCode` (no hosted Continue page), and both outcome-typed API wrappers must exist.

**CRITICAL**: No user story work can begin until this phase is complete

- [x] T002 [P] RED: update expectations in `client/src/services/authService.test.tsx` so both send paths assert ActionCodeSettings `{ url: EXPO_PUBLIC_VERIFICATION_CONTINUE_URL, handleCodeInApp: true }`; confirm they fail against current `handleCodeInApp: false`
- [x] T003 Flip `handleCodeInApp` to `true` in `client/src/services/authService.ts` (single-line change; makes T002 pass — this removes the hosted Continue page per research D1)
- [x] T004 [P] Extend `client/src/services/serviceResults.ts` with unions `RegistrationSessionApiResult = { ok: true; token: string } | { ok: false; kind: 'transient' | 'unrecoverable' }` and `RegistrationStatusCheck = 'unverified' | 'verified' | 'error'`
- [x] T005 [P] Extend `client/src/features/auth/types.ts` with `DetectionState`, `RegistrationSessionResult`, and interface `VerificationLandingParameters { mode?: string; oobCode?: string }`
- [x] T006 [P] Add three keys under `auth.registration` in `client/src/constants/strings.json`: `verificationCheckFailed`, `verifiedEmailUnavailable`, `recheckStatus`
- [x] T007 [P] RED: add failing `requestRegistrationSession` block in `client/src/services/registrationApi.test.ts`: exact POST url/headers/body; 200 `{ token }` success; 404 & 409 map to `{ ok: false, kind: 'unrecoverable' }`; 400 & 500 to transient; malformed 200 body to transient; network throw to transient (contracts/http-api.md mapping table)
- [x] T008 Implement `requestRegistrationSession(email)` in `client/src/services/registrationApi.ts`, following the existing `requestResendVerification` fetch pattern (makes T007 pass)
- [x] T009 [P] RED: add failing `checkRegistrationStatus` block in `client/src/services/registrationApi.test.ts`: GET `/api/v1/auth/registration-status?email=<url-encoded>`; server statuses `unknown`/`pending` resolve `'unverified'`, `registered` resolves `'verified'`; non-2xx or unreadable body resolves `'error'`; network throw resolves `'error'`
- [x] T010 Implement `checkRegistrationStatus(email)` in `client/src/services/registrationApi.ts` (makes T009 pass; consumes the existing 003 endpoint)

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 — One-Tap Continuation from the Verification Link (Priority: P1) MVP

**Goal**: Clicking the email link authenticates silently (no Continue button anywhere) and lands directly on Complete Profile with the verified email read-only.

**Independent Test**: Send a link from the Verify screen, click it in the same browser → the app returns straight to itself, applies the action code, silently signs in through the new endpoint, and replaces onto `/(auth)/complete-profile` exactly once.

### Tests for User Story 1 (write FIRST, confirm FAIL for the expected reason)

- [x] T011 [P] [US1] RED: create failing contract tests in `server/src/registrationSession.contract.test.ts` mocking `./services/registrationSessionService`: 200 body exactly `{ token }`; 400 `INVALID_EMAIL` for malformed email; 400 `INVALID_DOMAIN` for foreign domain; mocked kinds map to 404 `USER_NOT_FOUND`, 409 `EMAIL_NOT_VERIFIED`, 409 `ALREADY_COMPLETED`; rejected promise maps to 500 `INTERNAL` (supertest against `createApp()`, mirroring `registrationStatus.contract.test.ts` conventions)
- [x] T015 [P] [US1] RED: create failing tests in `client/src/features/auth/services/verificationSession.test.ts` (mock `firebase/auth`, `../../../services/registrationApi`, `../../../services/firebase/firebase`): `confirmVerificationCode` recovers the email via `checkActionCode` then applies via `applyActionCode(authInstance, code)` and resolves it; resolves null when data carries no email; propagates errors without applying; `establishRegistrationSession` calls `signInWithCustomToken(getFirebaseAuth(), token)` resolving `{ ok: true }`, forwards `{ ok: false, kind: 'unrecoverable' }` without signing in, and maps sign-in rejection to `{ ok: false, kind: 'transient' }`
- [x] T017 [P] [US1] RED: create failing tests in `client/src/features/auth/services/verifiedEmailSource.test.ts`: static source returns its default verified email; session-backed source returns stored value and null after `clearVerifiedEmail()`; `setVerifiedEmail` trims input; `rememberPendingRegistrationEmail` trims and `consumePendingRegistrationEmail` returns the value exactly once (consume-once semantics)
- [x] T019 [P] [US1] RED: create failing landing-path tests in `client/src/features/auth/hooks/useVerificationDetection.test.tsx` (probe-render pattern; mock `checkRegistrationStatus`, `verificationSession`, `verifiedEmailSource`): landing `{ mode: 'verifyEmail', oobCode }` confirms → establishes → stores handoff → calls `onVerified` exactly once → state `'verified'`; error message containing `auth/invalid-action-code` → state `'unrecoverable'` + `onUnrecoverable` once + no establish; other confirmation failure → `'transientError'`; no recoverable identity → `'unrecoverable'` + `clearVerifiedEmail()` called once + no establish; recovered identity preferred over remembered pending email
- [x] T021 [P] [US1] RED: add failing tests to `client/src/screen/VerifyScreen.test.tsx` (mock `useVerificationDetection`, `useRegistration`, `expo-router`, `rememberPendingRegistrationEmail`): pending registration email remembered once submitState is `'sent'`; detection receives `pendingEmail`/`active` true while sent and null/false while idle; landing params from `useLocalSearchParams` forwarded to `handleLandingParameters` once; hook's `onVerified` triggers `router.replace('/(auth)/complete-profile')` exactly once

### Implementation for User Story 1

- [x] T012 [US1] Extend `ApiErrorCode` union in `server/src/types/http.ts` with `'USER_NOT_FOUND' | 'EMAIL_NOT_VERIFIED' | 'ALREADY_COMPLETED'`
- [x] T013 [US1] Implement `requestRegistrationSessionToken(email)` in `server/src/services/registrationSessionService.ts`: `ensureFirebaseAdminApp()`, `auth().getUserByEmail(email)` mapping `auth/user-not-found` to kind `userNotFound`, `emailVerified === false` to kind `emailNotVerified`, Firestore read of `users/{uid}` mapping `profileComplete === true` to kind `alreadyCompleted`, otherwise return kind `created` with token from `auth().createCustomToken(uid)` (research D2; follows `registrationService.ts` patterns)
- [x] T014 [US1] Implement `registrationSessionHandler` in `server/src/controllers/registrationSessionController.ts` (email trim/format/domain gates mirroring `registrationStatusController.ts`; kind→status mapping using existing `ok`/`failure` helpers; `next(error)` on throw) and register `router.post('/api/v1/auth/registration-session', ...)` in `server/src/routes/index.ts` (makes T011 pass)
- [x] T016 [US1] Implement `client/src/features/auth/services/verificationSession.ts` exporting `confirmVerificationCode(oobCode)` and `establishRegistrationSession(email)` per the contracts/http-api.md SDK surface (makes T015 pass)
- [x] T018 [US1] Implement `client/src/features/auth/services/verifiedEmailSource.ts` exporting static and session-backed `VerifiedEmailSource`s plus `setVerifiedEmail`/`clearVerifiedEmail` and consume-once pending-email memory (makes T017 pass; research D4)
- [x] T020 [US1] Implement `client/src/features/auth/hooks/useVerificationDetection.ts` landing path: params kept fresh through a render-time ref, single-shot terminal outcomes via a navigated ref, classification per the data-model state machine; expose `{ state, handleLandingParameters, reCheck }` (makes T019 pass; `reCheck` may be completed in Phase 5)
- [x] T022 [US1] Wire `client/src/screen/VerifyScreen.tsx`: remember pending email when sent, derive detection `pendingEmail`/`active` from submitState, forward landing parameters once on mount, pass `onVerified` navigating to `/(auth)/complete-profile`; leave existing form rendering untouched (makes T021 pass)

**Checkpoint**: User Story 1 fully functional independently — clicking the link goes straight to Complete Profile with zero intermediate buttons.

---

## Phase 4: User Story 2 — Completing the Account from the Profile Form (Priority: P2)

**Goal**: With the session established by US1, submitting valid details links the chosen password as the permanent credential and stores profile details in Firebase; missing-handoff entries are blocked gracefully.

**Independent Test**: From an authenticated verified-but-incomplete session → fill form → Create Account → exactly one completion request, handoff cleared, navigate to `/(auth)/sign-in`; with empty handoff → banner shown, nothing stored, returned to `/screen/verify`.

### Tests for User Story 2 (write FIRST, confirm FAIL)

- [x] T023 [P] [US2] RED: add a `verified-email session flow` describe in `client/src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen.test.tsx`: screen defaults to the session-backed source when no prop is passed (pre-filled email appears); session handoff cleared after successful completion (`getVerifiedEmail()` resolves null afterwards); missing handoff blocks completion (`verifiedEmailUnavailable` banner text rendered, `complete` not called, `router.replace('/screen/verify')`); completion fires exactly once despite rapid double-taps; also flip the existing success expectation from `'/'` to `'/(auth)/sign-in'` and rename that test title to reference Sign In

### Implementation for User Story 2

- [x] T024 [US2] Update `client/src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen.tsx`: default `verifiedEmailSource` becomes the session-backed source; success path clears the handoff before replacing onto `'(auth)/sign-in'`; submit with a missing handoff renders the centralized unavailable message and returns to `'/screen/verify'` without calling `complete` (existing `useRegistrationForm` verified-email guard already prevents the request — reuse it, do not add new validation) (makes T023 pass)

**Checkpoint**: Stories 1 AND 2 both work independently — registration completes end-to-end and details persist.

---

## Phase 5: User Story 3 — Graceful Recovery When Continuation Cannot Complete (Priority: P3)

**Goal**: Expired/reused links, unidentifiable landings, and transient failures always produce plain-language guidance and a way forward — never a dead end.

**Independent Test**: Replay a consumed link → unavailable message + routed back to verify; simulate a confirmation/session failure → retryable message with a working Recheck affordance; recovery completes without reload.

### Tests for User Story 3 (write FIRST, confirm FAIL)

- [x] T025 [P] [US3] RED: add recovery-path tests to `client/src/features/auth/hooks/useVerificationDetection.test.tsx`: establish returning transient kind → state `'transientError'` without storing handoff; establish returning unrecoverable kind → `onUnrecoverable` called exactly once without storing handoff; `reCheck()` runs the status-check flow using the pending email (status `unverified` keeps state `'idle'`; status `error` sets `'transientError'`; status `verified` + established session stores handoff and calls `onVerified` once); repeated reChecks and landings never navigate twice
- [x] T027 [P] [US3] RED: add recovery-UI tests to `client/src/screen/VerifyScreen.test.tsx`: state `'transientError'` renders `strings.auth.registration.verificationCheckFailed` plus affordance `testID: 'verify-recheck'` wired to `reCheck()`; affordance hidden otherwise; one automatic `reCheck()` on mount when no landing params exist and a link was sent this session; no auto-check when landing params are present or no link was sent; state `'unrecoverable'` renders `strings.auth.registration.verifiedEmailUnavailable` and hook's `onUnrecoverable` routes `'/screen/verify'` once

### Implementation for User Story 3

- [x] T026 [US3] Complete `reCheck()` and status-flow handling in `client/src/features/auth/hooks/useVerificationDetection.ts` using `checkRegistrationStatus(pendingEmail)` + `establishRegistrationSession`, honoring the single-shot navigation guard and skipping runs while inactive or already terminal (makes T025 pass)
- [x] T028 [US3] Add recovery UI to `client/src/screen/VerifyScreen.tsx` (+ recheck-affordance style in `client/src/screen/VerifyScreen.styles.ts` using theme tokens): conditional banner + pressable per detection state, once-only auto-recheck effect gated on absence of landing params (makes T027 pass)

**Checkpoint**: All three stories independently functional — no dead ends anywhere in the journey.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T029 Run all quality gates from repo root: `npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`, plus lint/format checks for client and server; fix any fallout
- [ ] T030 Execute the manual walkthrough in `specs/006-email-link-auto-auth/quickstart.md` (happy path SC-001–SC-004 and every failure-path check) against locally running server + web client, verifying Android/Web parity of the deep-link behavior

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none — start immediately
- **Foundational (Phase 2)**: depends on T001 — BLOCKS all user stories (the flag flip T002/T003 changes what every landing sees)
- **US1 (Phase 3)**: depends on Phase 2 — delivers the MVP journey
- **US2 (Phase 4)**: depends on US1 (consumes the session handoff store and silent sign-in)
- **US3 (Phase 5)**: depends on US1 (extends the detection hook and Verify screen introduced there)
- **Polish (Phase 6)**: depends on all stories completing

### User Story Dependencies

- **US1**: can start right after Foundational; no dependency on other stories
- **US2**: needs US1's `verifiedEmailSource` (T018) and session establishment (T016); independently testable once those exist
- **US3**: needs US1's hook skeleton (T020) and screen wiring (T022); independently testable once those exist

### Within Each User Story

- RED tests before implementation; confirm each fails for the expected reason
- Server: types → service → controller/route; client: services → hook → screen
- Story checkpoint before moving to the next priority

### Parallel Opportunities

- Phase 2: T002, T004, T005, T006, T007, T009 all touch different files
- US1: T011/T015/T017/T019/T021 are five independent RED suites runnable together; server tasks (T012→T013→T014) proceed alongside client tasks (T016→T018→T020→T022)
- US2 and US3 phases can run in parallel with each other after US1 (disjoint files except VerifyScreen, which only US3 touches)

---

## Parallel Example: User Story 1

```bash
# Launch all independent RED suites together:
Task: "Contract tests in server/src/registrationSession.contract.test.ts"      # T011
Task: "verificationSession tests in client/.../services/verificationSession.test.ts"   # T015
Task: "verifiedEmailSource tests in client/.../services/verifiedEmailSource.test.ts"   # T017
Task: "detection hook tests in client/.../hooks/useVerificationDetection.test.tsx"     # T019
Task: "VerifyScreen tests in client/src/screen/VerifyScreen.test.tsx"          # T021

# Then implement in dependency order:
T012 -> T013 -> T014   (server chain)
T016 -> T018 -> T020 -> T022   (client chain)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Finish Phase 1 + Phase 2 (foundation: flag flip, wrappers, types, strings)
2. Deliver Phase 3 (US1): link click authenticates silently and reaches Complete Profile
3. STOP and validate manually (link → form visible, no Continue button anywhere)
4. This alone removes the complained-about friction

### Incremental Delivery

1. Foundation ready → US1 (MVP journey) → validate
2. Add US2 → registration now truly completes; details persist in Firebase → validate end-to-end sign-in
3. Add US3 → every failure path has guidance; no dead ends → validate replayed/interrupted links
4. Polish: full gates + quickstart walkthrough

### Notes

- Commit after each logical group with conventional messages (Constitution: `Implemented <feature>`)
- Never implement ahead of a failing test (Constitution X)
- Stop at any story checkpoint to demo independently
