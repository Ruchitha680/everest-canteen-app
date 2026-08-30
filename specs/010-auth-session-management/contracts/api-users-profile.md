# Contract: GET /api/v1/users/profile — role field extension

Feature: `specs/010-auth-session-management/spec.md` · Date: 2026-08-25
Owner: `server/src/controllers/userProfileController.ts` +
`server/src/services/userProfileService.ts`
Consumers: client `SessionContext` (restore path), existing Profile screen (unchanged).

## Request (unchanged)

```http
GET /api/v1/users/profile?email=<encoded email>
```

- `email`: required, valid email format. No auth header today (existing behavior —
  out of scope to change per FR-017).

## Response

Success (`200`) — `user` object gains one field:

```jsonc
{
  "user": {
    "uid": "string",
    "email": "string",
    "fullName": "string",
    "phoneNumber": "string | null",
    "role": "user"            // NEW: stored registration role, passed through
  }
}
```

Rules:

- `role` mirrors the Firestore `users/{uid}.role` document field verbatim.
- If a legacy document lacks the field, `role` is **omitted** from the response
  (clients must treat absence as unknown-role → restore-error path, never guess).
- No other response fields, status codes, or error semantics change.
- Failure responses unchanged: `400 VALIDATION` for malformed email; existing error
  mapping otherwise.

## Server-side changes

- `UserProfileRecord`: add optional `role?: 'user'`.
- `getProfileByEmail`: include `data.role` when it is the known value.
- Controller: no logic change beyond passthrough.

## Testing surface

Server tests (RED first): profile read returns stored role; legacy doc without role
omits the field; existing tests keep passing unchanged.
