# Implementation Plan: Order TTL Cleanup + Clear FCM Order Notifications

**Branch**: `feature/order-ttl-clear-notifications` | **Date**: 2026-08-30 | **Spec**: [spec.md](./spec.md)

## Summary

1. **TTL order cleanup**: `Done` orders are automatically deleted by Firestore's native TTL exactly 48 hours after completion (`expireAt` timestamp written in the Done transition). The nightly 10 PM IST sweep (spec 011: `scheduledCleanup` / `cleanupDoneOrders` / `listDoneOrdersForDeletion`) is removed. A one-time bootstrap script enables the TTL policy and backfills legacy `Done` orders.
2. **Clear FCM notifications**: placing an order notifies the User ("Order is Confirmed" / "Your order is confirmed · items (total)") and the Chef ("New order placed" / "name ordered: items (total)") over Firebase Cloud Messaging — web browser tokens and (new) Android FCM device tokens. No Expo push in the order path.
3. **Console/back finishing (PR #60 follow-up)**: the remaining 14 notification-module console statements are stripped to silent/fatal-only; the web legal back button is guarded with `canGoBack()` so cold-start opens never emit `GO_BACK not handled`.

## Technical Context

- **Server**: Node 22 + TS + Express on Firebase Functions v2; firebase-admin for Firestore/Messaging. No new server dependencies.
- **Client**: Expo SDK 57 (Android + Web). New native deps: `@react-native-firebase/app`, `@react-native-firebase/messaging`, `@notifee/react-native` (config plugins); `expo-notifications` Android usage is removed. `google-services.json` stays local (gitignored).
- **Storage**: Firestore `canteen` database, `orders` collection.

## Constitution Check

| Principle | Status | Rationale |
|-----------|--------|-----------|
| I. Client/Server Separation | PASS | Server owns TTL+payloads; client owns token registration + display |
| II. Platform Scope | PASS | Android + web only, as the project |
| III. Expo Router | PASS | Route change guard is in a component behavior, not routing structure |
| IV. Feature-Based Architecture | PASS | Changes stay inside `features/notifications`, `services`, `models` |
| V. Component Structure | PASS | `LegalPage` back guard is a one-liner in an existing component |
| VI. TypeScript Strictness | PASS | Strict types; Typed `OrderDocument` + `Timestamp` |
| VII. Centralized Strings | PASS | Server-side notification copy lives in the notification service (server-owned), no client strings added |
| VIII. Styling/Theming | PASS | No UI/style changes |
| IX. Backend Layered Architecture | PASS | Model transitions, service notifications, controller unchanged |
| X. TDD | PASS | RED→GREEN for transition/TTL/payload/backfill + existing suites kept green |
| XI. Testing Standards | PASS | Behavior/unit tests for TTL + wording + profile tests for back hook |
| XII. Code Quality | PASS | Removes dead cleanup code; no unrelated refactors |
| XIII. Security | PASS | No secrets added; `google-services.json` not committed |

**Gate result: PASS (13/13).**

## Project Structure

```text
specs/013-order-ttl-clear-notifications/
├── spec.md
├── plan.md                 # this file
├── research.md
├── data-model.md
├── tasks.md
├── quickstart.md
├── contracts/http-api.md
└── checklists/checklist.md

server/src/
├── types/order.ts            # + completedAt?, expireAt?
├── models/orderModel.ts      # transitionOrderToDone writes TTL fields; listDoneOrdersForDeletion removed
├── services/cleanupService.ts# deleted (replaced by TTL)
├── functions.ts              # scheduledCleanup removed
└── services/notificationService.ts  # clearer user/chef payloads

scripts/enable-order-ttl.mjs  # TTL policy enable + legacy backfill (one-time, documented)

client/src/features/notifications/
├── hooks/useFCMToken.ts      # Android token via RN Firebase; consoles stripped
├── services/fcmTokenService.ts  # logout consoles stripped
└── services/notificationHandler.ts  # Android display via notifee; no logs
client/src/features/legal/components/LegalPage/LegalPage.tsx  # web-safe back
client/package.json, client/app.json  # RNFirebase + @notifee plugins/deps
```

## Phases

- **P1** Scaffold + plan docs (this suite)
- **P2** Server TTL cleanup (model/type/transition, remove sweep, bootstrap+backfill script, tests)
- **P3** Server notification wording (user + chef payloads, tests)
- **P4** Client console trimming (`fcmTokenService`) + web-safe `LegalPage` back
- **P5** Client Android FCM migration (deps, app.json, `useFCMToken`, `notificationHandler`) + `useFCMToken` console trimming
- **P6** Gates: server+client tests, typechecks, lint, format; commit; quickstart/checklist finalized

## Deployment

1. Deploy functions + hosting to dev.
2. Run `npm run ttl:enable` (one-time) against dev — activates the TTL policy and backfills legacy `Done` orders.
3. Android: place `client/google-services.json` locally, `npx expo prebuild -p android`, build/install a dev APK, verify order notifications on-device.