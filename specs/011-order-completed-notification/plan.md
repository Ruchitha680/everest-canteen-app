# Implementation Plan: Order Completed Notification

**Branch**: `011-order-completed-notification` | **Date**: 2026-08-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/011-order-completed-notification/spec.md`

## Summary

Send an FCM push notification to the owning user when the chef marks their order as done. The notification contains order ID, items, quantities, and total, and clearly indicates the order is completed. Notifications are triggered only on the first successful `Confirmed → Done` transition (preventing duplicates), retry up to 3 times with exponential backoff, and never affect the order status on failure.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (server), TypeScript (client via Expo)

**Primary Dependencies**:
- Server: `firebase-admin` (12.7.0), `express` (5.1.0)

**Storage**: Firestore (named database `canteen`) - existing `users` and `orders` collections

**Testing**: Jest 29.7 (server)

**Target Platform**: Android + Web (via React Native Web)

**Project Type**: Mobile + API (React Native client + Express server on Firebase Functions)

**Performance Goals**: Notification delivered within 30 seconds of the order status update

**Constraints**: Notification failures must not affect the order status update; retry up to 3 times with exponential backoff; user-only targeting

**Scale/Scope**: Single chef application; small user base; FCM handles scale

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server Separation | ✅ PASS | Notifications sent on server; no client code change (push-only) |
| II. Platform Scope (Android + Web) | ✅ PASS | FCM supports both platforms; no iOS-specific code |
| III. Expo Router | ✅ PASS | No routing changes needed |
| IV. Feature-Based Architecture | ✅ PASS | Reuses existing `notifications` feature; server-only additions |
| V. Component Structure | ✅ PASS | No new components needed |
| VI. TypeScript Strictness | ✅ PASS | All new code in TypeScript with strict types |
| VII. Centralized Strings | ✅ PASS | Notification strings mirrored from existing payloads |
| VIII. Styling & Theming | ✅ PASS | No UI changes |
| IX. Backend Layered Architecture | ✅ PASS | Routes → Controllers → Services → Models |
| X. Test-Driven Development | ✅ PASS | Tests written before implementation |
| XI. Testing Standards | ✅ PASS | Behavior-focused tests covering happy/error paths |
| XII. Code Quality | ✅ PASS | Small focused additions, reuses existing notification infra |
| XIII. Security | ✅ PASS | No secrets exposed; FCM tokens stored server-side |

**Post-Phase 1 Re-check**: ✅ All principles still satisfied after design.

## Project Structure

### Documentation (this feature)

```text
specs/011-order-completed-notification/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   └── api.md           # API contract definitions
└── tasks.md             # Phase 2 output
```

### Source Code (repository root)

```text
server/src/
├── services/
│   ├── notificationService.ts   # Add sendOrderCompletedNotification + payload builder
│   └── orderService.ts          # Trigger completion notification in markOrderDone (updated only)
```

**Structure Decision**: Server-only feature. Reuses the existing notification and FCM token infrastructure (`notificationService.ts`, `fcmTokenService.ts`). No client code changes because notifications are push-only (no in-app notification list exists).

## Complexity Tracking

No constitution violations. All principles satisfied.
