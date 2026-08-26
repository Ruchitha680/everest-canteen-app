# Implementation Plan: Real-Time Menu Sync

**Branch**: `011-realtime-menu-sync` | **Date**: 2026-08-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/011-realtime-menu-sync/spec.md`

## Summary

Enable the User's Order screen to reflect Chef menu changes (availability, minimum quantity, category, price) in real time. The core gap is that `CartContext` currently has no subscription to menu item changes — when a Chef disables an item or changes its minimum, the cart does not react. This feature adds: (1) a global toast provider for system-wide notifications, (2) a menu-change listener in `CartContext` that auto-removes unavailable items and shows inline warnings for minimum-quantity violations, (3) server-side validation before order placement, and (4) past-order unavailable-item labeling.

## Technical Context

**Language/Version**: TypeScript 5.x (client + server)

**Primary Dependencies**: React Native + Expo + React Native Web (client), Node.js + Express (server), Firebase Firestore (real-time sync), Razorpay (payments)

**Storage**: Firebase Firestore (named database `canteen`) — collections: `menuItems`, `carts`, `orders`, `config/serviceStatus`

**Testing**: Jest ~29.7.0 with jest-expo, @testing-library/react-native (client), supertest (server contract tests)

**Target Platform**: Android + Web (via React Native Web); iOS out of scope

**Project Type**: Mobile + Web application (React Native + Expo)

**Performance Goals**: Menu changes visible to User within 5 seconds (SC-001); cart mutations (item removal, total recalc) occur without page refresh (SC-005)

**Constraints**: Web uses Firestore `onSnapshot` for real-time; Android uses 2s API polling fallback. Must not break existing order, cart, payment, or menu functionality (FR-018). No new external dependencies preferred.

**Scale/Scope**: ~65 menu items across 6 categories; single-canteen app; small user base (campus canteen)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server Separation | PASS | Client handles UI + cart state; server handles validation + persistence. No secrets on client. |
| II. Platform Scope (Android + Web) | PASS | Feature works on both platforms via existing three-channel sync pattern. No iOS-specific code. |
| III. Expo Router | PASS | Route files (`app/menu.tsx`, `app/orders.tsx`) stay lightweight; business logic in `src/features/`. |
| IV. Feature-Based Architecture | PASS | Changes concentrated in `features/cart/`, `features/menu/`, `features/orders/`, plus new `features/toast/`. |
| V. Component Structure | PASS | New components follow `Component.tsx` / `Component.styles.ts` / `Component.test.tsx` pattern. |
| VI. TypeScript Strictness | PASS | All new code in TypeScript; no `any`; types in feature `types.ts` or `client/src/types.ts`. |
| VII. Centralized Strings | PASS | All user-facing strings (toast messages, warnings, unavailable labels) added to `strings.json`. |
| VIII. Styling & Theming | PASS | New styles use theme values from `client/src/theme/`. |
| IX. Backend Layered Architecture | PASS | New validation logic in `services/` layer; new routes in `routes/index.ts`. |
| X. TDD | PASS | Tests written before implementation; RED → GREEN → REFACTOR. |
| XI. Testing Standards | PASS | Behavior-focused tests; co-located test files; contract tests for server endpoints. |
| XII. Code Quality | PASS | Small focused components; no unnecessary abstractions; reuse existing patterns. |
| XIII. Security | PASS | No new secrets; server-side validation; no client-side secret exposure. |

**Gate Result**: ALL PASS — no violations to justify.

## Project Structure

### Documentation (this feature)

```text
specs/011-realtime-menu-sync/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
└── tasks.md             # Phase 2 output (created by /speckit.tasks)
```

### Source Code (repository root)

```text
client/src/
├── features/
│   ├── toast/                          # NEW: Global toast system
│   │   ├── context/
│   │   │   ├── ToastContext.tsx         # Toast state + provider
│   │   │   └── ToastContext.test.tsx
│   │   ├── components/
│   │   │   ├── Toast/Toast.tsx         # Toast UI component
│   │   │   ├── Toast/Toast.styles.ts
│   │   │   └── Toast/Toast.test.tsx
│   │   └── types.ts                    # Toast types
│   ├── cart/
│   │   ├── context/
│   │   │   └── CartContext.tsx          # MODIFIED: Add menu-change listener
│   │   └── hooks/
│   │       └── useCartValidation.ts    # NEW: Cart validation against latest menu
│   ├── menu/
│   │   ├── context/
│   │   │   └── MenuDataContext.tsx      # MODIFIED: Expose menu item map for cart validation
│   │   └── services/
│   │       └── menuStorage.ts          # MAYBE MODIFIED: Ensure price changes trigger updates
│   └── orders/
│       ├── components/
│       │   └── OrdersScreen/
│       │       └── OrdersScreen.tsx     # MODIFIED: Show unavailable items, inline warnings, disable Place Order
│       └── components/
│           └── PastOrderItem/
│               ├── PastOrderItem.tsx    # NEW: Past order item with unavailable label
│               ├── PastOrderItem.styles.ts
│               └── PastOrderItem.test.tsx
├── components/
│   └── InlineWarning/
│       ├── InlineWarning.tsx            # NEW: Reusable inline warning component
│       ├── InlineWarning.styles.ts
│       └── InlineWarning.test.tsx
├── types.ts                             # MODIFIED: Add Toast types if global
└── constants/
    └── strings.json                     # MODIFIED: Add toast/warning/unavailable strings

server/src/
├── services/
│   ├── orderService.ts                  # MODIFIED: Add pre-placement menu validation
│   └── cartService.ts                   # MAYBE MODIFIED: Strengthen validation
├── models/
│   └── menuModel.ts                     # MAYBE MODIFIED: Expose bulk item lookup
└── routes/
    └── index.ts                         # MAYBE MODIFIED: Add validation endpoint if needed
```

**Structure Decision**: Follows the existing feature-based architecture. New `toast` feature for global notifications. Modifications to `cart`, `menu`, and `orders` features. Server changes minimal — mainly strengthening existing validation.

## Complexity Tracking

> No violations to justify — all constitution gates pass.
