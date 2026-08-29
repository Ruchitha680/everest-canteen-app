# Data Model: Email Verification via Separate Tab with Return-to-Registration

**Feature**: 012-email-verification-tab | **Date**: 2026-08-28

This feature introduces **no new persisted data surfaces**. It adds one transient client‑side UI state (verification success screen) and reuses the existing email‑link registration data model. Entities below document what the flow touches and the new cross‑tab messaging contract.

---

## Entity: Verified Email Identity (existing, retained)

The user's email plus its confirmed‑verified status, persisted so TAB 1 can resume after verification across refresh (FR‑008/FR‑009).

| Field | Type | Source | Lifetime |
|-------|------|--------|----------|
| email | string (trimmed, lowercased) | remembered registration email / link‑recovered identity | From initial Verify send until account completion |
| verified | derived | server `GET /api/v1/auth/registration-status` → `emailVerified` | Set true after link applied |
| pendingRegistrationEmailKey | string | `everest.pendingRegistrationEmail` localStorage | Survives refresh; cleared on completion |

**Rules**: identity must be non‑empty; an already‑successfully‑verified email MUST NOT be re‑verified (FR‑009). Status persists because verification is derived server‑side from Firebase Auth `emailVerified` and the registration status endpoint, not from transient client memory.

## Entity: Registration Session (existing)

The authenticated state established silently when the verification link is applied (`establishRegistrationSession` → custom token → `signInWithCustomToken`).

| Field | Type | Source |
|-------|------|--------|
| uid | string | authenticated session |
| role | `'user'` (default) | `GET /api/v1/users/profile` on auth state change |
| status | `'active'` | `saveUserProfile` |

**Post‑registration navigation change (D4)**: this session is no longer signed out on completion; it is retained so the user reaches `/menu` with the `user` role.

## Entity: Profile Completion Record (existing, unchanged shape)

Firestore `users/{uid}` — written by the existing completion flow; unchanged by this feature.

## Entity: Cross‑Tab Verification Message (transient, new wiring)

Broadcast via the existing `BroadcastChannel` (`everest-auth-handoff`) when the TAB 2 landing succeeds, to trigger TAB 1 auto‑detection. Fire‑and‑forget; no storage.

| Field | Type | Meaning |
|-------|------|---------|
| type | `'verify-return'` | Signals the email link was activated in another tab |
| oobCode | string | The action code from the activated link (informational; TAB 1 re‑derives status) |

## State machine: TAB 1 verification detection (existing, extended trigger)

```text
        focus/visibility event
   TAB 1 idle ─────────────────────────► reCheck()
   TAB 1 idle ── BroadcastChannel 'verify-return' ──► reCheck()
   reCheck() ── status = verified + session ok ──► verified ──► navigate to Complete Profile (once)
   reCheck() ── status = unverified ──► idle (stay, wait)
   reCheck() ── transient failure ──► transientError (recheck affordance)
   reCheck() ── unrecoverable ──► route back to /screen/verify (once)
```

Pre‑existing single‑shot guards (`settledRef`, `inFlightRef`) ensure triggering `reCheck()` from multiple sources (poll, handoff event, focus) cannot navigate twice.
