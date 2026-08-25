# Feature Specification: Authentication Session Management

**Feature Branch**: `010-auth-session-management`

**Created**: 2026-08-25

**Status**: Draft

**Input**: User description: "Implement authentication session management for the app
reusing the platform's built-in session/token handling (React Native / Expo). No custom
token storage or expiry logic. 1) Persist sessions via the platform's built-in storage,
configured once at initialization. 2) Provide an AuthContext/AuthProvider as the single
source of truth wrapping the platform's auth-state-change listener: loading until the
first determination, on a valid user store the user and fetch their role from the
existing per-member record (role field from registration), on null clear state. Expose
{ user, role, isLoading, isAuthenticated }. 3) While restoring the session show a themed
splash/loading screen; never flash Login or protected screens. 4) Guard all protected
screens (Home/Dashboard etc.) so unauthenticated members are redirected to Login using
the existing navigation setup; do NOT guard Login, the email-link entry screen, or
Complete Profile. 5) Rely on automatic token refresh; if the listener fires with null
after a valid user, reactively clear state and redirect to Login without app restart.
6) Sign out clears cached user/role state and navigates to Login. 7) All user-facing
text comes from a JSON strings file. 8) Loading/splash and auth messaging use the
existing theme system (light/dark). REUSE CONSTRAINTS: reuse existing Firebase config
from Infisical-injected env variables, existing role-fetching from users/{uid},
existing navigation, existing theme/dark-mode system; do not modify Complete Profile's
Firestore writes or the email-link sign-in flow."

## Clarifications

### Session 2026-08-25

- Q: Should the existing visual-only Sign Out button on the Profile screen become
  functional in this feature? → A: Yes; it becomes the real sign-out trigger wired to
  session termination.
- Q: When a session is revoked mid-use, should the Sign-In screen explain why? → A:
  Yes — a brief "session expired" notice appears on Sign-In only after an involuntary
  sign-out; member-initiated sign-outs land silently.
- Q: Where does the error-and-retry state appear when a valid session's role record
  cannot be read at startup? → A: In place of the splash/loading content on the same
  themed startup surface, until the role load succeeds.
- Q: Should a guard redirect remember the originally requested screen for after
  sign-in? → A: No — after sign-in members are always routed to their role's default
  home screen; no intent preservation.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Returning member resumes their signed-in session automatically (Priority: P1)

A member who previously signed in closes the app completely and reopens it later. The
app remembers them: after a brief themed loading state, they land directly in their
role-appropriate main experience without ever seeing the Sign-In screen or re-entering
credentials. Their identity and role are available to every part of the app that needs
them, sourced from one authoritative place rather than each screen guessing.

**Why this priority**: Session persistence is the core value of the feature — without
it every returning member is forced through sign-in on every launch.

**Independent Test**: Sign in → fully close the app → reopen → verify entry into the
signed-in experience with no credential prompt and no Sign-In flash.

**Acceptance Scenarios**:

1. **Given** a signed-in User force-closes and reopens the app, **When** startup
   completes, **Then** they arrive at their signed-in home view without entering
   credentials.
2. **Given** a signed-in Chef reopens the app after any length of absence (minutes or
   days), **When** startup completes, **Then** their role is restored and the correct
   role-based experience renders.
3. **Given** the app has been restarted multiple times in quick succession, **When**
   reopening, **Then** the restored session behaves identically each time.
4. **Given** any startup, **When** the initial session check runs, **Then** exactly one
   authoritative source provides the current member identity and role to the whole app.

---

### User Story 2 - Cold start without a valid session lands calmly on Sign-In (Priority: P1)

A first-time visitor, or someone whose previous session ended, opens the app. They see
a brief, native-feeling loading/splash state styled by the active theme — never a
glimpse of protected screens, and never a premature flash of the Sign-In screen before
the session check finishes. Once the check completes with no signed-in member, the
Sign-In screen appears.

**Why this priority**: Correct first impressions and no content flashing are essential
for trust; wrong-content flashes would undermine every other flow.

**Independent Test**: Clear any stored session → launch → verify only the themed
loading state shows during startup, then Sign-In appears.

**Acceptance Scenarios**:

1. **Given** no stored session exists, **When** the app launches, **Then** a themed
   loading/splash state displays until the initial session determination completes.
2. **Given** the determination completes with no signed-in member, **When** startup
   resolves, **Then** the Sign-In screen is shown and no protected content was ever
   visible.
3. **Given** the device is set to dark mode (or switches modes), **When** the loading
   state displays, **Then** its colors match the active theme in both light and dark.

---

### User Story 3 - Protected screens always require membership (Priority: P2)

Every screen that requires being signed in — the role-based menu/home, orders, tickets,
and profile views — sits behind a single reusable guard. If someone somehow reaches such
a screen without an authenticated session (deep link, stale navigation history), the
guard redirects them to Sign-In. The Sign-In screen itself, the email-link entry screen
(verify/reset entry), and Complete Profile remain reachable outside the guard.

**Why this priority**: The guard converts authentication state into consistent access
control across the app; without it, restored sessions have nowhere enforced to apply.

**Independent Test**: While signed out, attempt to open each protected screen directly
→ verify redirection to Sign-In; verify Sign-In, email-link entry, and Complete Profile
open without redirection.

**Acceptance Scenarios**:

1. **Given** a signed-out member opens a protected screen directly, **When** the screen
   attempts to render, **Then** they are redirected to Sign-In.
2. **Given** a signed-in member navigates normally among protected screens, **When**
   moving between them, **Then** nothing interrupts their navigation.
3. **Given** the Sign-In screen, email-link entry screen, or Complete Profile screen,
   **When** opened while signed out, **Then** none of them trigger a redirect loop or
   blocked access.

---

### User Story 4 - Revoked sessions end at Sign-In without restarting the app (Priority: P2)

If a member's session stops being valid while they are using the app (session revoked
remotely, account deleted, credentials refused on renewal), the app reacts on its own:
cached identity/role state clears everywhere and the app returns to Sign-In — no crash,
no frozen protected screen, no need to restart the app. On arrival at Sign-In after
such an involuntary sign-out, a brief notice explains that their session expired and
asks them to sign in again; ordinary self-initiated sign-outs land silently. During
normal use, members are never pestered about token lifetimes; renewal is handled
entirely behind the scenes by the platform's built-in mechanisms.

**Why this priority**: This is the security-reactive backbone: it guarantees the guard
and shared auth state stay truthful even when validity changes out from under the user.

**Independent Test**: With the app open and signed in, revoke/delete the session server-
side (or invalidate the refresh credential) → observe the app return to Sign-In on its
own within seconds, without restart.

**Acceptance Scenarios**:

1. **Given** a signed-in member whose session is revoked remotely, **When** the platform
   reports the session as no longer valid, **Then** all cached identity/role state
   clears immediately in the UI.
2. **Given** the same revocation, **When** state clears, **Then** the app redirects to
   Sign-In automatically without requiring an app restart.
3. **Given** normal continuous use with no intervention, **When** the underlying
   credential is periodically renewed, **Then** the member experiences no prompts,
   interruptions, or manual expiry handling.
4. **Given** an involuntary sign-out caused by revocation, **When** the Sign-In screen
   appears, **Then** a brief session-expired notice is shown; given a member-initiated
   sign-out, **When** the Sign-In screen appears, **Then** no such notice is shown.

---

### User Story 5 - Signing out returns cleanly to Sign-In (Priority: P3)

A signed-in member taps the existing **Sign Out** button on their Profile screen. That
button stops being visual-only and becomes the real exit path. When the action
completes, all locally cached identity/role state is cleared — nothing personal remains
rendered anywhere — and the app navigates to the Sign-In screen.

**Why this priority**: Completes the lifecycle; depends on Stories 1–4 but delivers the
explicit exit path members expect.

**Independent Test**: Sign in → sign out → verify arrival at Sign-In with no residual
personal data visible and no errors.

**Acceptance Scenarios**:

1. **Given** a signed-in member taps Sign Out on the Profile screen, **When** the
   action completes, **Then** the cached member identity and role are cleared from the
   app-wide state.
2. **Given** sign-out completes, **When** the transition settles, **Then** the Sign-In
   screen is displayed.
3. **Given** sign-out triggered repeatedly or rapidly, **When** each attempt runs,
   **Then** behavior remains stable and idempotent (no duplicate transitions, no
   errors).

### Edge Cases

- What happens when a restored session is valid but the member's stored record cannot
  be read (transient network failure)? → The themed startup surface switches from
  loading to an understandable error message with a retry option; retry resumes
  restoration, and the member is never granted role-dependent screens without a known
  role, with repeated failure leaving them able to fall back to Sign-In.
- What happens when the stored record has no recognizable role? → Treated like the
  unreadable case: fail-safe keeps the member out of role-dependent screens rather than
  guessing a role.
- What happens when the session becomes invalid while the device is offline? → Nothing
  breaks immediately; as soon as the platform can evaluate the session again, the
  reactive redirect to Sign-In occurs.
- What happens if a deep link targets a protected screen while signed out? → The guard
  redirects to Sign-In; the deep link does not bypass the guard, and the requested
  destination is not preserved across the subsequent sign-in.
- What happens if the app is killed mid-loading (before the first determination)? →
  Next launch simply performs the same initial determination; nothing persists that
  could show stale protected content.
- Do guarded changes affect the email-link return flow or Complete Profile writes? →
  No; those flows keep working untouched, reachable outside the guard.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST expose one app-wide, authoritative source of authentication
  state containing the current member identity, the member's role, a loading indicator,
  and a derived authenticated flag, consumable by any screen or component.
- **FR-002**: System MUST persist the signed-in session using the platform's built-in
  session storage so that closing and reopening the app restores the member's session
  without re-entering credentials.
- **FR-003**: System MUST configure session persistence once, during application/
  service initialization, and MUST NOT create duplicate parallel instances of the auth
  integration.
- **FR-004**: System MUST NOT implement custom token storage, expiry tracking, or
  manual refresh schedules; credential renewal MUST be delegated to the platform's
  built-in mechanisms.
- **FR-005**: On startup, system MUST display a themed loading/splash state until the
  initial session determination AND any associated role retrieval complete; it MUST NOT
  render the Sign-In screen or any protected screen before that point.
- **FR-006**: On a valid restored session, system MUST load the member's role from the
  existing per-member stored record (the role captured at registration) and publish it
  through the same authoritative source before protected content renders.
- **FR-007**: On determination of "no session" (never signed in, signed out, or invalid
  session), system MUST clear any cached identity/role state and resolve startup to the
  Sign-In screen.
- **FR-008**: Every screen requiring authentication MUST be wrapped by a single reuse
  guard that reads the loading and authenticated flags and redirects unauthenticated
  access to the Sign-In screen; the originally requested screen MUST NOT be preserved
  across that redirect — after a subsequent sign-in, members are routed to their role's
  default home screen.
- **FR-009**: The guard MUST be applied to the authenticated main screens (role-based
  menu/home, orders, tickets, profile) and any future protected screens.
- **FR-010**: The guard MUST NOT be applied to the Sign-In screen, the email-link entry
  screen, or the Complete Profile screen.
- **FR-011**: Redirects performed by the guard and by sign-out MUST reuse the existing
  navigation configuration; no new routing/navigation dependency may be introduced.
- **FR-012**: When a previously valid session becomes invalid mid-use, the
  authoritative state MUST update reactively (identity and role cleared) and the guard
  MUST redirect to Sign-In automatically, without an app restart; on arrival after such
  an involuntary sign-out, the Sign-In screen MUST present a brief session-expired
  notice, which MUST NOT appear after a member-initiated sign-out.
- **FR-013**: The existing Sign Out button on the Profile screen MUST invoke the
  platform's sign-out mechanism, then explicitly clear cached identity/role state,
  then navigate to the Sign-In screen.
- **FR-014**: System MUST NOT grant access to role-dependent screens when the role is
  unknown or its retrieval failed; instead it MUST present an understandable message
  with a retry option on the same themed startup surface used for loading, and remain
  there until the role load succeeds or the member abandons to Sign-In (fail-safe).
- **FR-015**: All new user-facing text (loading labels, session-related notices, error
  messages) MUST come from the centralized strings catalog, with no hardcoded inline
  text in components.
- **FR-016**: The loading/splash state and all auth-related messaging MUST follow the
  existing theme system, supporting light and dark mode, with zero hardcoded colors.
- **FR-017**: Existing functionality MUST be preserved: the registration flow, the
  email-link sign-in flow, Complete Profile's data writes, and all existing screens'
  behavior remain unchanged apart from guard wiring where appropriate and the
  functional wiring of the Profile screen's Sign Out button (no changes to its other
  content or data logic).

### Key Entities *(include if feature involves data)*

- **Session**: The platform-managed proof that a member is signed in; its presence or
  absence is the sole driver of the authenticated flag. Managed entirely by built-in
  platform persistence and renewal.
- **Member Identity**: The signed-in person's identity handle (unique id and email) as
  reported by the session.
- **Member Role Record**: The existing per-member stored record keyed by member id,
  containing the role ("user" or "chef") assigned at registration; read-only for this
  feature.
- **App Authentication State**: The published combination {member identity, role,
  isLoading, isAuthenticated} — the single source of truth consumed by guards, screens,
  and components.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least 95% of returning members with a valid saved session reach their
  first usable screen within 3 seconds of cold start on a working connection, without
  re-entering credentials.
- **SC-002**: In 100% of observed cold starts, neither the Sign-In screen nor any
  protected screen flashes before the initial determination completes.
- **SC-003**: 100% of attempts to reach a protected screen while unauthenticated end at
  the Sign-In screen within 1 second of the screen attempting to render.
- **SC-004**: 100% of remotely revoked or invalidated sessions result in the app
  showing Sign-In automatically, without an app restart, once the platform reports the
  change.
- **SC-005**: Sign-out completes to the Sign-In screen within 2 seconds with zero
  residual personal information visible afterwards.
- **SC-006**: All new loading/messaging surfaces render correctly under both light and
  dark themes with zero hardcoded color values.
- **SC-007**: A successful retry after a role-load failure at startup restores full
  entry into protected screens in 100% of attempts.

## Assumptions

- The platform's built-in session persistence replaces any ad-hoc local session
  handling; this feature introduces no custom storage layer or expiry bookkeeping.
- Role values continue to come exclusively from the existing role field recorded during
  registration; this feature does not alter how roles are written.
- New message strings are added to the existing centralized strings catalog (extended,
  not replaced); a separate messages file is created only if no catalog existed — one
  already does, so it is reused.
- The loading/splash state appears only during startup restoration (first
  determination plus role load), not on subsequent in-app navigation.
- Fail-safe behavior on unreadable/missing role is chosen deliberately over granting
  partial access, because role determines which screens may render.
- Guard coverage at introduction: role-based menu/home, orders, tickets, and profile
  screens; excluded: Sign-In, verify (email-link entry), reset-password entry, and
  Complete Profile.
- The existing theme tokens, strings file, navigation setup, and platform configuration
  (already loaded from injected environment variables) are reused as-is; no new
  dependencies are introduced.
