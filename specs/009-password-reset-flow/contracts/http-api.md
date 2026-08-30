# Contracts: Password Reset Flow

Feature: `specs/009-password-reset-flow` · Date: 2026-08-24

This feature adds **zero new HTTP endpoints**. The server surface is one reused
endpoint; the remaining contracts are the emailed-link landing parameters and
the Firebase Auth SDK call surface the client consumes.

## 1. Reused HTTP endpoint — account eligibility lookup

`GET /api/v1/auth/registration-status?email=<address>`

Unchanged from spec `003-email-registration-verification`; consumed here by the
new client wrapper `fetchResetEligibility()` to make FR-008's "no account
exists" deterministic (research D2).

### Request

| Param | In | Type | Constraints |
|-------|----|------|-------------|
| email | query | string | Required after trim; practical RFC-5322 format; domain (case-insensitive) must equal server-configured `EVEREST_EMAIL_DOMAIN` |

### Responses

| Status | Body | Meaning for this feature |
|--------|------|--------------------------|
| 200 | `{ "status": "registered" }` | Account exists, profile complete → proceed to send |
| 200 | `{ "status": "pending" }` | Account exists, profile incomplete → proceed to send (research D3) |
| 200 | `{ "status": "unknown" }` | No account → render no-account message, send nothing |
| 400 | `{ "error": { "code": "INVALID_EMAIL", … } }` | Malformed input → treated as transient by caller (local validation should already have caught it) |
| 400 | `{ "error": { "code": "INVALID_DOMAIN", … } }` | Foreign domain → treated as transient (client-side domain gate runs first) |
| 500 | error envelope | Transient → retryable message |
| network failure | — | Transient → retryable message |

Client mapping (`services/registrationApi.ts`, new export only):

```ts
function fetchResetEligibility(email: string):
  Promise<'pending' | 'registered' | 'unknown' | 'error'>;
// 'unknown' and any non-OK/throw ⇒ per table above; existing
// checkRegistrationStatus() remains untouched.
```

## 2. Emailed reset link — landing parameter contract

The reset email is requested with ActionCodeSettings:

```ts
{ url: EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL, handleCodeInApp: true }
```

The platform appends its action parameters, landing at the configured URL:

| Parameter | Required | Values |
|-----------|----------|--------|
| mode | yes | `resetPassword` (any other value, or absence, ⇒ invalid-link state) |
| oobCode | yes | Platform single-use code; absent ⇒ invalid-link state |
| (others: apiKey, continueUrl, lang) | ignored | Not consumed by this screen |

**Landing target**: `/screen/reset-password` (wrapper `client/app/screen/reset-password.tsx`),
mirroring the `/screen/verify` pattern from `006-email-link-auto-auth`.

**Environment configuration** (public values, never secrets):

| Variable | Example | Purpose |
|----------|---------|---------|
| `EXPO_PUBLIC_PASSWORD_RESET_CONTINUE_URL` | `http://localhost:8081/screen/reset-password` | Continue URL embedded in the reset email; must be a Firebase authorized domain in deployed environments |
| `EXPO_PUBLIC_USER_DOMAIN` | `everest.engineering` | Existing client-side domain gate (reused unchanged) |
| `EXPO_PUBLIC_API_BASE_URL` | `http://localhost:3000` | Existing base URL for the eligibility lookup (reused unchanged) |

## 3. Firebase Auth SDK surface (client-side calls)

| Call | Input | Success | Failure signals mapped by this feature |
|------|-------|---------|----------------------------------------|
| `sendPasswordResetEmail(auth, email, actionCodeSettings)` | trimmed Everest email after eligibility = pending/registered | Confirmation state (exactly one email per accepted submission) | `auth/user-not-found` → no-account (race fallback); everything else → transient |
| `confirmPasswordReset(auth, oobCode, newPassword)` | landing oobCode + policy-compliant password | Credential replaced; all refresh tokens revoked by platform (FR-020) | `auth/invalid-action-code` → expired/consumed link guidance; everything else → transient |

No other SDK functions are introduced; `getFirebaseAuth()` from
`services/firebase/firebase.ts` is reused unchanged.

## 4. UI contract summary

Screens under test (behavior contracts exercised in RED-first jest tests):

| Screen / route | Entry | Exit states |
|----------------|-------|-------------|
| Sign In (`app/sign-in.tsx`) | — | New forgot row navigates to `/forgot-password` |
| Forgot Password (`app/forgot-password.tsx`) | Sign In row | Confirmed sent-state persists (no auto-nav); Back-to-sign-in affordance |
| Reset Password (`app/screen/reset-password.tsx`) | Emailed link landing | Invalid-link guidance → `/forgot-password`; success state → `/sign-in` via explicit tap |

Reused presentation components: `TextInputField`, `PasswordInputField`,
`AppButton`; theme tokens via `createStyles(theme, …)` factories; light + dark
parity on every state listed above.
