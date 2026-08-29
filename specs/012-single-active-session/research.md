# Research: Single Active Session

**Date**: 2026-08-26

## R1: How to Track Active Sessions Per User

**Decision**: Store a `sessions` collection in Firestore (named `canteen` database). Each document is keyed by `uid` and contains the active session's metadata (sessionId, createdAt, lastActiveAt, invalidatedAt, deviceInfo).

**Rationale**: Firestore is already the project's datastore and the server already uses `getCanteenFirestore()`. A single document per user enforces the one-active-session constraint at the data level — writing a new session document atomically replaces any previous one. No additional infrastructure (Redis, Memcached) needed.

**Alternatives considered**:

- *Firebase Realtime Database*: Rejected — project already uses Firestore; adding Realtime DB increases operational complexity for no benefit.
- *In-memory server state*: Rejected — stateless server scaling impossible; session state lost on restart.
- *localStorage-only tracking*: Rejected — client-side only cannot enforce server-side; easily bypassed.
- *Firebase custom claims on token*: Rejected — tokens are immutable after issuance; cannot update claims mid-session to invalidate.

## R2: How to Detect Session Conflicts During Login

**Decision**: After Firebase Auth `signInWithEmailAndPassword()` succeeds, call a server endpoint `POST /api/v1/sessions/check` with the new session ID. The server checks if an active session document already exists for the user's `uid`. If so, returns `conflict` with the existing session's metadata. If not, registers the new session and returns `ok`.

**Rationale**: The conflict check must happen server-side to be authoritative. The client cannot trust local state alone. Checking *after* Firebase sign-in (not before) ensures we have a valid auth token to identify the user.

**Alternatives considered**:

- *Check before sign-in*: Rejected — we don't know the user's identity until Firebase Auth succeeds.
- *Use Firebase Auth token revocation*: Rejected — Firebase doesn't support real-time token revocation; tokens are valid until expiry.
- *Check on every request instead of at login*: Rejected — FR-002 requires detection at login time; per-request checks add latency and don't prevent the initial duplicate session creation.

## R3: How to Propagate Session Invalidation Across Tabs

**Decision**: Use `localStorage` + the browser `storage` event (the established codebase pattern). When a session is invalidated, write a sentinel key `everest.sessionInvalidated.<uid>` to localStorage with a timestamp. Other tabs listen via `window.addEventListener('storage', ...)` and detect the change.

**Rationale**: The codebase already implements this exact pattern in `menuStorage.ts`, `canteenStatusStorage.ts`, and `userOrdersStorage.ts`. It's proven, platform-gated with `Platform.OS === 'web'`, and works across all major browsers. No new dependencies needed.

**Alternatives considered**:

- *BroadcastChannel API*: Rejected — not supported in all target browsers (Safari < 15.4); codebase has zero existing usage; `storage` event is simpler and proven.
- *WebSocket/SSE push*: Rejected — requires server infrastructure changes; overkill for same-user cross-tab communication.
- *Polling server on interval*: Works as fallback but adds unnecessary load; `storage` event is immediate.
- *IndexedDB-based pub/sub*: Rejected — over-engineered for a simple signal mechanism.

## R4: How to Prevent Invalidated Sessions from Making Requests

**Decision**: Add a `requireSession` middleware (or inline check in `requireAuth`) that, after verifying the Firebase token, checks the Firestore session document to confirm it hasn't been invalidated. If the session is marked invalid (or missing), reject the request with 401.

**Rationale**: Firebase Auth tokens remain valid until expiry even after session invalidation. The only way to enforce invalidation is to check the Firestore session record on each request. This is a lightweight Firestore document read (single document by `uid` key) that can be cached for short durations.

**Alternatives considered**:

- *Short-lived Firebase tokens (e.g., 5-min expiry)*: Partially helps but doesn't solve immediate invalidation; tokens are cached client-side.
- *Client-side only invalidation*: Rejected — client can be bypassed; doesn't meet SC-004 (0% of invalidated sessions make authenticated requests).
- *Force token refresh on every request*: Excessive network overhead; still doesn't revoke the old token.

## R5: Session Record Lifecycle and Cleanup

**Decision**: Session documents are upserted on login (one per user `uid`). On explicit logout, the document is deleted. On invalidation (Continue Here), `invalidatedAt` is set. A Firestore TTL index on `invalidatedAt` auto-cleans old invalidation records after 24 hours. Non-invalidated session records without recent activity are treated as stale after 7 days (configurable).

**Rationale**: TTL-based cleanup prevents unbounded growth. The 24-hour TTL on invalidated records is safe because they serve no purpose after propagation completes. The 7-day stale threshold handles cases where a user closes a browser without logging out.

**Alternatives considered**:

- *Never delete session records*: Rejected — unbounded collection growth.
- *Delete on every page load*: Rejected — unnecessary writes; Firestore charges per operation.
- *Separate cleanup scheduled function*: Already exists for orders/tickets; TTL is simpler for this use case.

## R6: How "Go Back to Last Session" Works

**Decision**: When the user selects "Go Back to Last Session," the client simply cancels the login flow — Firebase Auth sign-in has already completed, so we call `signOut()` to undo it, then navigate back to the sign-in screen. The server session is never touched.

**Rationale**: Firebase Auth `signInWithEmailAndPassword()` was already called before the conflict prompt appeared. To cancel, we must sign out of Firebase Auth. The existing session on the server remains untouched because no server-side call was made during the new login attempt (only the `check` call, which is read-only for conflict detection).

**Alternatives considered**:

- *Don't sign into Firebase until user chooses*: Rejected — we need the user's identity (uid/email) to check for conflicts, which requires Firebase Auth to succeed first.
- *Store pending credentials and sign in later*: Rejected — security concern; storing passwords client-side is prohibited.
