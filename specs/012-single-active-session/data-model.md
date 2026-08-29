# Data Model: Single Active Session

**Date**: 2026-08-26

## Entities

### Session

Represents the single active login session for a user. Stored in Firestore `sessions` collection (named `canteen` database). One document per user, keyed by Firebase Auth `uid`.

| Field | Type | Description |
|-------|------|-------------|
| `uid` | string (document ID) | Firebase Auth user ID — the document key |
| `sessionId` | string (UUID) | Unique identifier for this login session |
| `createdAt` | ISO 8601 timestamp | When this session was created |
| `lastActiveAt` | ISO 8601 timestamp | Last heartbeat timestamp; updated periodically |
| `invalidatedAt` | ISO 8601 timestamp \| null | When this session was invalidated; `null` if still active |
| `deviceInfo` | object \| null | Optional: `{ userAgent?: string, platform?: 'web' \| 'android' }` |
| `email` | string | User's email (denormalized for display/debugging) |

**Document path**: `sessions/{uid}`

### Session State Transitions

```
[No Session] ──login──→ [Active]
                           │
              ┌─────────────┼──────────────┐
              │             │              │
         logout()    Continue Here    invalidated
              │         (from other      (from other
              │          window)          window)
              ↓             ↓              ↓
         [Deleted]    [Invalidated]   [Invalidated]
                          │              │
                     (deleted by     (deleted by
                      TTL after 24h)  TTL after 24h)
```

**Active** → `invalidatedAt = null`
**Invalidated** → `invalidatedAt = <timestamp>`, document auto-deleted by Firestore TTL after 24 hours
**Logged Out** → Document deleted immediately

## Validation Rules

| Rule | Enforced By | Description |
|------|-------------|-------------|
| One session per user | Firestore document key (`uid`) | Only one document per `uid` can exist; upsert replaces |
| Session must belong to requesting user | Server controller | `req.uid` must match the session document's `uid` |
| Session must not be invalidated | Server service | Request rejected if `invalidatedAt !== null` |
| Session must exist | Server service | Request rejected if document missing |

## State Diagram: Login Flow

```
Client                          Server                    Firestore
  │                               │                         │
  ├─signIn(email, pw)────────────→│                         │
  │                               │                         │
  │←──Firebase Auth success───────│                         │
  │                               │                         │
  ├─POST /sessions/check─────────→│                         │
  │  { sessionId, deviceInfo }    ├─getSession(uid)────────→│
  │                               │←──session doc───────────│
  │                               │                         │
  │                    ┌──────────┴──────────┐              │
  │                    │ No active session?   │              │
  │                    │  YES: upsert new doc │              │
  │                    │  → write new doc────→│              │
  │                    │  RETURN { ok }       │              │
  │                    │                      │              │
  │                    │ Active session?      │              │
  │                    │  RETURN { conflict } │              │
  │                    └──────────┬──────────┘              │
  │←──{ ok } or { conflict }─────│                         │
  │                               │                         │
  │  [if conflict, show prompt]   │                         │
  │                               │                         │
  ├─POST /sessions/invalidate────→│                         │
  │  { oldSessionId }             ├─invalidateSession()────→│
  │                               │  (set invalidatedAt)    │
  │                               │                         │
  ├─POST /sessions/check (new)───→│  (register new session) │
  │                               ├─upsert new doc─────────→│
  │←──{ ok }──────────────────────│                         │
```
