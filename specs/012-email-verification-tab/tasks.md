# Tasks: Email Verification via Separate Tab with Return-to-Registration

**Input**: Design documents from `/specs/012-email-verification-tab/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/cross-tab-flow.md

**Tests**: The feature follows the constitution's mandatory TDD (Principle X): tests are written first for new behavior. Test tasks are therefore included for the NEW behavior (TAB 2 confirmation screen, auto-detect wiring, navigation change). Existing behavior (US1 send flow, US4 persistence) is largely delivered by prior slices and needs only verification, not new tests.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Client**: `client/app/...` (routing-only), `client/src/features/auth/...` (feature logic), `client/src/constants/strings.json`
- **Server**: `server/` — NO server changes (backend in scope is `client/src/services/registrationApi.ts` reuse)
- Adjust based on plan.md structure.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

> This feature introduces **no new project/files scaffolding** beyond what Specification/Planning already generated. The client codebase and all build/test tooling already exist. No setup-phase tasks are required.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

The existing email‑link registration flow (003/005/006) is the foundation this feature extends. The following foundational tasks confirm and stabilize the cross‑tab primitives that all stories depend on.

- [X] T001 Add TAB 2 / verified-status user-facing strings to `client/src/constants/strings.json` (e.g., `auth.emailVerified.title`, `auth.emailVerified.returnToPreviousTab`, and any "verification auto-detected / continue to registration" copy) consolidating all user-facing copy

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - Start Verification in TAB 1 (Priority: P1) 🎯 MVP

**Goal**: TAB 1 (Verify Your Email screen) already lets the user enter a valid Everest email, send the verification email, and shows a confirmation with no resend. This story confirms that existing behavior meets SPEC FR-001/FR-002/FR-003 and requires no functional change.

**Independent Test**: Enter a valid `@everest.engineering` email in TAB 1, press **Send Link**, and confirm (a) the confirmation message appears and the Verify control stays disabled (no resend) and (b) the verification email is delivered.

### Implementation for User Story 1

- [X] T002 [US1] Verify existing send flow in `client/src/screen/VerifyScreen.tsx` + `client/src/hooks/useRegistration.ts` satisfies FR-001/FR-002/FR-003 (Everest-domain validation, single send, disabled Verify after send, confirmation hint); fix any gap found and confirm its existing tests pass

**Checkpoint**: TAB 1 can reliably initiate verification. Verified in `client/src/screen/VerifyScreen.test.tsx`.

---

## Phase 4: User Story 2 - Verify Email in TAB 2 (Priority: P1)

**Goal**: When the emailed link opens in a separate TAB 2, the email is verified and TAB 2 shows the success message *"Your email has been successfully verified. Please return to the previous tab to continue registration."* TAB 2 never proceeds to Registration Details.

**Independent Test**: Open the verification link in a fresh TAB 2 and confirm the message above appears and the Registration Details form is NOT shown; the email becomes verified.

### Tests for User Story 2 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T003 [P] [US2] Test `EmailVerifiedScreen` renders the return-to-previous-tab message from `strings.auth.emailVerified.*` and no registration form, in `client/src/features/auth/screens/EmailVerifiedScreen/EmailVerifiedScreen.test.tsx`
- [X] T004 [P] [US2] Test that a successful `useDeepLinkVerification` landing triggers `notifyOriginalTab(oobCode)` (spy on `emailLinkHandoff`), in `client/src/features/auth/hooks/useDeepLinkVerification.test.ts`

### Implementation for User Story 2

- [X] T005 [P] [US2] Create `EmailVerifiedScreen` component in `client/src/features/auth/screens/EmailVerifiedScreen/EmailVerifiedScreen.tsx` (reuse `PrimaryButton`/`useTheme`; displays the verified + return-to-previous-tab message; no form)
- [X] T006 [P] [US2] Create `EmailVerifiedScreen.styles.ts` beside it in `client/src/features/auth/screens/EmailVerifiedScreen/` reusing theme tokens (no new branding)
- [X] T007 [US2] Wire TAB 2 landing to the confirmation screen: in `useDeepLinkVerification` (or a small navigation helper in `client/src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen.tsx` and the three deep-link routes `client/app/(auth)/complete-profile.tsx`, `client/app/(auth)/auth-action-redirect.tsx`, `client/app/__/auth/action.tsx`), after a successful link validation navigate to `EmailVerifiedScreen` and call `notifyOriginalTab(oobCode)` so TAB 2 does not render the Registration Details form
- [X] T008 [US2] Route the deep-link landing (mode/oobCode) to `EmailVerifiedScreen` instead of rendering `CompleteProfileScreen` form on successful verification (update the three route files)

**Checkpoint**: TAB 2 verifies the email, broadcasts the handoff, and shows only the success message without completing registration.

---

## Phase 5: User Story 3 - Continue Registration in TAB 1 after Verification (Priority: P1)

**Goal**: TAB 1 auto-detects the verified status on return (BroadcastChannel handoff and/or focus recheck) without a manual refresh, navigates to Registration Details, completes the profile, and lands on the Menu Screen.

**Independent Test**: Verify in TAB 2, return to TAB 1, and confirm it immediately navigates to Complete Profile without refresh; complete the profile and confirm redirect to `/menu`.

### Tests for User Story 3 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T009 [P] [US3] Test that `subscribeToVerifyReturn` triggers `reCheck`/navigation (auto-detect on `verify-return` message), in `client/src/features/auth/hooks/useVerificationDetection.test.ts`
- [X] T010 [P] [US3] Test that a focus/`visibilitychange` event on TAB 1 triggers an immediate `reCheck`, in `client/src/features/auth/hooks/useVerificationDetection.test.ts` or `client/src/screen/VerifyScreen.test.tsx`
- [X] T011 [P] [US3] Test that successful completion navigates to `/menu` and does not sign out (session retained), in `client/src/features/auth/services/profileCompletion.test.ts` and `client/src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen.test.tsx`

### Implementation for User Story 3

- [X] T012 [P] [US3] Wire the BroadcastChannel auto-detect: subscribe to `subscribeToVerifyReturn` from `client/src/features/auth/services/emailLinkHandoff.ts` in `VerifyScreen`/detection and call `detection.reCheck()` on `verify-return`
- [X] T013 [P] [US3] Add a focus/`visibilitychange` listener (web) that calls `detection.reCheck()` when TAB 1 regains focus, in `client/src/screen/VerifyScreen.tsx` (fire only while a link is sent/active)
- [X] T014 [US3] Keep the verified identity resolvable on the complete-profile screen across the handoff/navigation so Registration Details renders with the pre-filled email (verify `deferredVerifiedEmailSource` behavior; fix gaps in `client/src/features/auth/services/verifiedEmailSource.ts` if refresh path regresses)
- [X] T015 [US3] Change post-registration navigation to Menu: remove the terminal `signOut` on success in `client/src/features/auth/services/profileCompletion.ts` so the session is retained
- [X] T016 [US3] Update `CompleteProfileScreen.onComplete` (`client/src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen.tsx`) to `router.replace('/menu')` instead of `/sign-in`

**Checkpoint**: TAB 1 auto-detects verification on return, Registration Details completes, and the user lands on the Menu Screen with the session retained.

---

## Phase 6: User Story 4 - Persist Verified Status across Tab Refresh (Priority: P2)

**Goal**: Refreshing or reopening TAB 1 after verification retains the verified status and allows continuation without re-verification; an already-verified email is never re-verified.

**Independent Test**: Verify in TAB 2, refresh TAB 1 (and reopen a fresh session), and confirm the verified email is recognized and continuation is allowed without re-verifying.

### Implementation for User Story 4

- [X] T017 [US4] Verify that an already-successfully-verified email is never re-verified and that verified status + pending email survive a TAB 1 refresh/return (rely on `everest.pendingRegistrationEmail` + server-derived `emailVerified`); add/adjust handling in `client/src/features/auth/services/verifiedEmailSource.ts` if a fresh-session continuation path regresses after the US3 navigation changes
- [X] T018 [US4] Confirm `useVerificationDetection` in `client/src/features/auth/hooks/useVerificationDetection.ts` does not re-send a link or re-verify for an already-verified email on refresh (no duplicate account)

**Checkpoint**: Verified status persists across refresh; no re-verification of an already-verified email.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Consistency, quality gates, and final validation.

- [X] T019 Run client tests: `npm run test:client`
- [X] T020 Run server tests (should remain green — no server change): `npm run test:server`
- [X] T021 Run type checks: `npm run typecheck` and `npm run typecheck:server`
- [X] T022 Run lint + format checks for client and server per package configs; fix any violations
- [ ] T023 Manual two-tab happy-path validation per `quickstart.md` (TAB 1 → TAB 2 → TAB 1 → Menu) and failure-path checks on Web

---

## Dependencies (Story Completion Order)

```text
US1 (start verify) ──► US2 (TAB 2 verify) ──► US3 (TAB 1 continue) ──► US4 (persist)
   T002                    T003-T008               T009-T016                T017-T018
```

- US1 must complete before US2 (US2 verifies what US1 dispatched).
- US2 (TAB 2 confirmation + handoff broadcast) logically precedes US3 (TAB 1 consumes the handoff), though the auto-detect consumer and the TAB 2 screen touch independent files and could be developed in parallel.
- US4 builds on US3's navigation changes and is verified after them.

## Parallel Execution

- **US1, US2, US3 test-first tasks (T003, T004, T009, T010, T011, T002)** operate on different files and can be written in parallel.
- **US2 implementation (T005/T006)** — new components — can be written in parallel with **US3 implementation (T012/T013)** since they touch disjoint files.
- US4 (T017/T018) is independent of US2/US3 internals but is verified after US3 completes.

## Implementation Strategy

**MVP (User Story 1)**: The send/verify initiation is already delivered. The smallest incremental slice that delivers new value is **US2 (TAB 2 confirmation screen)** — it alone establishes the separate-tab verification UX without touching registration completion.

**Incremental delivery order**: US1 (confirm exists) → US2 (TAB 2 confirmation + handoff broadcast) → US3 (TAB 1 auto-detect + Menu redirect) → US4 (persistence verification). Each phase is a complete, independently testable increment per the checkpoints above.

**Note**: No server changes are required (research D5). All backend endpoints are reused unchanged.
