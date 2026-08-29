# Research: Email Verification via Separate Tab with Return-to-Registration

**Feature**: 012-email-verification-tab | **Date**: 2026-08-28

All technical decisions for this feature, each with rationale and rejected alternatives. Builds on the delivered email‑link registration flow (003 send, 005 Complete Profile, 006 auto‑auth). No NEEDS CLARIFICATION items were outstanding from the plan's Technical Context — the offline code research resolved them.

## D1: TAB 2 must show a verification‑success screen, not the registration form (FR‑004)

**Decision**: Introduce a new client screen `EmailVerifiedScreen` rendered when the email‑link landing succeeds. The existing `useDeepLinkVerification` hook already validates the link (`checkEmailAvailability`, `rememberPendingAuthLink`, `setVerifiedEmail`). On success the TAB 2 landing navigates to this confirmation screen rather than letting `CompleteProfileScreen` render its form.

**Rationale**: SPEC 012 FR‑004 explicitly requires TAB 2 to display a message such as *"Your email has been successfully verified. Please return to the previous tab to continue registration."* and to never proceed to or complete Registration Details. Today the emailed link lands directly on `CompleteProfileScreen` (via the three deep‑link routes `/(auth)/complete-profile`, `/(auth)/auth-action-redirect`, `/__/auth/action`). Rendering the registration form in TAB 2 directly contradicts FR‑004/FR‑005, so the landing must be redirected to a dedicated screen.

**Alternatives considered**:
- *Keep TAB 2 on Complete Profile and merely hide the form*: conflates two states, leaves dead UI, and risks accidental submission; rejected.
- *New server endpoint returning a "verified" flag*: unnecessary — the client already establishes verification client‑side; rejected as scope creep with no new data.

## D2: TAB 1 auto‑detection on return without manual refresh (FR‑005, clarified)

**Decision**: Two complementary mechanisms make TAB 1 react instantly when the user returns:

1. **BroadcastChannel handoff** — wire the existing (currently inert) `emailLinkHandoff` service. When the TAB 2 landing succeeds, call `notifyOriginalTab(oobCode)`. TAB 1, via `subscribeToVerifyReturn(handler)`, receives the `verify-return` event and immediately triggers `detection.reCheck()`.
2. **Focus/visibility recheck** — add a `visibilitychange` + `focus` listener in `VerifyScreen`/`useVerificationDetection` that calls `reCheck()` when TAB 1 regains focus (covers browsers/tabs where BroadcastChannel is unavailable or the user returns without a broadcast, and matches the clarified "auto‑detect on return without a manual refresh").

**Rationale**: The clarified behavior is *auto‑detect on return*. The existing 4 s poll alone would add up to a 4 s delay after the user switches back; the focused‑tab handoff already exists conceptually and the `visibilitychange`/`focus` path guarantees an immediate check regardless of messaging. The `reCheck()` function already performs a status check and settles the verified state exactly once (guarded by `settledRef`), so re‑entrancy is safe.

**Alternatives considered**:
- *Rely on the existing 4 s poll only*: violates "auto‑detect without manual refresh" timing expectation and is slower; rejected.
- *Poll faster (1 s)*: wasteful and still not instant; rejected.

## D3: Reuse `reCheck()`/`subscribeToVerifyReturn` rather than adding new state

**Decision**: No new detection state machine. Extend `useVerificationDetection` to accept an optional external trigger (the handoff event and the focus event both funnel into the existing `reCheck()`), and surface a way for `VerifyScreen` to subscribe to the BroadcastChannel. The terminal‑state guards (`settledRef`, `inFlightRef`) already prevent duplicate navigation.

**Rationale**: Reusing the proven single‑shot detection logic avoids duplicating verification/session‑establishment behavior and keeps behavior tests stable. The channel message carries only the `oobCode`; `reCheck()` re‑derives status from the remembered pending email, which is already stored, so no payload mapping is needed.

## D4: Redirect to Menu after registration instead of Sign In (FR‑006)

**Decision**: On successful account completion, keep the user signed in and route to `/menu` rather than signing out and routing to `/sign-in`. The client `completeAccount` (`profileCompletion.ts`) currently ends with `await signOut(auth)`; the completion screen then routes to `/sign-in`. This feature stops signing out, and `CompleteProfileScreen.onComplete` routes to `/menu`.

**Rationale**: SPEC 012 FR‑006 mandates the user is redirected to the Menu Screen after successful registration. The Menu route is protected by `AuthGuard` and requires an authenticated session with a role. `saveUserProfile` already persists `role: 'user'` and `status: 'active'` in Firestore, and `SessionContext` fetches the role from `GET /api/v1/users/profile` on auth state change, so keeping the session active yields a signed‑in `user` role and the Menu renders. Signing out (current behavior) would strand the user at Sign In, contradicting FR‑006.

**Alternatives considered**:
- *Sign out then auto sign‑in with new credentials*: complex, race‑prone, fragile; rejected.
- *Route to a non‑protected landing after sign‑out*: violates FR‑006; rejected.
- *Keep sign‑out and route to Sign In*: the current behavior; rejected because it contradicts FR‑006.

**Note**: This is a deliberate feature‑required behavior change on the completion path only, bounded to the new feature scope (Constitution IX "existing navigation… MUST NOT be changed by structural work" — this is feature work explicitly specifying the new navigation, and it does not touch unrelated screens).

## D5: No server changes required

**Decision**: All required server endpoints already exist and are reused unchanged: `GET /api/v1/auth/registration-status` (polling/recheck), `POST /api/v1/auth/registration-session` (session token), `POST /api/v1/users/profile` (profile save), `GET /api/v1/users/profile` (role fetch). No new server code or contract version is needed.

**Rationale**: The verification is performed client‑side via Firebase Auth; the server's Admin‑SDK derive email‑verified status already supports the flow. Adding server work would be scope creep.

**Alternatives considered**: New endpoint to mark "verified" — redundant; rejected.

## D6: No new verification email / no resend (FR‑002, clarified)

**Decision**: Preserve the existing single‑send behavior. `sendRegistrationLink` uses `sendSignInLinkToEmail`; after the first send the Verify control stays disabled and no resend is offered (SPEC clarification). No change to the send path.

**Rationale**: Confirmed during clarification ("No resend, keep current"). The surplus legacy functions (`resendVerificationEmail`, `createAccountAndSendVerification`, `requestResendVerification`) are explicitly out of scope and left untouched.
