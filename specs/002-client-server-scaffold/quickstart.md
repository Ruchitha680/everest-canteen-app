# Quickstart: Validating the Client & Server Scaffold

Feature: specs/002-client-server-scaffold | Date: 2026-08-21

Runnable validation scenarios proving the scaffold works end-to-end. Maps each step to spec success criteria.

## Prerequisites

- Node.js 22+ and npm
- For Android validation: Android Studio with a running virtual device (or a connected device)
- A Firebase project id is NOT required for this scaffold (deployment deferred)

## 1. Install (once per clone)

```bash
git checkout feature/client-server-scaffold   # branch created during implementation
npm ci                                        # single root install feeds BOTH apps
```

Expected: install completes with no errors.

## 2. Client shell — Web (validates SC-001, Constitution II)

```bash
cd client
npx expo start --web
```

Expected: Metro serves the app; browser opens a responsive screen showing the centralized greeting text ("Welcome to Everest Canteen") styled with shared theme tokens. No console errors.

## 3. Client shell — Android (validates SC-001)

Start an Android emulator, then (with the Expo command still running) press `a`
— or run `npx expo start --android` from `client/`.

Expected: same single app renders natively; layout adapts to the device screen. Zero iOS-specific artifacts exist anywhere in the repo (spot-check: no `.ios.tsx` files).

## 4. Server status slice (validates SC-002, FR-010)

```bash
npm run build:server          # tsc -p server/tsconfig.json → server/dist
node server/dist/local.js     # local startup, PORT defaults to 3000
curl -i http://localhost:3000/api/status
curl -i http://localhost:3000/does-not-exist
```

Expected:
- `/api/status` → `200` with the exact shape from `contracts/http-api.md` (`status:"ok"`, ISO timestamp, uptime), well under 1s.
- Unknown route → `404` JSON `{ "error": { "code": "NOT_FOUND", ... } }`.

Fail-fast check (spec edge case): temporarily set an invalid required env override and restart — the process must exit immediately naming the variable. Revert afterwards.

Cloud Functions entry exists for deploy-time use: `server/dist/functions.js` exports `api` (actual deployment is out of scope).

## 5. Quality gates (validates SC-003)

From repository root:

```bash
npm run typecheck             # client TS (root tsconfig, strict)
npm run typecheck:server      # server TS (server/tsconfig.json, strict) — newly added
npm run lint:client           # eslint client/
npm run lint:server           # eslint server/
npm run format:check:client   # prettier client/
npm run format:check:server   # prettier server/
npm run test:client           # jest-expo project
npm run test:server           # jest node project
```

Expected: all eight commands exit 0. Tests were written before their implementations (RED → GREEN → REFACTOR).

## 6. Continuous Integration (validates SC-004)

Open the pull request for the feature branch. Expected: `CI` workflow runs both jobs — `Client checks` and `Server checks` — and both pass (the existing `ci.yml` already calls `typecheck:server`, which this scaffold adds).

## Success mapping

| Step | Proves |
|------|--------|
| 2–3  | SC-001 (both platforms runnable via README alone), FR-002/003/004 |
| 4    | SC-002, FR-009/010/011, contract compliance |
| 5    | SC-003, FR-012/016/017 |
| 6    | SC-004 |
| repo inspection | SC-005 (no iOS artifacts/secrets), SC-006 (no empty convention folders) |
