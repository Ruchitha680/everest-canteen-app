# Plan: Menu Firestore Sync (specs/007-menu-firestore-sync)

**Branch**: `feature/menu-firestore-sync` · **Status**: Implemented (v1) · **Date**: 2026-08-24

## Approach

Single source of truth = the Express API backed by Cloud Firestore. Clients
keep AsyncStorage purely as a cache. All storage access stays funneled through
`menuStorage.ts`, so screens/context keep their existing behavior and tests.

## Architecture

```
chef device ──POST/PATCH/DELETE /api/v1/menu/items──▶ Express API (Functions)
                                                      └─ firebase-admin ▶ Firestore menuItems
user devices ◀─GET poll (2s) + same-browser storage events─────────────┘
first run  ──POST /api/v1/menu/seed (idempotent by id)──▶
offline    ─▶ AsyncStorage cache renders; pushes retry on next change
```

## Store selection (server)

- Firebase env present (`FIREBASE_SERVICE_ACCOUNT` / `FIREBASE_PROJECT_ID` /
  `GCLOUD_PROJECT`) → Firestore collection `menuItems` (records carry reserved
  `branchId: "everest-hq"`).
- Otherwise → in-memory dev store with one-time console warning; override via
  `MENU_STORE=inmemory|firestore`.
- Firestore failures surface as `503 MENU_STORE_UNAVAILABLE`; clients stay on
  cache.

## Client wiring

- `services/menuApi.ts`: typed fetch wrappers; opt-in via
  `EXPO_PUBLIC_MENU_REMOTE_SYNC=on`; temporary write-token header.
- `services/menuStorage.ts`: adds `fetchAndCacheRemoteItems`,
  `syncCreatedItem/syncUpdatedItem/syncDeletedItem`,
  `seedRemoteMenuIfFirstRun`, and API polling inside
  `subscribeToMenuItems` (2s, change-detected against cache).
- `context/MenuDataContext.tsx`: optimistic mutations push to the API;
  launch adopts the shared list unless chef edits happened first
  (`dirtyRef` guard); seed pushed once per install (`menu.seedPushed.v1`).

## Environment variables

| Var | Side | Purpose |
|---|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | client | API origin (default `http://localhost:3000`) |
| `EXPO_PUBLIC_MENU_REMOTE_SYNC` | client | `on` enables shared-store sync |
| `EXPO_PUBLIC_MENU_WRITE_TOKEN` | client | temp write token (optional until spec 003) |
| `MENU_WRITE_TOKEN` | server | enforcing twin of the above |
| `MENU_WRITE_ALLOW_OPEN` | server | dev-only `on`: allow writes when no token is set (guard fails closed by default) |
| `FIREBASE_SERVICE_ACCOUNT` / `FIREBASE_PROJECT_ID` | server | enable durable Firestore mode |

Set dev values via Infisical (`infisical run --env=dev -- ...`). Never commit.

## Security

`firestore.rules` (repo root): clients read-only, writes denied — Admin SDK
bypasses rules; deploy with `firebase deploy --only firestore:rules`.

## Risks / follow-ups

- Polling is v1-pragmatic; swap in Firestore snapshot listeners (web-first)
  later for sub-second propagation.
- Offline chef-edit queueing UX deferred (spec decision #1).
- Real authz arrives with spec 003 tokens; token header is an explicit stub.

## Testing strategy

- Server: supertest contract suite over `/api/v1/menu/*` incl. validation,
  404s, idempotent re-seed, write-token gate (in-memory store mode).
- Client: unit tests for menuApi parsing/gating/headers; storage sync
  (cache adoption, push resilience, once-only seed flag, poll→notify);
  context integration asserting create/edit/hide/delete pushes while UI
  state updates optimistically.
