# Data Model: Email Link Auto-Authentication to Profile Completion

**Feature**: 006-email-link-auto-auth | **Date**: 2026-08-23

Entities touched by this feature. Firebase Authentication and Firestore remain the only stores; no new database surfaces are introduced.

---

## Entity: Registration Session (transient, client-side)

The temporary authenticated state established silently after the verification link is applied. Not persisted anywhere — lives in the Firebase Auth session and one module-scoped variable for the handoff.

| Field | Type | Source | Lifetime |
|-------|------|--------|----------|
| verifiedEmail | string (trimmed) | `checkActionCode(...).data.email` or remembered pending email (link-recovered wins) | From successful silent sign-in until consumed |
| customToken | string (opaque) | Server `POST /registration-session` response | Seconds — used once by `signInWithCustomToken` |
| handoffStored | boolean flag | `setVerifiedEmail()` in `verifiedEmailSource` | Cleared on completion success, on unrecoverable outcome, or when found missing |

**Validation rules**: identity must be non-empty; empty identity at any point ⇒ unrecoverable outcome + handoff cleared.

## Entity: Verification Landing Parameters (input, ephemeral)

Query parameters Firebase appends to the continue URL when `handleCodeInApp: true`.

| Field | Type | Rules |
|-------|------|-------|
| mode | string (`'verifyEmail'` expected) | Presence signals a verification landing; absence means normal Verify-screen use |
| oobCode | string | Required to act on a landing; missing/blank ⇒ landing ignored |

## Entity: Registration Session Request/Response DTOs (server)

See `contracts/http-api.md` (normative). Request `{ email }`; success `{ token }`; typed error envelope with codes `INVALID_EMAIL`, `INVALID_DOMAIN`, `USER_NOT_FOUND`, `EMAIL_NOT_VERIFIED`, `ALREADY_COMPLETED`, `INTERNAL`.

## Entity: Profile Completion Record (existing, unchanged shape)

Firestore document `users/{uid}`, written by the existing 005 completion flow on Create Account:

| Field | Type | Notes |
|-------|------|-------|
| uid | string | Doc ID; from authenticated session |
| fullName | string | Trimmed user input |
| email | string | Lowercased verified email; must match signed-in user |
| phoneNumber | string | Digits normalized then stored E.164 |
| password credential | Auth provider record | `EmailAuthProvider.credential(email, chosenPassword)` linked before doc write |
| profileComplete | boolean `true` | Completion marker; server reads this to answer `ALREADY_COMPLETED` |
| role / status | `'user'` / `'active'` | Fixed defaults |
| createdAt / updatedAt | server timestamps | Set by `setDoc` |

**Server read rule added by this feature**: `registrationSessionService` loads this document (by uid) and answers `ALREADY_COMPLETED` when `profileComplete === true`, preventing token issuance for finished accounts.

## State machine: DetectionState

```text
            ┌────────────────────────────────────────────┐
            │                                            │
   idle ────┤ link lands (mode=verifyEmail&oobCode)      ├──► verified ──► (navigate once,
            │  ├─ code invalid/expired ──► unrecoverable │      to Complete Profile)
            │  ├─ no identifiable email ► unrecoverable  │
            │  ├─ sign-in transient failure ► transientError
            │  └─ success (+handoff stored) ──────────────┘
            │ reCheck / retry affordance:
            │  ├─ still unverified → idle (stay)
            │  ├─ check/session error → transientError
            │  └─ verified+session ok → verified (once)
            └── unrecoverable → route back to /screen/verify (once), clear handoff
```

Transitions are single-shot for terminal outcomes (`verified`, `unrecoverable`) — repeated triggers cannot navigate twice.
