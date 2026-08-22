# HTTP API Contract: Status Slice

Feature: specs/002-client-server-scaffold | Date: 2026-08-21

Public interface exposed by the backend in this scaffold. Serves US3 (runnable layered slice); future endpoints extend this file.

## Transport & invocation

- **Local development**: Node HTTP listener at `http://localhost:{PORT}` (PORT default 3000).
- **Deployed**: Express app exported as Cloud Function `api` from `server/src/functions.ts`; public URL/prefix assigned at deploy time (deployment itself out of scope).

All responses: `Content-Type: application/json; charset=utf-8`. No authentication in this scaffold.

## Endpoints

### GET /api/status

Health/status probe proving route → controller → service wiring.

**Request**: no parameters, no body.

**Response 200**:

```json
{
  "status": "ok",
  "service": "e-canteen-api",
  "timestamp": "2026-08-21T10:00:00.000Z",
  "uptimeSeconds": 42.3
}
```

Field semantics per [data-model.md](../data-model.md) §StatusResponse.

### Any undefined route (all methods)

**Response 404**:

```json
{ "error": { "code": "NOT_FOUND", "message": "Route not found" } }
```

### Unhandled server fault

**Response 500**:

```json
{ "error": { "code": "INTERNAL", "message": "Internal server error" } }
```

Stack traces and internal details MUST NOT leak into any response body (Constitution XIII).

## Stability rules

- Success/error envelope shapes above are the contract; additive fields only in future.
- Error codes enumerated here are closed for this scaffold; new codes require a contract update.
- The contract test suite (`server/src/app.test.ts`) is the executable enforcement of this file — changes here MUST update those tests first (TDD).
