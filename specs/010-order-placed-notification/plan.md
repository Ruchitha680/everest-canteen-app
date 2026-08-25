# Implementation Plan: Order Placed Notification

**Branch**: `010-order-placed-notification` | **Date**: 2026-08-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/010-order-placed-notification/spec.md`

## Summary

Send FCM push notifications to the user and single chef when an order is successfully placed. Notifications contain order ID, items, quantities, total, and customer username (for chef). Failed notifications retry up to 3 times with exponential backoff without affecting order creation.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (server), TypeScript (client via Expo)

**Primary Dependencies**:
- Client: `expo-notifications` (~57.0.14), `expo` (57), `react-native` (0.86.2)
- Server: `firebase-admin` (12.7.0), `express` (5.1.0)

**Storage**: Firestore (named database `canteen`) - existing `users` and `orders` collections

**Testing**: Jest 29.7 (server), Jest + jest-expo (client)

**Target Platform**: Android + Web (via React Native Web)

**Project Type**: Mobile + API (React Native client + Express server on Firebase Functions)

**Performance Goals**: Notifications delivered within 30 seconds of order placement

**Constraints**: Notification failures must not affect order creation; retry up to 3 times with exponential backoff

**Scale/Scope**: Single chef application; small user base; FCM handles scale

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server Separation | ✅ PASS | FCM token registration on client, notification sending on server |
| II. Platform Scope (Android + Web) | ✅ PASS | FCM supports both platforms; no iOS-specific code |
| III. Expo Router | ✅ PASS | No routing changes needed |
| IV. Feature-Based Architecture | ✅ PASS | New `notifications` feature under `client/src/features/` |
| V. Component Structure | ✅ PASS | Follows Component.tsx / Component.styles.ts convention |
| VI. TypeScript Strictness | ✅ PASS | All new code in TypeScript with strict types |
| VII. Centralized Strings | ✅ PASS | Notification strings added to `strings.json` |
| VIII. Styling & Theming | ✅ PASS | Uses existing theme system |
| IX. Backend Layered Architecture | ✅ PASS | Routes → Controllers → Services → Models |
| X. Test-Driven Development | ✅ PASS | Tests written before implementation |
| XI. Testing Standards | ✅ PASS | Behavior-focused tests covering happy/error paths |
| XII. Code Quality | ✅ PASS | Small focused components, no unnecessary duplication |
| XIII. Security | ✅ PASS | No secrets exposed; FCM tokens stored server-side |

**Post-Phase 1 Re-check**: ✅ All principles still satisfied after design.

## Project Structure

### Documentation (this feature)

```text
specs/010-order-placed-notification/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   └── api.md           # API contract definitions
└── tasks.md             # Phase 2 output (NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
client/src/features/notifications/
├── services/
│   └── fcmTokenService.ts       # FCM token registration API calls
├── hooks/
│   └── useFCMToken.ts           # Hook to register token on app launch
└── types.ts                     # Notification-related types

server/src/
├── services/
│   ├── notificationService.ts   # Core notification sending logic
│   └── fcmTokenService.ts       # FCM token CRUD operations
├── controllers/
│   └── fcmTokenController.ts    # HTTP handlers for token endpoints
├── routes/
│   └── index.ts                 # Updated with new routes
└── models/
    └── userModel.ts             # Updated with fcmTokens field
```

**Structure Decision**: Mobile + API structure (Option 3 from template). Client notifications feature follows existing feature-based architecture. Server additions follow layered architecture (routes → controllers → services → models).

## Complexity Tracking

No constitution violations. All principles satisfied.
