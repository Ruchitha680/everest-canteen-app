# Data Model: Password Reset Flow

Feature: `specs/009-password-reset-flow` · Date: 2026-08-24

No database schema changes. All persistence is Firebase Authentication-managed;
client-side models are ephemeral screen state and typed result unions.

## Entities

### Registered User Account (existing, read/reset only)

| Aspect | Value |
|--------|-------|
| Identity | Verified Everest Engineering email (`…@everest.engineering`, case-insensitive domain) |
| Credential | Password satisfying the policy below; replaceable via reset |
| Lifecycle states touched | `registered` (profile complete), `pending` (Auth record exists, profile incomplete — both eligible per research D3); `unknown` = no record |
| Firestore profile | Untouched by this feature |

### Password Reset Request (ephemeral, client-side)

| Field | Type / Values | Notes |
|-------|---------------|-------|
| email | string (trimmed; domain case-insensitive) | The submitted address; never logged |
| state | `'idle' \| 'sending' \| 'sent' \| 'failed'` | Hook `useForgotPassword` |
| failureKind | `'noAccount' \| 'transient'` (set when `state === 'failed'`) | Drives which message renders |

Not persisted anywhere; dies with the screen. Duplicate-submission guard is a ref flag while `sending` (FR-010).

### Reset Entitlement (platform-managed out-of-band code)

| Aspect | Value |
|--------|-------|
| Carrier | Emailed link query: `mode=resetPassword&oobCode=<code>` |
| Validity | Single use; time-limited by the platform (fixed window, not configurable by this app); one entitlement per sent email, newest usable independently until consumed/expired |
| Consumption | `confirmPasswordReset(auth, oobCode, newPassword)` — atomically applies credential + burns code |
| Failure surface | Invalid/missing/expired/consumed → `auth/invalid-action-code` or absent landing params |

Client-side landing classification (hook input): `'validLanding' | 'invalidLink'`.

### New Credential (write-only, in-memory only)

| Rule | Check (shared constants from `registrationValidation.ts`) |
|------|------------------------------------------------------------|
| Length | `value.length > 8` (minimum 9 characters) — FR-012 "more than 8" |
| Uppercase | `/[A-Z]/` present |
| Special character | `/[\p{P}\p{S}]/u` present |
| Confirmation | Exact string equality with password |

Never persisted client-side beyond the in-flight form state; passed once to the SDK call; never logged.

## Validation Rules (execution order)

Forgot Password submit (`useForgotPassword.submit`):

1. **Trim** whitespace → empty ⇒ inline `emailRequired`; stop.
2. **Format** practical RFC-5322 (`local@domain.tld`) ⇒ fail: `emailInvalid`; stop.
3. **Domain** case-insensitive equality with `EXPO_PUBLIC_USER_DOMAIN` (reused `validateEverestEmail`) ⇒ fail: `everestOnly`; stop. No network call, nothing sent for steps 1–3 (spec SC-003).
4. **Eligibility lookup** `fetchResetEligibility(email)` →
   - `'unknown'` ⇒ `noAccount` message; no email dispatched (FR-008).
   - `'error'` ⇒ transient retryable message (FR-009).
   - `'pending' | 'registered'` ⇒ proceed to step 5.
5. **Send** `sendPasswordResetEmail(…, { url, handleCodeInApp: true })` → resolve ⇒ persistent sent-state (FR-007/FR-019); `auth/user-not-found` ⇒ `noAccount`; other rejection ⇒ transient.

Reset Password submit (`useNewPasswordForm.submit`, requires valid oobCode):

1. **Per-rule password check** first violated rule wins: required → tooShort → missingUppercase → missingSpecial (FR-012).
2. **Confirm check**: required → mismatch (FR-013).
3. Any violation ⇒ render messages; SDK not called; nothing updated.
4. **Apply** `confirmPasswordReset(oobCode, password)` → resolve ⇒ success state (FR-014/FR-017); `auth/invalid-action-code` ⇒ invalid-link guidance + path to request fresh (FR-015); other ⇒ transient retryable, old credential intact (FR-016).

## State Machines

```
useForgotPassword:  idle ──submit──▶ sending ──resolve──▶ sent (terminal for session)
                                      │  ▲
                                      └──┴─reject─▶ failed(noAccount | transient) ──retry submit──▶ sending

useNewPasswordForm: invalidLink (bad/absent landing params)
                        │
                        ▼ user follows "request fresh" → router to /forgot-password
                    idle ──submit(valid)──▶ updating ──resolve──▶ success ──user tap──▶ /sign-in
                                                │
                                                └─reject─▶ linkInvalid(auth/invalid-action-code → same recovery as invalidLink)
                                                        └▶ failed(transient) ──retry──▶ updating
```

## Typed Unions added to `features/auth/types.ts`

```ts
export type ForgotPasswordFailureKind = 'noAccount' | 'transient';
export type ForgotPasswordState =
  | { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' }
  | { kind: 'failed'; reason: ForgotPasswordFailureKind };

export type NewPasswordRuleKey =
  | 'passwordRequired' | 'passwordTooShort'
  | 'passwordMissingUppercase' | 'passwordMissingSpecial';

export type ResetEligibility = 'pending' | 'registered' | 'unknown' | 'error';
export type ResetSubmitFailureKind = 'linkInvalid' | 'transient';
export type ResetScreenState =
  | { kind: 'form' } | { kind: 'updating' }
  | { kind: 'success' } | { kind: 'failed'; reason: ResetSubmitFailureKind };
```

## Strings inventory (`auth.passwordReset` namespace)

| Key | Consumed by | Purpose |
|-----|-------------|---------|
| backToSignIn | Forgot | Return affordance (confirmed state, FR-019) |
| forgotTitle / forgotSubtitle | Forgot | Header copy |
| emailLabel / emailPlaceholder | Forgot | Reused field labels |
| sendRequest / sendingRequest | Forgot | Submit button states |
| emailRequired / emailInvalid / everestOnly | Forgot | Steps 1–3 inline messages |
| noAccount | Forgot | FR-008 message |
| requestFailed | Forgot | Transient retryable message |
| sentTitle / sentBody | Forgot | Persistent confirmation incl. inbox+spam guidance |
| resetTitle / resetSubtitle | Reset | Header copy |
| newPasswordLabel / confirmPasswordLabel | Reset | Field labels |
| updatePassword / updatingPassword | Reset | Submit button states |
| passwordRequired / passwordTooShort / passwordMissingUppercase / passwordMissingSpecial | Reset | Per-rule messages (FR-012) |
| confirmRequired / passwordsDoNotMatch | Reset | Confirm-field messages (FR-013) |
| linkInvalid / requestFreshLink | Reset | FR-015 guidance + affordance |
| updateFailed | Reset | Transient retryable message |
| resetSuccessTitle / resetSuccessBody / backToSignInAfterReset | Reset | Success confirmation + explicit return (FR-017) |

Plus on `auth`: `forgotPrompt` ("Forgot your password?"), `forgotAction` ("Reset it here") for the LoginScreen row.
