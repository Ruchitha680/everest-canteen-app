# Data Model: Email Registration with Verification

**Feature**: 003-email-registration-verification | **Date**: 2026-08-22

Entities, DTOs, validation rules, and state transitions derived from [spec.md](./spec.md). Normative wire format for the status endpoint lives in [contracts/http-api.md](./contracts/http-api.md).

---

## Entities

### Registration Request (Firebase Auth user record)

The single persisted entity; owned by Firebase Authentication (external managed store — accessed only through `server/src/services/registrationService.ts` for reads and `client/src/features/auth/services/authService.ts` for creation).

| Field | Type | Notes |
|-------|------|-------|
| uid | string | Firebase-assigned immutable id |
| email | string | Normalized by Firebase to lowercase local part/domain |
| emailVerified | boolean | `false` until the User follows the verification link |
| passwordHash | string | Random unusable credential at creation (see research D2) — never exposed via API |
| createdAt / lastSignInTime | timestamps | Managed by Firebase; informational only |

**Identity & uniqueness rule**: exactly one Auth account per email address (enforced by Firebase; spec FR "one and only one registration per email"). No local duplicate is ever stored.

**Lifecycle / state transitions**

```text
   (absent)
      │  createUserWithEmailAndPassword + random password
      ▼
PendingVerification ──(User clicks emailed link)──► Registered
  emailVerified=false                               emailVerified=true
      │                                                │
      └─ repeat submissions → informational "already sent"  └─ repeat submissions → "already registered"
         (FR-015: no additional email sent)                  (FR-014: no new account, no send)
```

PendingVerification has no server-side expiry in this feature; the emailed link expires per Firebase defaults (spec Assumptions). Deletion/cleanup is out of scope.

### Verification Message

The email Firebase delivers. Not modeled locally beyond `actionCodeSettings`:

| Field | Source | Value |
|-------|--------|-------|
| url (continue URL) | `EXPO_PUBLIC_VERIFICATION_CONTINUE_URL` env var | Where the link lands after handling; completion screen is out of scope |
| handleCodeInApp | constant | `false` (web/Android default flow) |

Single-use link, targets exactly one Registration Request, expires per platform default.

## Client-Side Types (`client/src/features/auth/types.ts`)

```ts
type RegistrationStatus = 'unknown' | 'pending' | 'registered';

type SubmitState =
  | 'idle'              // editable input, Verify enabled
  | 'checkingStatus'    // status endpoint in flight; Verify disabled
  | 'sending';          // creating account + sending email; Verify disabled
  // terminal states render messages; Verify stays disabled ONLY after 'sent'
// 'sent'            – success confirmation (FR-011/FR-021: button disabled, no resend)
// 'alreadySent'     – pending email resubmitted (FR-015: no send)
// 'alreadyRegistered'– verified email resubmitted (FR-014)
// 'error'           – retryable failure (FR-013); Verify re-enabled
```

Validation result type carries one of the string keys below so components never hold literals.

## Server-Side Types (`server/src/types/http.ts`)

```ts
interface RegistrationStatusResponse { status: RegistrationStatus }  // unknown | pending | registered
// ApiErrorCode union extends with:
//   'INVALID_EMAIL'    – missing/malformed email query param (400)
//   'INVALID_DOMAIN'   – domain ≠ configured EVEREST_EMAIL_DOMAIN (400)
```

Deliberate small mirror of the response interface exists on the client (research D6); this document + contracts are the normative source.

## Validation Rules (executed in order, client-side `features/auth/utils/validation.ts`; domain subset repeated server-side before lookup)

1. **Trim** leading/trailing whitespace first (FR-009).
2. **Required**: empty after trim → `required` message key (FR-004).
3. **Format**: RFC-5322-practical regex (local@domain.tld) → `invalidFormat` (FR-005). Reuses any existing shared validator if present (FR-018 — none exists yet; validator is written feature-local but dependency-free so it can promote later).
4. **Domain allow-list**: substring after final `@` compared **case-insensitively** to configured domain → `wrongDomain` (FR-006, FR-008). Domain value injected from env (FR-007).

Server repeats steps 1–4 (domain from its own env) and answers 400 without touching Firebase Admin on failure.

## UI String Inventory (`client/src/constants/strings.json` → new `register` section)

| Key | Purpose |
|-----|---------|
| register.title | Screen heading |
| register.emailLabel | Input label / placeholder |
| register.verifyButton | Button label ("Verify") |
| register.sending | Loading label while send in flight |
| register.sentTitle | Post-send heading (confirmation) |
| register.sentSpamNotice | "check your inbox/spam folder" guidance (FR-011) |
| register.sentRecheckNotice | "re-check the address you entered" guidance (FR-011) |
| register.errorRequired | Empty-field validation (FR-004) |
| register.errorInvalidFormat | Malformed email (FR-005) |
| register.errorWrongDomain | Non-Everest domain (FR-006) |
| register.alreadyRegistered | Verified-account notice (FR-014) |
| register.alreadySent | Pending-email notice (FR-015) |
| register.errorSendFailed | Send/network failure + retry hint (FR-013) |

All colors/fonts/sizes come from theme modules (light/dark palettes in `colors.ts` selected via `useThemeColors`) — no literal style values in components.
