# Tasks: Menu Firestore Sync (specs/007)

## 1. Server API

- [x] `types/menu.ts` — ApiMenuItem / record / request payloads
- [x] `services/menuService.ts` — Firestore + in-memory store, validation,
      idempotent seed, typed errors
- [x] `controllers/menuController.ts` — list/create/update/delete/seed
      handlers + temp write-token gate
- [x] `routes/index.ts` — wire `/api/v1/menu/*`
- [x] `types/http.ts` — add UNAUTHORIZED + MENU_STORE_UNAVAILABLE codes
- [x] Contract tests (`menu.contract.test.ts`) incl. token gate & re-seed

## 2. Client sync layer

- [x] `utils/env.ts` — runtime-safe EXPO_PUBLIC_* reads
- [x] `services/menuApi.ts` — gated fetch wrappers (+ tests)
- [x] `services/menuStorage.ts` — cache adoption, push helpers,
      once-only seed flag, poll-based subscription (+ tests)
- [x] `context/MenuDataContext.tsx` — optimistic pushes, dirty-guard,
      remote adoption on launch

## 3. Security & docs

- [x] `firestore.rules` — read-only clients
- [x] spec.md decisions recorded; plan.md written

## 4. Follow-ups

- [x] Firestore snapshot listeners (web-first, `menuRealtime.ts`) —
      onSnapshot channel with automatic 2 s poll fallback
- [x] Canteen Open/Paused made durable + shared (`/api/v1/canteen/status`,
      Firestore `config/serviceStatus`, `canteenStatusStorage.ts`) so the
      customer paused screen follows the chef across devices/tabs/reloads
- [ ] Offline edit queue/retry UX
- [ ] Replace token stub with spec 003 identity tokens
- [ ] Deploy rules + provision Firebase env for dev/prod
