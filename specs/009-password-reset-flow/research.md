# Research: Password Reset Flow

Feature: `specs/009-password-reset-flow` · Date: 2026-08-24

All Technical Context unknowns were resolvable from the existing codebase and the
platform's documented behavior — no NEEDS CLARIFICATION items remain.

## D1: Reset email is sent directly by the Firebase Web SDK from the client feature service — no server proxy

**Decision**: `passwordResetService.ts` calls `sendPasswordResetEmail(getFirebaseAuth(), email, actionCodeSettings)` and later `confirmPasswordReset(getFirebaseAuth(), oobCode, newPassword)` from `firebase/auth`. The Express server gains no endpoints for this feature.

**Rationale**: Both operations are unprivileged Web-SDK capabilities designed for direct client use — unlike custom-token minting or Admin lookups, they require no service-account authority and expose no secret. The codebase precedent (`signInWithEmailAndPassword` in `features/auth/services/authService.ts`, `applyActionCode`/`sendEmailVerification` in `verificationSession.ts`) already treats Auth SDK calls as client-side feature-service concerns. A server proxy would add a privileged endpoint whose only job is to forward two public SDK calls — complexity without a security gain (Constitution XII).

**Alternatives considered**:
- *Server endpoint proxying `admin.auth().generatePasswordResetLink`*: rejected — needs new route/controller/service + email dispatch infrastructure on the server; duplicates what the platform already delivers out-of-band; violates simplicity.
- *Reusing `resend-verification` style endpoints*: wrong semantics entirely (that flow issues temp passwords through its own channel); mixing channels muddies auditability of both.

## D2: "No account exists" is determined by a server-assisted pre-check against the existing registration-status endpoint, not by relying on SDK error codes

**Decision**: Before sending, `fetchResetEligibility(email)` (new function in `services/registrationApi.ts`) calls the existing `GET /api/v1/auth/registration-status?email=…` and maps `{ status }` → `'registered' | 'pending' | 'unknown' | 'error'`. Only `unknown` produces the spec's no-account message; `pending`/`registered` proceed to `sendPasswordResetEmail`; `error` (400/network/500) is treated as transient. If the subsequent send still throws `auth/user-not-found` (race: account deleted between check and send), it maps to the same no-account outcome.

**Rationale**: FR-008 requires a deterministic "no account exists" message. Modern Firebase projects have email-enumeration protection enabled by default, under which `sendPasswordResetEmail` **succeeds silently for unknown addresses** — making user-not-found detection unreliable and risking a false confirmation (violating acceptance scenario US3-2). The status endpoint answers authoritatively via `admin.auth().getUserByEmail()`, is domain-gated server-side (foreign domains get 400 before any lookup), is already deployed and contract-tested, and keeps existence determination privileged per Constitution I. The client wrapper collapses `pending` into `unverified` today, hence the separate mapping function rather than mutating the shared one used by verification detection (no unrelated behavior change).

**Alternatives considered**:
- *Rely solely on `auth/user-not-found`*: rejected — silently wrong when enumeration protection is on; acceptance tests would pass locally and fail against hardened projects.
- *New dedicated reset-eligibility endpoint*: rejected — duplicates an existing, tested capability; Constitution IX favors reuse.
- *Client-side Firestore lookup*: rejected — violates separation (Principle I) and leaks storage structure.

## D3: Pending (unverified) accounts are eligible to receive a reset email

**Decision**: Eligibility = any existing Authentication record (`pending` or `registered`). Only a nonexistent record yields "no account exists".

**Rationale**: The reset link itself proves control of the inbox — completing it is at least as strong as email verification. Registration deliberately creates accounts with unusable random passwords; a User who lost that moment can use reset as the recovery path instead of being told their account "doesn't exist". Restricting to fully-registered accounts would strand exactly the users most likely to need recovery, for no security benefit (the credential change still requires clicking an emailed single-use link).

**Alternatives considered**:
- *Pending → show "no account exists"*: rejected — factually false messaging and a dead end for mid-registration users.
- *Pending → redirect into the 006 verification flow*: rejected — cross-flow navigation creep; out of scope for this spec.

## D4: The emailed link lands back in the app (`handleCodeInApp: true`) at a new `/screen/reset-password` route

**Decision**: ActionCodeSettings = `{ url: EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL, handleCodeInApp: true }`; the continue URL points at the new routing-only wrapper `app/screen/reset-password.tsx`. The screen reads `mode=resetPassword&oobCode=…` landing parameters; missing/non-`resetPassword` mode or absent oobCode renders the invalid-link guidance (FR-015) with an affordance back to Forgot Password.

**Rationale**: Mirrors the proven 006 pattern (`app/screen/verify.tsx` wrapper, `useLocalSearchParams`, oobCode application) so both email-driven flows behave identically across Android deep links and Web authorized-domain redirects, and lets the new-password UI be a first-class themed in-app screen — which the spec's reuse requirements presuppose (spec Assumptions). The URL is public configuration (env), never a secret.

**Alternatives considered**:
- *Firebase-hosted reset web page* (default `handleCodeInApp: false`): rejected — abandons in-app reuse components, central strings, and theme parity requirements; splits the journey out of the app.
- *Reuse `/screen/verify` with a mode branch*: rejected — couples unrelated flows in one screen; VerifyScreen is already at its complexity budget.

## D5: Granular per-rule password validators are added beside the existing generic validator, which stays untouched

**Decision**: New exports in `features/auth/utils/registrationValidation.ts`: `validateNewPassword(value)` returning the FIRST violated rule key (`'passwordRequired' | 'passwordTooShort' | 'passwordMissingUppercase' | 'passwordMissingSpecial'`) or null, and `validateNewPasswordPair(password, confirm)` adding `'confirmRequired' | 'passwordsDoNotMatch'`. Existing `validatePassword` / `validateRegistration` remain byte-for-byte unchanged for Complete Profile.

**Rationale**: FR-012 demands each violated rule produce its OWN specific inline message; the existing validator intentionally returns one generic message (`registration.passwordInvalid`) for the registration form. Changing it would alter an unrelated shipped screen's behavior (Constitution XII prohibits unrelated refactoring) while under-delivering messages there anyway. Rule constants (length > 8 i.e. min 9, `[A-Z]`, `[\p{P}\p{S}]`) are reused from the same module so policy cannot drift between flows. Strings live under the new `auth.passwordReset` namespace.

**Alternatives considered**:
- *Return ALL violated rules as a list*: rejected — inline field errors render one primary message per field here; first-violation ordering (length → uppercase → special) is deterministic and testable, matching how `useRegistrationForm` surfaces errors.
- *Generalize the shared validator with a mode flag*: rejected — mode flags complicate the shared API for a single consumer; composition over configuration.

## D6: After a successful update, success is confirmed on the Reset Password screen and Sign In is reached by explicit user action; sign-out-everywhere is delegated to the platform's refresh-token revocation

**Decision**: On `confirmPasswordReset` success the screen swaps to a success state (confirmation copy + "Back to sign in" affordance → `router.replace('/sign-in')`); no automatic navigation timer. Session revocation relies on Firebase's documented behavior: password reset/change revokes all of the account's refresh tokens, so every pre-existing session dies at its next token exchange (FR-020 satisfied without new server machinery).

**Rationale**: Consistent with clarify-session Q1 (user-controlled navigation beats auto-redirect; guidance stays readable until dismissed) and avoids racing the user off a success screen before they read it. Platform-side revocation makes FR-020 free — implementing our own global-signout would require an Admin-SDK endpoint plus token-version bookkeeping the platform already performs. Quickstart step 10 verifies the revocation empirically (second browser signed in before reset must be signed out after).

**Alternatives considered**:
- *Auto-replace to Sign In after N seconds*: rejected — non-deterministic timing in tests, disorienting in practice; contradicts the clarification recorded for the sibling screen.
- *Server-enforced `revokeRefreshTokens(uid)` call after confirm*: rejected — redundant with platform behavior; adds a privileged endpoint and an auth requirement to invoke it (the resetting user has no ID token yet).

## D7: All new copy lives under a new `auth.passwordReset` strings namespace; exact-duplicate values reuse existing keys where coupling is acceptable

**Decision**: `strings.json` gains `auth.forgotPrompt` ("Forgot your password?") + `auth.forgotAction` ("Reset it here") on the login object, and an `auth.passwordReset` section holding both screens' titles/subtitles/labels/buttons/error keys. Field-level validation copy that is byte-identical to existing keys (`emailRequired`, `emailInvalid`, `passwordsDoNotMatch`) is redeclared inside `auth.passwordReset` rather than imported across namespaces.

**Rationale**: Constitution VII requires single-sourced centralized strings. Cross-screen imports (`strings.auth.registration.*` consumed by reset screens) would couple two flows' copy so a registration wording tweak silently changes reset-screen text — a hidden dependency worse than deliberate duplication of three short literals. Screen-scoped namespaces keep each flow's copy independently editable, matching how `auth.registration` was scoped away from `auth.errors`.

**Alternatives considered**:
- *Import `registration.emailRequired` etc. directly*: rejected above.
- *One flat `auth.reset.errors` map keyed like `ValidationError`*: rejected — conflates synchronous field validation with async outcome messaging that render in different places.

## Error-code mapping reference (consolidated)

| Source | Signal | Outcome |
|--------|--------|---------|
| Local validation (reused) | required / format / domain | Inline field message; nothing sent |
| Status endpoint | `unknown` | `noAccount` message; no email dispatched |
| Status endpoint | `error` (400/5xx/network) | Transient retryable message |
| `sendPasswordResetEmail` | resolves | Sent-confirmation persistent state |
| `sendPasswordResetEmail` | `auth/user-not-found` | `noAccount` message (race fallback) |
| `sendPasswordResetEmail` | other (`network-request-failed`, …) | Transient retryable message |
| Landing params | missing mode/oobCode, mode ≠ resetPassword | Invalid-link guidance + path to request fresh |
| `confirmPasswordReset` | `auth/invalid-action-code` | Expired/consumed-link guidance + path to request fresh |
| `confirmPasswordReset` | other | Transient retryable message; old credential intact |
| `confirmPasswordReset` | resolves | Success state → Back to sign in |
