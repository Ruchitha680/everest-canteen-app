# Contract: SessionContext (app authentication state)

Feature: `specs/010-auth-session-management/spec.md` · Date: 2026-08-25
Owner: `client/src/features/auth/context/SessionContext.tsx`
Consumers: route files in `client/app/`, `AuthGuard`, Login flow, Profile sign-out.

## Public value shape

```ts
interface SessionValue {
  user: { uid: string; email: string } | null;
  role: Role | null;                 // 'user' | 'chef'
  isLoading: boolean;
  isAuthenticated: boolean;          // user !== null && role !== null
  sessionEndedReason: 'expired' | 'signedOut' | null;

  // Retained existing members (call sites unchanged):
  uid: string | null;                // derived getter (platform current user)
  setRole: (role: Role) => void;     // simulated-chef fallback path only
  getIdToken: () => Promise<string | null>;

  // New / changed:
  clearSession: () => void;          // replaces clearRole(); eager local reset (FR-013)
  dismissSessionEndedNotice: () => void; // resets sessionEndedReason to null
}
```

`useSession()` keeps its current throw-outside-provider behavior.

## Behavioral contract

1. On mount, registers exactly one auth-state listener; `isLoading` is `true` until
   the first callback completes its follow-up work.
2. Callback with user: fetch profile (`GET /api/v1/users/profile?email=<email>`);
   on success with a valid role → set `user`, `role`, `isLoading=false`;
   on failure or unknown role → enter restore-error presentation state (surfaced via
   splash route per spec FR-014) while remaining "authenticated but unresolved".
3. Callback with null after a previous non-null user:
   - if a sign-out was locally initiated → `sessionEndedReason='signedOut'`
   - otherwise → `sessionEndedReason='expired'`
   - clears `user`/`role`, sets `isAuthenticated=false`, `isLoading=false`.
4. First callback with null (no prior user) → cleared state, no notice reason.
5. Listener changes propagate synchronously to all consumers on re-render — guards
   and redirects react without app restart.
6. `clearSession()` clears `user`/`role` immediately (stale-frame prevention); the
   platform listener event afterwards must be idempotent.
7. `setRole` exists solely for the simulated-chef fallback (research R3); production
   role truth always arrives via the profile fetch. It MUST NOT be called for
   Firebase-backed users.

## Compatibility notes

- Existing consumers of `role`, `uid`, `getIdToken` keep working unmodified.
- `clearRole()` is removed; its only call sites migrate to `clearSession()`.
- Manual `setRole` at sign-in completion is retired for real accounts; role now flows
  reactively from the listener (sign-in route simplifies accordingly).

## Testing surface

Behavior tests (RED first): initial loading flag; restored-user path with mocked
profile fetch; null-first-launch path; authenticated→null transition producing both
reason variants; eager clear on `clearSession`; notice dismissal reset.
