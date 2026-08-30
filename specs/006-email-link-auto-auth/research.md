# Research: Email Link Auto-Authentication to Profile Completion

**Feature**: 006-email-link-auto-auth | **Date**: 2026-08-23

All technical decisions for this slice, each with rationale and rejected alternatives. Builds on the delivered 003 (send verification email) and 005 (Complete Profile screen) slices; no NEEDS CLARIFICATION items were outstanding from the plan's Technical Context.

---

## D1: Eliminating the hosted "Continue" page — `handleCodeInApp: true`

**Decision**: Flip the ActionCodeSettings flag in `client/src/services/authService.ts` to `handleCodeInApp: true`. The email link then redirects through Firebase's authDomain directly back to the configured continue URL (`EXPO_PUBLIC_VERIFICATION_CONTINUE_URL`, defaulting to `/screen/verify`) with `mode=verifyEmail&oobCode=…` in the query string. No Firebase-hosted interstitial page is shown, so there is no "Continue" button to press — satisfying the spec's headline requirement verbatim. The client itself performs verification via `applyActionCode`.

**Rationale**: With `handleCodeInApp: false` (current behavior), Firebase renders its own web page with a Continue control before redirecting — precisely what the user asked to remove. `handleCodeInApp: true` is Firebase's documented way to have the link land in the app/web app with the action code as parameters so the app handles it. It requires no custom URL schemes or navigation infrastructure changes: the continue route already exists (`app/screen/verify.tsx`).

**Alternatives considered**:
- *Keep `handleCodeInApp: false` and merely detect arrival*: still shows the hosted page + Continue button; contradicts FR-001 outright. Rejected.
- *Passwordless sign-in links (`sendSignInLinkToEmail`)*: would remove the interstitial but creates NO account until click, breaking the delivered "already registered / already sent" semantics of 003 that depend on pre-created accounts. Rejected as a regression of existing scope.

## D2: Establishing a signed-in session after `applyActionCode` — server-minted custom token

**Decision**: New endpoint `POST /api/v1/auth/registration-session` with body `{ email }`. Server validates format + Everest domain, loads the Auth user by email, requires `emailVerified === true` (else 409 `EMAIL_NOT_VERIFIED`), requires no completed profile yet (404/409 mapping per contract), then returns `{ token }` from `auth().createCustomToken(uid)`. The client calls `signInWithCustomToken(getFirebaseAuth(), token)` immediately after applying the action code, producing the authenticated session Complete Profile needs.

**Rationale**: After verification the account still has only its unusable random password (003 research D2), so no client-side credential path can sign the User in. Custom tokens are the Firebase-sanctioned bridge for exactly this case. Issuing them behind a server-side verified-status re-check keeps privileged logic where the Admin SDK lives (Constitution I/IX) and prevents minting sessions for unverified or already-completed accounts even if a stale oobCode replays. Tokens are short-lived (~1 h) and consumed within seconds.

**Alternatives considered**:
- *`signInWithEmailLink(email, link)`*: belongs to the passwordless flow's links, not verification oob links; also offers no server-side gating of completion state. Rejected.
- *Client-side session persistence trickery (persisting the pre-send `currentUser`)*: fragile across browsers/devices and unverifiable server-side. Rejected.
- *Returning an ID token from some other sign-in*: no other legitimate sign-in exists at this point without a usable password. Rejected.

## D3: Identity precedence when the landing arrives

**Decision**: On landing with `oobCode`, call `checkActionCode` first: its `data.email` identifies the account the link belongs to, and it classifies invalid/expired codes (`auth/invalid-action-code` → unrecoverable). That recovered identity takes precedence over any remembered typed email; the remembered value is a fallback only. If neither yields an identity, clear any stored handoff and treat the continuation as unrecoverable (spec Story 3).

**Rationale**: The code inside the link is authoritative about which account was just verified; remembered UI state can be stale (user typed address A, opened a newer email for address A′). Reading it before `applyActionCode` lets us classify bad links without side effects, matching the recovery story.

**Alternatives considered**:
- *Trust remembered email alone*: breaks cross-email and replayed-link scenarios; fails Story 3 scenario 1. Rejected.
- *Skip `checkActionCode`, apply blindly*: applies unknown codes before knowing what they are; worse failure surface. Rejected.

## D4: Verified-email handoff into Complete Profile

**Decision**: A feature-local `verifiedEmailSource` module provides a `VerifiedEmailSource` implementation backed by module-scoped memory: the detection flow stores the established identity (`setVerifiedEmail`) right after silent sign-in succeeds; Complete Profile reads it via its existing injected-source seam, whose default switches from the temporary static source (005 scaffolding) to the session-backed one. The handoff is cleared on successful completion and whenever continuation proves unrecoverable. Submitting without a handoff is blocked with the centralized "unavailable" message and routed back to `/screen/verify`.

**Rationale**: Reuses the injection point 005 built specifically for integration ("ready for future integration with minimal changes"), keeps identity out of route params (nothing sensitive in URLs/history), and makes the read-only email provably tied to the just-verified account. Memory-only lifetime matches the assumption that same-device immediate continuation is the primary path; the missing-handoff guard covers every other case with graceful recovery instead of silent misuse.

**Alternatives considered**:
- *Pass email via route params/query*: leaks identity into browser history and invites tampering. Rejected.
- *AsyncStorage/sessionStorage persistence*: adds storage surface + staleness bugs for no in-scope scenario (Story P3 routes failures back to verify instead). Rejected for v1.
- *Re-fetch identity server-side on Complete Profile mount*: duplicate round-trip when the detection flow already knows it. Rejected (Principle XII).

## D5: Detection state machine lives in one hook; no status polling

**Decision**: All landing/fallback classification lives in `features/auth/hooks/useVerificationDetection.ts` exposing `{ state: 'idle' | 'verified' | 'transientError' | 'unrecoverable', handleLandingParameters, reCheck }`. VerifyScreen consumes states to render the retry affordance and route on outcomes; navigation happens exactly once per verified outcome. No foreground AppState polling of `GET /registration-status` in v1 — `reCheck` exists solely as the manual/auto retry affordance on the Verify screen.

**Reason**: The spec's measurable journey is link-tap → form; polling adds timers, lifecycle edge cases, and extra requests that nothing in the spec requires (Principle XII). The hook keeps screens declarative and the state machine unit-testable.

**Alternatives considered**:
- *Foreground status checks via AppState*: useful for "opened app later" scenarios that are explicitly best-effort/out of v1 scope (spec Assumptions); complexity not justified now. Deferred.
- *Scatter logic in the screen component*: untestable and violates IV/XI preferences for hook-level behavior tests. Rejected.

## D6: Completion submission — reuse 005 unchanged

**Decision**: `profileCompletion.completeAccount` stays untouched: it already verifies the signed-in user's email matches the handoff, links `EmailAuthProvider.credential(email, chosenPassword)` as the permanent credential, and writes the Firestore `users/{uid}` profile (`fullName`, normalized phone → E.164, timestamps, `profileComplete: true`, role `user`). This feature only changes what feeds the screen (verified handoff) and adds the missing-handoff guard + success-time handoff clearing.

**Rationale**: "Details should store in Firebase" is already delivered by 005's tested flow; duplicating or modifying it would violate reuse-first (XII) and risk regression of a shipped slice. Success routing goes to Sign In per the existing behavior, matching the spec assumption.

**Alternatives considered**: none worth recording — reuse is mandated by Constitution XII.

## D7: Contract/type mirroring policy

**Decision**: Follow the established D6 pattern from feature 003: normative DTOs live in `server/src/types/http.ts`; client mirrors minimal read-only unions in `features/auth/types.ts` and `services/serviceResults.ts`. Error-code union extends once: `USER_NOT_FOUND | EMAIL_NOT_VERIFIED | ALREADY_COMPLETED` added to `ApiErrorCode`.

**Rationale**: Same trade-off 003 accepted — no shared-contract package/tooling exists yet; introducing one for two small DTOs is premature abstraction (XII). `contracts/http-api.md` remains the single normative reference both sides implement against.

**Alternatives considered**: shared types package — deferred until API surface grows (unchanged conclusion from 003 research D6).
