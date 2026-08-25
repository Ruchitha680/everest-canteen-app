# Phase 0 Research: Authentication Session Management

Feature: `specs/010-auth-session-management/spec.md` · Date: 2026-08-25

Each decision below resolves a question raised by the spec/plan. "Existing code"
references were verified against the working tree on this date.

## R1. Session persistence mechanism

**Decision**: No new persistence work. `client/src/services/firebase/firebase.ts`
already configures built-in platform persistence exactly as the spec requires:
`initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })` on
native and `getAuth(app)` (browser-default persistence) on Web, created once behind
cached accessors (`getFirebaseAuth()`), with an already-initialized guard.

**Rationale**: FR-002/FR-003/FR-004 demand built-in storage, one-time configuration,
no custom token handling. The existing module satisfies all three; duplicating it would
violate FR-003 (no parallel auth instances) and constitution XII.

**Alternatives considered**: Re-initializing auth at sign-in sites (rejected — violates
FR-003); a custom SecureStore/AsyncStorage token vault (rejected — violates FR-004 and
the reuse constraint).

## R2. Role source at restoration time

**Decision**: Read the stored registration `role` field through the existing server
profile read path. Extend the server's `UserProfileRecord` / `getProfileByEmail` to
include the document's `role` value in the `GET /api/v1/users/profile` response; the
context fetches it (by the restored user's email) when `onAuthStateChanged` reports a
user. For the chef identity (which has no `users` document), fall back to the existing
env-derived chef-email check already implemented in
`features/auth/services/authService.ts`.

**Rationale**: Firestore rules deny direct client reads on `users` (documented in
`authService.userDocumentExists`), so client-side `users/{uid}` reads are impossible
today; the Admin-SDK endpoint is the established pattern (used by Profile screen).
The server already persists `role: 'user'` at registration
(`server/src/services/userProfileService.ts`), so this is a read-passthrough, not a
schema change. Chef fallback reuses existing derivation logic rather than inventing a
new rule.

**Alternatives considered**: Direct Firestore read from client (rejected — rules deny
it; changing rules is out of scope and weakens posture); deriving role purely from
email-domain heuristics at restore (rejected — spec FR-006 mandates the stored role
field as source of truth); adding a new `/role` endpoint (rejected — unnecessary when
the profile response can carry the field).

## R3. Chef session continuity across restarts

**Decision**: Make chef sign-in attempt a real Firebase Auth sign-in first
(`signInWithEmailAndPassword`) using the env-configured chef credentials; keep the
current simulated grant (`{ ok: true, role: 'chef' }` without Firebase) only as a
fallback when Firebase rejects the credentials (e.g., local/demo environments where no
chef Auth account is provisioned). In the fallback case the session is memory-only and
will not survive restart — documented limitation.

**Rationale**: Today chef sign-in never creates a Firebase credential, so a
listener-driven context would always fire `null` on restart and US2 scenario 2
("signed-in Chef reopens after days → role restored") could never pass. Routing chef
through Firebase Auth lets the same built-in persistence serve both roles with zero
custom code, while the fallback preserves current demo behavior without breaking
existing tests or environments.

**Alternatives considered**: Persisting a non-secret "was-chef" flag in AsyncStorage
(rejected — reintroduces custom session state that FR-004 excludes in spirit);
requiring ops to provision a chef account unconditionally (rejected — breaks current
demo flows for no functional gain).

## R4. Startup surface behavior

**Decision**: Keep the existing `SplashScreen` component (`client/src/components/`)
as the startup surface but drive its exit from authentication state instead of the
current fixed 2-second timer: while `isLoading`, render splash visuals unchanged;
once resolved, replace to the role's default home (`/menu?role=<role>`) when
authenticated, else `/sign-in`. Add the clarification-Q3 error+retry state in place of
splash visuals when role retrieval fails for a valid session.

**Rationale**: `app/index.tsx` is today's entry route and always replaces to
`/sign-in`; that is precisely the premature-flash FR-005 prohibits. State-driven exit
meets SC-001 (≤ 3 s) better than a fixed delay and keeps brand visuals/theming intact.
The error+retry placement follows clarification Q3.

**Alternatives considered**: New dedicated gate screen (rejected — duplicates splash,
violates constitution XII); keeping the fixed timer and redirecting afterwards
(rejected — still flashes Sign-In for restored members and wastes SC budget).

## R5. Protected-route guard pattern

**Decision**: New reusable `AuthGuard` component at
`client/src/features/auth/components/AuthGuard/AuthGuard.tsx` (+ `.test.tsx`). It
reads `{ isLoading, isAuthenticated }` from the extended `SessionContext`: while
loading it renders nothing protective yet (the root splash route owns startup
visibility), when unauthenticated it renders `<Redirect href="/sign-in" />` from Expo
Router, otherwise renders children. The four protected routes (`menu`, `orders`,
`tickets`, `profile`) wrap their bodies with it and keep their existing role-param
mismatch redirects unchanged.

**Rationale**: Constitution V component layout; reuses the navigation primitive routes
already use (`Redirect`), satisfying FR-011 (no new routing dependency). Centralizes
the duplicated signed-out check currently copy-pasted in each route
(e.g., `app/menu.tsx` `isRole(session.role)` block) without altering their role-gating
behavior (FR-017).

**Alternatives considered**: Per-route inline guards only (rejected — spec FR-008
mandates a single reuse guard; duplication already exists and grows with each route);
layout-level route-group gating via `app/(protected)/_layout.tsx` (deferred — would
restructure existing URLs/files, violating the no-unrelated-refactoring rule).

## R6. Sign-out and involuntary-expiry notice

**Decision**: Extend `SessionContext` to track why the last session ended:
`sessionEndedReason: 'expired' | 'signedOut' | null`. The listener distinguishes the
two: explicit sign-out sets `'signedOut'` before invoking the platform call; a
transition from authenticated → `null` without a pending sign-out sets `'expired'`.
The Sign-In screen reads the flag once, shows `strings.auth.sessionExpiredNotice`,
then dismisses it. `authService` gains `signOut()` wrapping the platform call;
ProfileScreen's existing Sign Out button invokes it through a small handler hook and
navigates to `/sign-in` after resolution; the context also clears user/role eagerly
(FR-013) so no stale frame can render.

**Rationale**: Implements clarifications Q1/Q2 with one reactive mechanism and no
polling or timers; the listener remains the sole arbiter of session truth (FR-012),
while the reason flag carries only presentation intent. Eager clearing plus reactive
clearing guarantees no stale UI even if the platform event lands late.

**Alternatives considered**: Navigating directly from ProfileScreen without context
involvement (rejected — spec requires centralized cache clearing); storing notice text
in state at sign-out time (rejected — conflates data and presentation).

## R7. User-facing strings

**Decision**: Add keys under the existing top-level `auth` section of
`client/src/constants/strings.json`: `sessionExpiredNotice`,
`restoreErrorTitle`, `restoreErrorMessage`, `retryAction` (final wording at task time).
No separate `messages.json` — the catalog already exists and constitution VII forbids a
duplicate system.

**Rationale**: Spec FR-015 + clarification history; single-sourced strings.

**Alternatives considered**: Creating `messages.json` (rejected — duplicates the
existing localization file).

## R8. Platform split verification (Web)

**Decision**: No extra work. On Web, `getAuth(app)` uses indexedDB/localStorage
persistence automatically; `onAuthStateChanged` behaves identically. The existing
platform branch in `firebase.ts` stays as-is.

**Rationale**: Verified against Firebase JS SDK 12.18 web defaults; Android path is
explicitly AsyncStorage-backed already.

**Alternatives considered**: None needed.

## Resolved unknowns

All Technical Context fields were resolvable from the repository; none remain
NEEDS CLARIFICATION. Open item deliberately deferred to `/speckit.tasks`: exact string
wording for new keys (presentation detail).
