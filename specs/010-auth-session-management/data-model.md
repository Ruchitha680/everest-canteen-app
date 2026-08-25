# Data Model: Authentication Session Management

Feature: `specs/010-auth-session-management/spec.md` · Date: 2026-08-25

Client state model and the one server record extension. No database schema changes;
the Firestore `users/{uid}` documents are read-only for this feature.

## Entities

### AppAuthenticationState (client, in-memory — `SessionContext`)

The single source of truth published app-wide. Replaces today's minimal
`SessionValue` while preserving the members other features already consume.

| Field | Type | Meaning |
|-------|------|---------|
| `user` | `{ uid: string; email: string } \| null` | Signed-in identity handle from the auth-state listener |
| `role` | `'user' \| 'chef' \| null` | Role from the stored registration record (`users/{uid}.role`) via server profile endpoint; chef fallback via existing env derivation |
| `isLoading` | `boolean` | `true` from mount until first auth determination AND role retrieval settle |
| `isAuthenticated` | `boolean` | Derived: `user !== null && role !== null` |
| `sessionEndedReason` | `'expired' \| 'signedOut' \| null` | Presentation flag for the Sign-In notice (clarification Q2) |

Retained legacy members (existing consumers, unchanged call sites): `uid`
(derived getter), `setRole(role)` — still required for the simulated-chef fallback
path (research R3) where no platform event will fire; `getIdToken()` — used by the
API client today.

Removed: `clearRole()` (subsumed by `clearSession()`).

Validation rules:
- `role` values constrained by existing `Role` type + `isRole()` guard
  (`features/auth/types.ts`) — reused, not duplicated.
- Unknown/absent role in a fetched profile is treated as failure → error+retry path
  (FR-014), never as a guessed default.

### SessionEndReason lifecycle

| Transition | Set by | Value |
|------------|--------|-------|
| Authenticated → null without pending sign-out | listener callback | `'expired'` |
| Profile button handler before platform sign-out | sign-out flow | `'signedOut'` |
| Sign-In screen consumes notice once | sign-in route | resets to `null` on dismissal |
| Fresh start / restored session | listener | `null` |

### Member Role Record (server read model — unchanged documents)

Firestore collection `users`, document id = uid. Fields relevant here:
`uid: string`, `email: string`, `fullName: string`, `phoneNumber: string|null`,
`role: 'user'` (written at registration). **Read-only for this feature.** Chef has no
document by design.

### UserProfileRecord (server response type — extended)

Existing interface in `server/src/services/userProfileService.ts` gains:

| Field | Type | Source |
|-------|------|--------|
| `role` | `'user'` | Document's stored `role` field, passed through verbatim; omitted only if the field is absent (legacy docs), which clients treat as unknown-role failure |

No new entities, no migrations. See [contracts/api-users-profile.md](../contracts/api-users-profile.md).

## State transitions (startup & session)

```text
mount ──▶ isLoading=true ──▶ listener fires
             │                    │
             │        ┌───────────┴────────────┐
             │      user=null               user!=null
             │        │                        │ fetch users profile (email)
             │        ▼                        ├─ ok ──▶ role set ──▶ isLoading=false, isAuthenticated=true
             │   clear user/role          (loading continues)
             │   reason per R6                  └─ fail/unknown-role ──▶ restoreError state (FR-014)
             │        ▼                                │ retry ──▶ re-fetch
             │   isLoading=false                       └─ abandon ──▶ signed-out state
             │        ▼
             │   isAuthenticated=false ──▶ splash exits to /sign-in (+notice if 'expired')
             └──(authenticated)──▶ splash exits to /menu?role=<role>
```

Mid-use revocation follows the same authenticated → null edge reactively; the active
AuthGuard observes the context change and redirects without restart (FR-012).

Sign-out: handler sets reason `'signedOut'`, clears user/role eagerly, invokes
platform sign-out, navigates to `/sign-in`; the subsequent listener `null` event is
idempotent.

## Invariants

- At most one authority: UI never reads `getFirebaseAuth().currentUser` directly for
  gating decisions (only `firebase.ts` internals and `getIdToken` do).
- Protected content renders only when `isAuthenticated === true` (guard-enforced).
- No persisted client-side auth artifacts beyond the platform's own storage.
