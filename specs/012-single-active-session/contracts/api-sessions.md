# API Contract: Session Management

**Date**: 2026-08-26

All endpoints are prefixed with `/api/v1`. Authentication via `Authorization: Bearer <Firebase ID token>` header (existing `requireAuth` middleware).

---

## POST /api/v1/sessions/check

Check if an active session exists for the authenticated user. If no active session exists, register the new one. If one exists, return conflict information.

**Request**:
```json
{
  "sessionId": "string (UUID) — required",
  "deviceInfo": {
    "userAgent": "string — optional",
    "platform": "'web' | 'android' — optional"
  }
}
```

**Response 200 — No Conflict (new session registered)**:
```json
{
  "status": "registered",
  "sessionId": "string (UUID)",
  "createdAt": "ISO 8601 timestamp"
}
```

**Response 200 — Conflict Detected**:
```json
{
  "status": "conflict",
  "sessionId": "string (UUID) — the new session ID",
  "existingSession": {
    "sessionId": "string (UUID) — the existing session",
    "createdAt": "ISO 8601 timestamp",
    "lastActiveAt": "ISO 8601 timestamp"
  }
}
```

**Response 401 — Unauthorized**:
```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Sign in to continue"
  }
}
```

**Response 500 — Server Error**:
```json
{
  "error": {
    "code": "INTERNAL",
    "message": "Failed to check session"
  }
}
```

---

## POST /api/v1/sessions/invalidate

Invalidate (terminate) another session for the authenticated user. Used when "Continue Here" is selected.

**Request**:
```json
{
  "sessionId": "string (UUID) — required, the session to invalidate"
}
```

**Response 200 — Invalidated**:
```json
{
  "status": "invalidated",
  "sessionId": "string (UUID)",
  "invalidatedAt": "ISO 8601 timestamp"
}
```

**Response 400 — Session Not Found or Already Invalidated**:
```json
{
  "error": {
    "code": "SESSION_NOT_FOUND",
    "message": "Session not found or already invalidated"
  }
}
```

**Response 401 — Unauthorized**:
```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Sign in to continue"
  }
}
```

---

## POST /api/v1/sessions/logout

Delete the active session for the authenticated user. Called on explicit logout.

**Request**:
```json
{}
```

**Response 200 — Logged Out**:
```json
{
  "status": "logged_out",
  "sessionId": "string (UUID)",
  "invalidatedAt": "ISO 8601 timestamp"
}
```

**Response 401 — Unauthorized**:
```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Sign in to continue"
  }
}
```

---

## GET /api/v1/sessions/status

Get the current session status for the authenticated user. Used by client-side session validation and cross-tab polling fallback.

**Request**: No body (GET request).

**Response 200 — Active Session**:
```json
{
  "status": "active",
  "sessionId": "string (UUID)",
  "createdAt": "ISO 8601 timestamp",
  "lastActiveAt": "ISO 8601 timestamp"
}
```

**Response 200 — Session Invalidated**:
```json
{
  "status": "invalidated",
  "sessionId": "string (UUID)",
  "invalidatedAt": "ISO 8601 timestamp"
}
```

**Response 200 — No Session**:
```json
{
  "status": "none"
}
```

**Response 401 — Unauthorized**:
```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Sign in to continue"
  }
}
```

---

## POST /api/v1/sessions/heartbeat

Update `lastActiveAt` timestamp for the active session. Called periodically by client to keep the session alive.

**Request**:
```json
{}
```

**Response 200**:
```json
{
  "status": "active",
  "lastActiveAt": "ISO 8601 timestamp"
}
```

**Response 401 — Unauthorized / No Active Session**:
```json
{
  "error": {
    "code": "SESSION_INVALIDATED",
    "message": "Session has been invalidated"
  }
}
```
