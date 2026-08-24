# Implementation Plan: Real-Time Order Sync Between Customer and Chef

**Branch**: `009-realtime-order-sync` | **Date**: 2026-08-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/009-realtime-order-sync/spec.md`

## Summary

Paid orders must appear on a new chef-only Kitchen screen within seconds of
checkout, the chef completes each order with a chef-only "Mark as Done"
action, and the ordering customer's Orders screen reflects the completion
automatically. Technically: widen the order status model to
`'Confirmed' | 'Done'`, add two chef-verified API endpoints (pending queue,
status transition), make chef sign-in produce a real Firebase ID token so the
server can enforce an email allowlist (FR-007), and reuse the proven
spec-007 sync machinery — web Firestore `onSnapshot` + AsyncStorage cache +
2-second polling fallback + cross-tab storage events — for both the kitchen
queue and the customer's order list.

## Technical Context

**Language/Version**: TypeScript 5.x (strict) — React Native 0.19 + Expo SDK
(client), Node.js 20 + Express 4 on Firebase Functions v2 (server)

**Primary Dependencies**: expo-router, firebase (JS SDK v10),
@react-native-async-storage/async-storage, react-native-razorpay (client);
firebase-admin, Express (server). No new dependencies.

**Storage**: Firestore (`orders` collection, auto-ID docs; new `config/chefEmail`
doc) + AsyncStorage client caches (`orders.user.v1`, `kitchen.queue.v1`)

**Testing**: Jest — behavior tests beside components (`*.test.tsx`) and
feature services (`*.test.ts`); server unit + contract tests
(`orders.contract.test.ts` pattern); TDD mandatory (RED → GREEN → REFACTOR)

**Target Platform**: Android + Web only (iOS out of scope per constitution);
server runs on Firebase Functions (local dev via `node server/dist/local.js`)

**Project Type**: Mobile + API monorepo (`client/`, `server/`)

**Performance Goals**: New paid order visible to chef ≤5s; status change
visible to customer ≤5s; realtime channel delivers in ~1s on web, poll tick
(2s) elsewhere

**Constraints**: No new npm dependencies; orders stay Admin-SDK-write-only
(clients read-only); existing payment/order-creation behavior untouched;
strings centralized; no iOS artifacts

**Scale/Scope**: Single canteen, one chef account, org-wide user base (~100s);
queue sized in tens per service window

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Rationale |
|-----------|--------|-----------|
| I. Client/Server Separation | PASS | Chef email verification lives server-side (`CHEF_EMAIL` env consumed only by server config); client keeps no secrets. All mutations flow Client → API → Controller → Service → Model. |
| II. Platform Scope: Android + Web Only | PASS | Realtime gate reuses `Platform.OS === 'web'`; Android gets polling fallback. No `.ios.tsx`, no separate web app. |
| III. Expo Router / routing-only `app/` | PASS | New `client/app/kitchen.tsx` is a thin role-gated delegate (mirrors `menu.tsx`); logic stays in `features/kitchen/`. |
| IV. Feature-Based Architecture | PASS | New `features/kitchen/` owns its components/hooks/services/types; order types are imported type-only from `features/orders/types.ts` (no duplication). Data access: Component → Hook → feature service → apiClient. |
| V. Component Structure & Reuse | PASS | `KitchenScreen/KitchenScreen.tsx + .styles.ts + .test.tsx`; reuses AppHeader, BottomTabBar, CenteredState, OrderCard, SegmentedToggle; no barrel files. |
| VI. TypeScript Strictness | PASS | Widen `OrderStatus` union once per side (`server/src/types/order.ts`, `features/orders/types.ts`); no `any`; contract shapes mirrored deliberately and pinned by contracts/http-api.md. |
| VII. Centralized Strings | PASS | All new labels under `orders.*` / new `kitchen.*` keys in `strings.json`. |
| VIII. Styling & Responsive Web | PASS | KitchenScreen follows OrdersScreen's compact/wide layout approach with theme tokens only. |
| IX. Backend Layered Architecture | PASS | Routes → controllers (ordersController) → services (orderService) → models (orderModel); new middleware `requireChef.ts` joins requireAuth in `middleware/`. Existing auth/payment/API behavior unchanged. |
| X. TDD (NON-NEGOTIABLE) | PASS | tasks.md will pair every RED test batch (service/controller/component/storage) before GREEN implementation. |
| XI. Testing Standards | PASS | Tests target behavior: transition rules (404/409/FORBIDDEN), optimistic rollback, convergence after reconnect; no coverage-inflation tests. |
| XII. Code Quality & Simplicity | PASS | Reuses menu/canteen-status storage+realtime machinery patterns verbatim; no new state library; no unrelated refactoring (chef sign-in change is required by FR-007, documented in research.md R1). |
| XIII. Security | PASS | Server-side chef enforcement on both new endpoints; firestore.rules grant least-privilege reads only (own orders / chef-via-config-email), writes never from clients; no secrets client-side. |

**Gate result: PASS (13/13).** Post-design re-check after Phase 1: still PASS —
the firestore.rules extension and the real-Firebase chef sign-in are the only
security-surface changes and both are covered above (I, IX, XIII).

## Project Structure

### Documentation (this feature)

```text
specs/009-realtime-order-sync/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/
│   └── http-api.md      # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
client/
├── app/
│   └── kitchen.tsx                          # NEW: routing-only, chef-gated delegate
├── src/
│   ├── features/
│   │   ├── kitchen/                         # NEW feature folder
│   │   │   ├── components/
│   │   │   │   └── KitchenScreen/
│   │   │   │       ├── KitchenScreen.tsx    # queue UI + Mark as Done (chef only)
│   │   │   │       ├── KitchenScreen.styles.ts
│   │   │   │       └── KitchenScreen.test.tsx
│   │   │   ├── services/
│   │   │   │   ├── kitchenApi.ts            # GET pending queue, PATCH status
│   │   │   │   ├── kitchenApi.test.ts
│   │   │   │   ├── kitchenQueueStorage.ts   # cache + snapshot/poll subscribe (mirror of canteenStatusStorage)
│   │   │   │   └── kitchenQueueStorage.test.ts
│   │   │   └── types.ts                     # Kitchen-specific view helpers (reuses orders types)
│   │   ├── orders/
│   │   │   ├── components/
│   │   │   │   ├── OrderCard/OrderCard.tsx  # EXTEND: real-status badge (Confirmed/Done)
│   │   │   │   └── OrdersScreen/OrdersScreen.tsx  # EXTEND: live subscription + Delivered tab content
│   │   │   ├── services/
│   │   │   │   ├── orderRealtime.ts         # NEW: web onSnapshot for own orders (mirror of menuRealtime)
│   │   │   │   ├── orderRealtime.test.ts
│   │   │   │   └── userOrdersStorage.ts     # NEW: cache + subscribe/poll for own orders
│   │   │   └── types.ts                     # EXTEND: OrderStatus = 'Confirmed' | 'Done'
│   │   └── auth/services/authService.ts     # EXTEND: chef path performs real Firebase sign-in (R1)
│   └── constants/strings.json               # EXTEND: orders.done, kitchen.* keys

server/
├── src/
│   ├── config/env.ts                        # EXTEND: getChefEmail() (CHEF_EMAIL required var)
│   ├── middleware/
│   │   ├── requireChef.ts                   # NEW: email allowlist after requireAuth
│   │   └── requireChef.test.ts
│   ├── routes/index.ts                      # EXTEND: kitchen/status endpoints
│   ├── controllers/ordersController.ts      # EXTEND: kitchenListController, orderStatusController
│   ├── services/orderService.ts             # EXTEND: listPendingOrders(), markOrderDone()
│   ├── services/orderService.test.ts        # EXTEND
│   ├── models/orderModel.ts                 # EXTEND: findByOrderId, listByStatusAsc, transactional status update
│   ├── models/orderModel.test.ts            # EXTEND
│   └── types/order.ts                       # EXTEND: OrderStatus = 'Confirmed' | 'Done'
├── firestore.rules                          # EXTEND: least-privilege orders reads + config/chefEmail doc
└── test additions: orders.contract.test.ts  # EXTEND (401/403/404/409 paths)

# Prerequisite data (documented in quickstart.md, not code):
# - Firebase Auth account for EXPO_PUBLIC_CHEF_EMAIL (so chef sign-in mints a token)
# - Firestore doc config/chefEmail = { email: <chef email> } (rules reference)
```

**Structure Decision**: Extend the existing mobile + API monorepo in place.
One new client feature folder (`features/kitchen/`) plus one new route file;
all other changes extend files that already exist. The sync plumbing is a
deliberate mirror of spec-007's `menuRealtime.ts` / `canteenStatusStorage.ts`
machinery rather than a new abstraction.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No violations. Two deliberate deviations-from-default worth noting (both
justified inside research.md, neither violates a principle):

1. **Chef sign-in becomes a real Firebase Auth sign-in** (R1): required to
   satisfy FR-007's server-side email allowlist; smaller than any
   alternative (custom claims migration, secret headers).
2. **firestore.rules gains scoped orders reads** (R3): required by the
   chosen realtime channel; writes remain impossible for clients, matching
   the established Admin-SDK-write-only precedent.
