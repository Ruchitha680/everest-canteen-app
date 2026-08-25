---

description: "Task list for Authentication Session Management feature"

---

# Tasks: Authentication Session Management

**Input**: Design documents from `/specs/010-auth-session-management/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: INCLUDED — the project constitution (Principle X) mandates TDD
(RED → GREEN → REFACTOR) for all new functionality. Every story phase writes its
tests first and confirms they fail before implementing.

**Organization**: Grouped by user story from spec.md (US1–US5). Foundational work
(SessionContext rewrite + role service) blocks all stories and lives in Phase 2.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US5)
- Include exact file paths in descriptions

## Path Conventions

Monorepo: `client/` (Expo Router app; routing-only `client/app/`, features under
`client/src/features/`) + `server/` (Express layered services/controllers).
All paths below are repo-root relative.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Shared user-facing text required by multiple stories.

- [x] T001 Add new keys under the existing top-level `auth` section of
      `client/src/constants/strings.json`: `sessionExpiredNotice`,
      `restoreErrorTitle`, `restoreErrorMessage`, `retryAction` (wording per spec
      FR-015; no separate messages file)

**Checkpoint**: Strings catalog ready; no component hardcodes auth text.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The reactive single source of truth every story consumes.
**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T002 [P] Extend `client/src/features/auth/types.ts` with
      `SessionEndReason = 'expired' | 'signedOut' | null` type (data-model.md);
      reuse existing `Role`/`isRole` — no duplicated types
- [x] T003 [P] RED: create behavior tests in
      `client/src/features/auth/services/roleService.test.ts` covering
      `fetchUserRole(email)` — success returns `'user'`, missing/unknown role and
      network failure return failure result, email normalized before request
      (contract: contracts/api-users-profile.md)
- [x] T004 GREEN: implement `fetchUserRole` in
      `client/src/features/auth/services/roleService.ts` calling
      `${apiBaseUrl()}/api/v1/users/profile?email=…` via fetch, mapping response to
      `Role | null` failure-safe (depends on T003)
- [x] T005 RED: rewrite tests in
      `client/src/features/auth/context/SessionContext.test.tsx` for the full
      contract in contracts/auth-state.md — initial `isLoading=true`; first null
      callback clears state without notice reason; authenticated→null sets
      `sessionEndedReason` `'expired'` vs `'signedOut'`; valid user triggers role
      fetch then `isLoading=false` / `isAuthenticated=true`; role-fetch failure
      keeps protected content withheld; `clearSession()` eager-clears;
      `dismissSessionEndedNotice()` resets reason; retained members (`uid`,
      `getIdToken`, `setRole`) keep working (depends on T002, T004)
- [x] T006 GREEN: rewrite `SessionProvider` in
      `client/src/features/auth/context/SessionContext.tsx` to register one
      `onAuthStateChanged` listener on mount implementing the tested contract,
      orchestrating `fetchUserRole`, exposing `{user, role, isLoading,
      isAuthenticated, sessionEndedReason}` plus retained API; remove `clearRole`
      (call sites migrate in later phases) (depends on T005)

**Checkpoint**: Context contract complete and green — stories can proceed.

---

## Phase 3: User Story 1 — Returning member resumes signed-in session (P1) 🎯 MVP

**Goal**: Restarting the app restores identity + role via platform persistence and
lands the member straight into their role-based home, no re-authentication.

**Independent Test**: Sign in → force-close → reopen → splash exits to
`/menu?role=<role>` with no credential prompt and no Sign-In flash.

### Tests for User Story 1 (write FIRST, confirm FAIL)

- [x] T007 [P] [US1] RED: extend server tests at
      `server/src/services/userProfileService.test.ts` asserting `getProfileByEmail`
      includes stored `role: 'user'` and omits the field when the document lacks it
      (contracts/api-users-profile.md)
- [x] T008 [P] [US1] RED: extend `client/src/components/SplashScreen/SplashScreen.test.tsx`
      — while session loading renders brand visuals only; once authenticated exits
      (router.replace) to `/menu?role=<role>`; no fixed-timer navigation remains
- [x] T009 [P] [US1] RED: extend `client/src/features/auth/services/authService.test.ts`
      — chef credentials attempt Firebase `signInWithEmailAndPassword` first
      (`sessionPersisted: true`); fallback simulated grant returns
      `{ok:true, role:'chef', sessionPersisted:false}` when Firebase rejects; user
      sign-in reports `sessionPersisted: true`

### Implementation for User Story 1

- [x] T010 [US1] GREEN: add optional `role?: 'user'` to `UserProfileRecord` and pass
      the stored document field through in `getProfileByEmail`
      (`server/src/services/userProfileService.ts`); controller passthrough unchanged
      otherwise (depends on T007)
- [x] T011 [US1] GREEN: make `SplashScreen.tsx` state-driven using `useSession()`:
      keep visuals while `isLoading`; exit to role home when `isAuthenticated`; add
      restore-error + Retry state (strings from T001) replacing loading content on
      role-fetch failure per FR-014/Q3; remove `SPLASH_DURATION_MS` timer
      (depends on T006, T008)
- [x] T012 [US1] GREEN: update `signIn` in
      `client/src/features/auth/services/authService.ts` per R3 — chef branch tries
      Firebase Auth first, falls back to simulated grant; add `sessionPersisted` to
      `SignInResult` in `client/src/features/auth/types.ts` (depends on T009)
- [x] T013 [US1] Update `client/app/sign-in.tsx` so `setRole` is invoked ONLY when
      `result.sessionPersisted === false` (simulated-chef fallback); real accounts
      receive role reactively via context (contracts/auth-state.md rule 7)
      (depends on T012)

**Checkpoint**: US1 independently functional — restoration works end-to-end
(server field → context → splash routing).

---

## Phase 4: User Story 2 — Cold start without session lands calmly on Sign-In (P2)

**Goal**: First launch / ended session shows themed splash only, then Sign-In; never
a flash of Sign-In or protected content; correct in light + dark.

**Independent Test**: Clear storage → launch → observe splash → Sign-In; verify both
themes. (Depends on the SplashScreen work delivered in Phase 3.)

### Tests & validation for User Story 2

- [X] T014 [US2] Extend `client/src/components/SplashScreen/SplashScreen.test.tsx`
      with edge cases: unauthenticated exit replaces to `/sign-in` exactly once
      (no premature flash), repeated rapid remounts stay stable, killed-before-
      determination relaunch performs a fresh determination (no stale protected
      render)
- [X] T015 [US2] Manual validation of quickstart.md scenario S1 on Web and Android,
      light and dark themes; record results in PR description

**Checkpoint**: US2 verified — cold starts are calm in both themes.

---

## Phase 5: User Story 3 — Protected screens always require membership (P2)

**Goal**: One reusable guard protects menu/orders/tickets/profile; unauthenticated
access redirects to Sign-In; excluded routes untouched.

**Independent Test**: Signed out, deep-link each protected route → redirected to
`/sign-in`; Sign-In, forgot-password, verify, reset, complete-profile open freely.

### Tests for User Story 3 (write FIRST, confirm FAIL)

- [X] T016 [P] [US3] RED: create `client/src/features/auth/components/AuthGuard/AuthGuard.test.tsx`
      per contracts/navigation-guard.md — loading renders nothing, unauthenticated
      renders `<Redirect href="/sign-in" />`, authenticated renders children,
      transitions are idempotent

### Implementation for User Story 3

- [X] T017 [US3] GREEN: implement `AuthGuard.tsx` in
      `client/src/features/auth/components/AuthGuard/` reading `isLoading`/
      `isAuthenticated` from `useSession()`; logic-only wrapper (no styles file
      needed); no destination memory (clarification Q4) (depends on T016)
- [X] T018 [US3] Wrap `client/app/menu.tsx` body with `AuthGuard`, replacing its
      inline signed-out redirect while KEEPING the existing role-param mismatch
      redirect logic intact
- [X] T019 [P] [US3] Wrap `client/app/orders.tsx` with `AuthGuard` (add guard around
      existing content; preserve current screen behavior)
- [X] T020 [P] [US3] Wrap `client/app/tickets.tsx` with `AuthGuard` (same pattern)
- [X] T021 [P] [US3] Wrap `client/app/profile.tsx` with `AuthGuard`, replacing its
      inline signed-out redirect while keeping role-mismatch redirect
      (depends on T017; T018–T021 touch different files)

**Checkpoint**: All protected routes enforce membership through the single guard.

---

## Phase 6: User Story 4 — Revoked sessions end at Sign-In with notice (P2)

**Goal**: Mid-use revocation reactively returns the member to Sign-In showing the
session-expired notice; member-initiated sign-outs show no notice.

**Independent Test**: Revoke the session server-side while signed in → app lands on
Sign-In by itself with the notice; normal sign-in/sign-out cycles show none.

### Tests for User Story 4 (write FIRST, confirm FAIL)

- [X] T022 [P] [US4] RED: extend `client/src/features/auth/components/LoginScreen/LoginScreen.test.tsx`
      — renders `strings.auth.sessionExpiredNotice` when the expired flag is passed,
      absent otherwise; dismiss handler invoked on display/unmount

### Implementation for User Story 4

- [X] T023 [US4] GREEN: add optional `sessionExpired` prop + notice banner to
      `LoginScreen.tsx` using `strings.auth.sessionExpiredNotice` (themed via
      existing styles approach; no hardcoded colors) (depends on T022)
- [X] T024 [US4] Plumb notice through `client/app/sign-in.tsx`: read
      `sessionEndedReason === 'expired'` from context, pass flag to LoginScreen,
      call `dismissSessionEndedNotice()` after consumption (depends on T023)
- [X] T025 [US4] Manual validation of quickstart.md scenario S5 (revoke from Firebase
      console while app open → automatic return + notice, no restart) on Web and
      Android (depends on T024)

**Checkpoint**: Revocation UX reactive and explained; silent for normal sign-outs.

---

## Phase 7: User Story 5 — Signing out returns cleanly to Sign-In (P3)

**Goal**: Profile's Sign Out button becomes functional: platform sign-out, eager
cache clear, navigation to Sign-In, idempotent under rapid taps.

**Independent Test**: Sign in → Profile → Sign Out → arrive at Sign-In ≤ ~2 s, zero
residual personal data, no errors; repeat rapidly without breakage.

### Tests for User Story 5 (write FIRST, confirm FAIL)

- [X] T026 [P] [US5] RED: extend `client/src/features/auth/services/authService.test.ts`
      with `signOut()` — invokes platform `auth.signOut()`, resolves cleanly when
      already signed out (idempotent)
- [X] T027 [P] [US5] RED: create `client/src/features/profile/hooks/useSignOut.test.tsx`
      — calls `clearSession()` eagerly, invokes service sign-out, navigates
      (router.replace `/sign-in`) after resolution, ignores duplicate invocations
      while pending

### Implementation for User Story 5

- [X] T028 [US5] GREEN: add `signOut()` to
      `client/src/features/auth/services/authService.ts` wrapping the platform call
      (depends on T026)
- [X] T029 [US5] GREEN: implement `useSignOut` hook in
      `client/src/features/profile/hooks/useSignOut.ts` wiring service + context +
      router (constitution V: feature-local hook) (depends on T027)
- [X] T030 [US5] Wire ProfileScreen's existing Sign Out button to `useSignOut()` in
      `client/src/features/profile/components/ProfileScreen/ProfileScreen.tsx` and
      extend `ProfileScreen.test.tsx` press behavior; Firestore write logic and all
      other Profile content untouched (FR-017) (depends on T029)

**Checkpoint**: Full session lifecycle (restore → revoke → exit) complete.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Quality gates and cleanup across all stories.

- [X] T031 Sweep for dead code: remove any remaining `clearRole` references/unused
      imports left by the SessionContext migration across `client/src` and `client/app`
- [X] T032 Run full quality gates: `npm run test:client`, `npm run test:server`,
      `npm run typecheck`, `npm run typecheck:server`, `npm run lint:client`,
      `npm run format:check:client`, `npm run lint:server`,
      `npm run format:check:server` — all must pass
- [X] T033 Execute specs/010-auth-session-management/quickstart.md scenarios S1–S7
      end-to-end on Web and Android in light and dark themes; fix any gaps found and
      re-run gates

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: immediate; strings consumed by Phases 3/6
- **Foundational (Phase 2)**: depends on nothing except T001 ordering flexibility;
  **BLOCKS all story phases** (context contract is the app-wide source of truth)
- **US1 (Phase 3)**: needs Phase 2; server task parallelizes with client tasks
- **US2 (Phase 4)**: needs US1's SplashScreen implementation (T011)
- **US3 (Phase 5)**: needs Phase 2 only — can start in parallel with US1 if staffed
- **US4 (Phase 6)**: needs Phase 2 (reason mechanism) + strings; LoginScreen work is
  independent of US3 but scenario validation assumes guards exist
- **US5 (Phase 7)**: needs Phase 2 (`clearSession`); ProfileScreen wiring independent
  of other stories
- **Polish (Phase 8)**: needs all desired stories complete

### Within Each Story

Tests written first and confirmed failing (RED) → implementation (GREEN) →
refactor while green. Server-side tasks ([P]) proceed alongside client tasks.

### Parallel Opportunities

- T002 ∥ T003; then T004 ∥ T005; T006 last in Phase 2
- T007/T008/T009 all parallel within US1
- T018–T021 parallel (four distinct route files) after T017
- T022 (US4), T026/T027+T028 pairs, T007 (server) overlap with client work streams
- Different stories can be staffed in parallel after Phase 2

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. T001 → Phase 2 complete (foundation green)
2. Phase 3 (US1): restoration end-to-end works; splash exits correctly
3. US2 comes almost free (same splash surface) — validate with T014/T015
4. **STOP and VALIDATE** via quickstart S1–S3, then demo

### Incremental Delivery

1. Foundation + US1 (+US2) → persistent sessions demoable
2. Add US3 → access control enforced app-wide
3. Add US4 → security-reactive revocation UX
4. Add US5 → complete lifecycle; run Phase 8 gates; done

### Notes

- Commit after each task or logical group (convention: `Implemented <what>` /
  `Fixed <what>`)
- Never let a checkpoint ship red tests or skipped gates
- Avoid touching Complete Profile writes, email-link flow, registration (FR-017)
