# Quickstart: Single Active Session

**Date**: 2026-08-26

## Overview

This feature restricts each user to one active login session. On login, if a session already exists, the user sees a conflict prompt with "Continue Here" (steal session) and "Go Back" (cancel login) options.

## Key Components

### Client (`client/src/features/auth/`)

| Component | File | Purpose |
|-----------|------|---------|
| `SessionConflictPrompt` | `components/SessionConflictPrompt/` | Modal shown when login conflict detected |
| `SessionInvalidatedNotice` | `components/SessionInvalidatedNotice/` | Notice shown when another tab invalidates this session |
| `useSessionConflict` | `hooks/useSessionConflict.ts` | Hook managing conflict detection + resolution flow |
| `useSessionTracker` | `hooks/useSessionTracker.ts` | Hook listening for cross-tab invalidation via `storage` events |
| `sessionService` | `services/sessionService.ts` | API calls to session endpoints |
| `SessionContext` | `context/SessionContext.tsx` | Modified to integrate invalidation detection |
| `authService` | `services/authService.ts` | Modified to call session check after Firebase sign-in |

### Server (`server/src/`)

| Component | File | Purpose |
|-----------|------|---------|
| `sessionModel` | `models/sessionModel.ts` | Firestore CRUD for `sessions` collection |
| `sessionService` | `services/sessionService.ts` | Business logic: check, invalidate, logout, status, heartbeat |
| `sessionController` | `controllers/sessionController.ts` | HTTP handlers for session endpoints |
| Routes | `routes/index.ts` | New session route group under `/api/v1/sessions/` |
| Types | `types/session.ts` | Shared session-related TypeScript types |

## Flow: Login with Conflict Detection

```
1. User enters credentials → LoginScreen
2. LoginScreen calls signIn(email, password) → authService
3. authService calls Firebase signInWithEmailAndPassword()
4. Firebase Auth succeeds → generate sessionId (UUID)
5. authService calls POST /api/v1/sessions/check { sessionId }
6. Server checks Firestore sessions/{uid}:
   a. If no doc or doc is invalidated → upsert new session → return { status: "registered" }
   b. If active doc exists → return { status: "conflict", existingSession: {...} }
7. If conflict:
   a. Show SessionConflictPrompt
   b. User chooses:
      - "Continue Here" → POST /sessions/invalidate { oldSessionId } → POST /sessions/check { newSessionId } → navigate to menu
      - "Go Back" → Firebase signOut() → return to sign-in screen
8. If no conflict → navigate to menu (existing flow)
```

## Flow: Cross-Tab Invalidation

```
1. Window A has active session
2. Window B logs in, selects "Continue Here"
3. Window B calls POST /sessions/invalidate → server marks session invalidated
4. Window B writes localStorage key: everest.sessionInvalidated.<uid> = { timestamp }
5. Window A's useSessionTracker listener fires on 'storage' event
6. Window A calls GET /api/v1/sessions/status
7. Server returns { status: "invalidated" }
8. Window A calls clearSession() → shows SessionInvalidatedNotice → redirects to sign-in
```

## Flow: Explicit Logout

```
1. User taps "Log Out" in profile
2. Client calls POST /api/v1/sessions/logout
3. Server deletes sessions/{uid} document
4. Client calls Firebase signOut()
5. Client clears local auth state
6. User can now log in fresh from any window without conflict
```

## New Firestore Collection

```
canteen database → sessions collection
  Document ID: {uid} (Firebase Auth user ID)
  Fields: sessionId, createdAt, lastActiveAt, invalidatedAt, deviceInfo, email
  TTL: auto-delete invalidated docs after 24h via Firestore TTL index on invalidatedAt
```

## Environment Variables

No new environment variables required. Uses existing:
- `EXPO_PUBLIC_API_BASE_URL` — API base URL for session endpoints
- Firebase config vars (already configured)

## Testing Strategy

- **Unit tests**: All new components, hooks, services, models, controllers
- **Integration tests**: Session endpoints via supertest (existing pattern)
- **TDD**: RED → GREEN → REFACTOR for every new file
- **Run tests**: `npm run test:client` and `npm run test:server`
