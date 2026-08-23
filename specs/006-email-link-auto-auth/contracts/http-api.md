# HTTP & Landing Contracts: Email Link Auto-Authentication

**Feature**: 006-email-link-auto-auth | **Date**: 2026-08-23

Normative for `server/` implementation and the client's `features/auth/services/*`. The existing `GET /api/v1/auth/registration-status` (003) and resend endpoint are unchanged.

## POST /api/v1/auth/registration-session

Exchanges a **verified** organizational email for a one-use Firebase custom token, letting the client establish the registration session silently. Backed by `admin.auth().getUserByEmail()` + Firestore completion check + `auth().createCustomToken(uid)`.

**Request**

| Field | In | Type | Rules |
|-------|----|------|-------|
| email | JSON body | string | Required after trim; practical RFC-5322 format; domain (case-insensitive) must equal server-configured domain |

```json
{ "email": "alice@everest.engineering" }
```

**Responses**

`200 OK` — account verified and completable:

```json
{ "token": "<firebase-custom-token>" }
```

Body contains exactly the `token` key.

`400 Bad Request` — validation failed before lookup:

```json
{ "error": { "code": "INVALID_EMAIL", "message": "A valid email address is required." } }
{ "error": { "code": "INVALID_DOMAIN", "message": "Only Everest Engineering emails are accepted." } }
```

`404 Not Found`:

```json
{ "error": { "code": "USER_NOT_FOUND", "message": "No account exists for this email." } }
```

`409 Conflict`:

```json
{ "error": { "code": "EMAIL_NOT_VERIFIED", "message": "This email is not verified yet." } }
{ "error": { "code": "ALREADY_COMPLETED", "message": "This account has already completed registration." } }
```

`500 Internal Server Error` — Admin SDK/unexpected failure via existing errorHandler:

```json
{ "error": { "code": "INTERNAL", "message": "<human-readable>" } }
```

**Error-code union addition**: `ApiErrorCode += 'USER_NOT_FOUND' | 'EMAIL_NOT_VERIFIED' | 'ALREADY_COMPLETED'`.

**Client outcome mapping** (`requestRegistrationSession`):

| Response | Mapped result |
|----------|---------------|
| 200 with non-empty token string | `{ ok: true, token }` |
| 200 malformed body | `{ ok: false, kind: 'transient' }` |
| 404 or 409 | `{ ok: false, kind: 'unrecoverable' }` |
| other non-2xx / network throw | `{ ok: false, kind: 'transient' }` |

## Verification landing contract (deep link, not HTTP)

With ActionCodeSettings `{ url: EXPO_PUBLIC_VERIFICATION_CONTINUE_URL, handleCodeInApp: true }`, Firebase redirects the email link to:

```text
<continue-url>?mode=verifyEmail&oobCode=<code>
```

Default continue URL: `/screen/verify` on the web origin. The Verify screen MUST:

1. Forward `{ mode, oobCode }` to the detection hook exactly once per landing.
2. On `verified`: navigate to `/(auth)/complete-profile` exactly once.
3. On `unrecoverable`: show `strings.auth.registration.verifiedEmailUnavailable`, navigate to `/screen/verify` exactly once.
4. On `transientError`: show `strings.auth.registration.verificationCheckFailed` plus the `recheckStatus` affordance (`testID: verify-recheck`) wired to `reCheck()`.
5. Auto-invoke one `reCheck()` on arrival when no landing parameters are present and a link was previously sent this session.

## Client-side integration surface (not an HTTP contract)

| Call | Trigger | Success → | Failure handling |
|------|---------|-----------|------------------|
| `checkActionCode(auth, oobCode)` then `applyActionCode(auth, oobCode)` (`verificationSession.confirmVerificationCode`) | landing with `oobCode` | verified identity recovered; code consumed | `auth/invalid-action-code` → unrecoverable; other throws → transient |
| `signInWithCustomToken(auth, token)` (`establishRegistrationSession`) | server returned a token | authenticated session for Complete Profile | throw → `{ ok: false, kind: 'transient' }` |
| `linkWithCredential` + Firestore `setDoc` (existing `profileCompletion.completeAccount`) | Create Account press | permanent credential + profile stored → handoff cleared → route to Sign In | unchanged 005 error mapping; missing handoff blocks submit before any call |
