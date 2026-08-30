---
description: "Task list for feature 013-order-ttl-clear-notifications"
---

# Tasks: Order TTL Cleanup + Clear FCM Order Notifications

**Input**: Design documents from `/specs/013-order-ttl-clear-notifications/`

**Prerequisites**: plan.md ✅ · spec.md ✅ · research.md ✅ · data-model.md ✅

**Tests**: INCLUDED — constitution Principle X mandates TDD (RED → GREEN → REFACTOR).

**Format**: `[ID] [P?] Description` — [P] = parallelizable.

## Path Conventions

`server/` (Express + Firebase Functions + TS), `client/` (Expo), `scripts/` (root).

---

## Phase 1: Spec Scaffold

- [X] S001 Spec suite under `specs/013-order-ttl-clear-notifications/`
- [X] S002 Branch `feature/order-ttl-clear-notifications` off `dev`

## Phase 2: Server TTL Cleanup

**Purpose**: `Done` orders gain `completedAt` + `expireAt` (+48h); old sweep removed; policy enabled + backfill.

- [ ] T001 [P] Types: add `completedAt?: string` and `expireAt?: Timestamp` to `OrderDocument` in `server/src/types/order.ts`
- [ ] T002 RED: `server/src/models/orderModel.test.ts` — the Done transition writes `completedAt` and `expireAt = completedAt + 48h`; a re-transition stays idempotent
- [ ] T003 GREEN: update `transitionOrderToDone` in `server/src/models/orderModel.ts` to write both fields transactionally (`Timestamp.now()` + 48h as ISO for `completedAt`)
- [ ] T004 [P] Remove old sweep: delete `scheduledCleanup` from `server/src/functions.ts`, `cleanupDoneOrders` from `server/src/services/cleanupService.ts`, `listDoneOrdersForDeletion` from `server/src/models/orderModel.ts`, and delete `server/src/services/cleanupService.test.ts` (update any references in tests)
- [ ] T005 RED: backfill batch query — orders with `status == 'Done'` lacking `expireAt` are selectable by the bootstrap assistant
- [ ] T006 `scripts/enable-order-ttl.mjs`: (1) mint bearer token from firebase-admin credential, (2) PATCH `collectionGroups/orders/fields/expireAt` ttlConfig ACTIVE, (3) backfill legacy `Done` orders with `expireAt = now + 48h`, (4) print policy state; add `ttl:enable` npm script
- [ ] T007 [P] Contract: `transitions to Done returns completedAt/expireAt` in `server/src/...` contract/order tests (update existing markDone contract test)

## Phase 3: Server Notification Wording

- [ ] T008 RED: `notificationService` tests — user payload body starts with "Your order is confirmed ·"; chef payload title "New order placed"
- [ ] T009 GREEN: update `buildUserNotificationPayload` and `buildChefNotificationPayload` in `server/src/services/notificationService.ts`
- [ ] T010 [P] Verify order flow uses FCM only (no Expo push in `sendOrderPlacedNotification`) — already the case; assert in test that only FCM `sendWithRetry` is used; `deviceToken` targeting preserved

## Phase 4: Client Console Trimming + Web-Safe Back

- [ ] T011 [P] `client/src/features/notifications/services/fcmTokenService.ts`: drop the two logout warn/error consoles
- [ ] T012 [P] `client/src/features/legal/components/LegalPage/LegalPage.tsx`: back handler uses `router.canGoBack() ? router.back() : router.replace('/profile?role=' + role)`; add/update test
- [ ] T013 [P] `client/src/features/notifications/hooks/useFCMToken.ts`: strip `[FCM]`/`[Notification]` consoles to silent/fatal-only (done as part of the Android FCM rewrite)

## Phase 5: Client Android FCM Migration

- [ ] T014 [P] `client/package.json` + `client/app.json`: add `@react-native-firebase/app`, `@react-native-firebase/messaging`, `@notifee/react-native`; add plugins; add `android.googleServicesFile: "./google-services.json"`; remove `expo-notifications` plugin
- [ ] T015 `client/src/features/notifications/hooks/useFCMToken.ts`: Android token via `messaging().getToken()` (dynamic import, guarded by platform), register as kind `'web'`; remove `getExpoPushToken` + raw `resolveProjectId`
- [ ] T016 `client/src/features/notifications/services/notificationHandler.ts`: Android display via notifee channel `'orders'` + foreground/background/main events; no `expo-notifications` imports; no logs
- [ ] T017 Update `_layout` wiring if `addNotificationListeners` signature/behavior changes (keep web path identical)
- [ ] T018 `client/package-lock.json` refreshed; `npx expo prebuild -p android` documented in quickstart (run locally, not committed)

## Phase 6: Gates + Deploy + Docs

- [ ] T019 `npm run test:server` (all green), `npm run test:client`, both typechecks, `lint:*`, `format:check:*`
- [ ] T020 `quickstart.md` + `checklists/checklist.md` + `contracts/http-api.md` finalized
- [ ] T021 Commit on `feature/order-ttl-clear-notifications` (no push)
- [ ] T022 [After deploy] Run `npm run ttl:enable` on dev; verify policy + backfill; physical web + Android notification check