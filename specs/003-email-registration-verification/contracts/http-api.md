# HTTP API Contract: Registration Status

**Feature**: 003-email-registration-verification | **Date**: 2026-08-22

The one new interface this feature exposes. Existing `/api/status` is unchanged (see 002 contracts). Normative for both `server/` implementation and `client/src/features/auth/services/registrationApi.ts`.

## GET /api/v1/auth/registration-status

Answers whether an email can start registration, and if not, which message applies. Backed by `admin.auth().getUserByEmail()`; no data about arbitrary domains leaks (domain gate runs first).

**Request**

| Param | In | Type | Rules |
|-------|----|------|-------|
| email | query | string | Required after trim; practical RFC-5322 format; domain (case-insensitive) must equal server-configured `EVEREST_EMAIL_DOMAIN` |

**Responses**

`200 OK` — lookup performed:

```json
{ "status": "unknown" }      // no Auth account for this email → client proceeds to create + send
{ "status": "pending" }      // account exists, emailVerified=false → client shows "already sent", sends nothing
{ "status": "registered" }   // account exists, emailVerified=true  → client shows "already registered"
```

`400 Bad Request` — validation failed before lookup (`ApiErrorResponse` envelope):

```json
{ "error": { "code": "INVALID_EMAIL", "message": "<human-readable>" } }
{ "error": { "code": "INVALID_DOMAIN", "message": "<human-readable>" } }
```

`500 Internal Server Error` — Admin SDK/unexpected failure:

```json
{ "error": { "code": "INTERNAL", "message": "<human-readable>" } }
```

**Error-code union addition**: `ApiErrorCode = 'NOT_FOUND' | 'INTERNAL' | 'INVALID_EMAIL' | 'INVALID_DOMAIN'`.

**Client handling**: any non-200 during status check maps to the retryable `errorSendFailed` path (FR-013) — the endpoint never produces user-specific copy; strings come from `strings.json`.

## Client-side integration surface (not an HTTP contract)

Firebase JS SDK calls made directly by `features/auth/services/authService.ts`, listed here because they are external interfaces of this slice:

| Call | Trigger | Success → | Notable failure codes |
|------|---------|-----------|----------------------|
| `createUserWithEmailAndPassword(auth, email, <random>)` | status was `unknown` | Auth user created (`emailVerified:false`) → immediately send verification | `auth/email-already-in-use` (race → treat as pending: re-run status check), `auth/network-request-failed`, `auth/too-many-requests` |
| `sendEmailVerification(user, { url: EXPO_PUBLIC_VERIFICATION_CONTINUE_URL, handleCodeInApp: false })` | account created | Firebase delivers verification email → UI `sent` state (FR-021 disables Verify) | same network/rate-limit codes |

Random password generation uses Web Crypto (`crypto.getRandomValues`), in-memory only (research D2).
