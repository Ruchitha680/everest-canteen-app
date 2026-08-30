# Implementation Plan: Razorpay Checkout & Place Order

**Branch**: `008-razorpay-place-order` | **Date**: 2026-08-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/008-razorpay-place-order/spec.md`

## Summary

Add a Total summary section and full-width Place Order button to the existing Cart screen (`OrdersScreen`), wired to a secure Razorpay checkout flow. Tapping Place Order asks the server (which recomputes the payable amount from authoritative Firestore menu prices) to create a Razorpay order, opens the Razorpay payment sheet (native module on Android, hosted checkout.js on Web behind one shared interface), verifies the returned signature server-side (HMAC-SHA256 over `order_id|payment_id` with the key secret, timing-safe compare), and only then persists a Confirmed `Order` (ORD-#### reference, item snapshots, paid total) to Firestore. Success clears the cart and reveals a new "Active" tab listing confirmed orders newest-first; cancellation, failure, or an unverifiable result creates nothing and leaves the cart untouched. All UI reuses existing theme tokens, centralized strings, and supports Light/Dark.

## Technical Context

**Language/Version**: TypeScript (strict, both sides — no `any`); Node.js 22 (server runtime); React 19.2 / React Native 0.86

**Primary Dependencies**: Expo SDK 57 + expo-router 57, React Native Web 0.21, Firebase JS SDK v12 (client), Firebase Admin SDK ^12 (server), Express. **NEW dependency**: `react-native-razorpay@^3.0.0` (TurboModule-compatible native wrapper, Android only). Deliberately NO Razorpay npm SDK on the server — plain `fetch` to `https://api.razorpay.com/v1/orders` + `node:crypto` for verification keeps dependencies minimal (Constitution XII).

**Storage**: Cloud Firestore. Existing: `carts/{uid}`, `menuItems/{id}`, `users/{uid}`. NEW: `orders/{autoId}` documents (fields include owning `uid`; filtered by uid, sorted in-memory — canteen scale avoids a composite-index provision step).

**Testing**: Jest multi-project at repo root — client preset `jest-expo` (jsdom), server preset node + supertest contract tests. TDD RED→GREEN→REFACTOR is non-negotiable (Constitution X). Razorpay HTTP calls are mocked in all server tests.

**Target Platform**: Android (requires development build via `expo run:android` — Expo Go cannot load the native payment module) + Web (current Chrome/Firefox/Safari). iOS explicitly out of scope (Constitution II).

**Project Type**: Monorepo mobile app + API (`client/`, `server/`) with Spec Kit governance.

**Performance Goals**: checkout-session creation < 800 ms p95 (incl. provider round-trip); order confirmation < 1 s p95 excluding provider latency; Active list renders < 300 ms for realistic history sizes.

**Constraints**: payment secrets exist ONLY in server environment (Infisical-managed; never committed — Constitution XIII); INR-only; no offline mode; Web checkout requires a live browser window (user-gesture initiated `.open()`); double-submission must be impossible while an attempt is unresolved.

**Scale/Scope**: single canteen, hundreds of users, thousands of orders/year. Scope: 3 new API endpoints, 1 new client feature folder (`features/payments/`), 1 new component (`OrderCard`), targeted edits to `OrdersScreen` (totals + button + Active tab) and `SessionContext`/`apiClient` (token plumbing). Existing cart-item UI, Menu, and Tickets untouched.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Rationale |
|-----------|--------|-----------|
| I. Client/Server separation | ✅ PASS | Secrets (`RAZORPAY_KEY_SECRET`) stay server-side; client receives only the public `key_id` inside the checkout-session response. Charging amount is computed by the service layer, never trusted from the client. |
| II. Platform scope: Android + Web only | ✅ PASS | Android uses the official native module (dev build, no iOS artifacts); Web renders hosted checkout.js inside the existing React Native Web app — no separate web app, WebView not used as primary architecture. |
| III. Expo Router routing-only | ✅ PASS | No new routes needed; `app/orders.tsx` stays a thin delegate to `OrdersScreen`. All logic lives under `src/features/`. |
| IV. Feature-based architecture | ✅ PASS | New `features/payments/` (services + types) and `features/orders/services/ordersApi.ts`; flow Component → hook/handler → feature service → `apiClient` → server. No API calls inside UI components. |
| V. Component structure & reuse | ✅ PASS | `OrderCard/` follows `ComponentName.tsx + .styles.ts + .test.tsx`. Place Order button is styled inline in `OrdersScreen.styles.ts` (LoginScreen inline-button precedent) instead of duplicating/extending shared buttons. SegmentedToggle, QuantityStepper, theme reused as-is. |
| VI. TypeScript strictness & type management | ✅ PASS | New DTOs in `server/src/types/{payments,order}.ts` and `client/src/features/payments/types.ts` + `features/orders/types.ts`; no `any`; no duplicated contract shapes (documented once in contracts/http-api.md). |
| VII. Centralized strings | ✅ PASS | All new copy (button label, tabs, statuses, payment messages, "Today") added under `orders.*` / `payments.*` in `strings.json`; components read strings only. |
| VIII. Styling, theming, responsive | ✅ PASS | Zero new colors/fonts/tokens: accent `#E3A73B`, `accentSoft` band, `radius.button` (28), spacing scale, existing typography families/sizes; responsive via existing `isCompact` prop (≤900px breakpoint). Light/Dark handled by existing ThemeProvider. |
| IX. Backend layered architecture | ✅ PASS | Routes → controllers → services (Razorpay integration + verification business rules) → models (Firestore). External calls confined to `paymentsService`. |
| X. TDD non-negotiable | ✅ PASS | Every server endpoint gets failing supertest/unit tests first (Razorpay fetch mocked); every client component/service gets failing tests first (checkout module mocked). |
| XI. Testing standards | ✅ PASS | Behavior-focused: happy path, cancel, failure, tampered signature, stale/unavailable item, double-tap, empty-cart guard; tests co-located beside sources/features. |
| XII. Code quality & simplicity | ✅ PASS | Exactly one new dependency (`react-native-razorpay`, required for native payments — stakeholder-approved). No server SDK, no unrelated refactoring. |
| XIII. Security | ✅ PASS | Keys via Infisical env vars; `.env.example` gains placeholders only. Signature verified server-side with timing-safe comparison before any order write; failed/cancelled/tampered results never persist orders. |

**Phase 1 re-check**: PASS — design introduces no violations (see Complexity Tracking: empty).

## Project Structure

### Documentation (this feature)

```text
specs/008-razorpay-place-order/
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
│   └── orders.tsx                                  # unchanged (thin route delegate)
├── package.json                                    # EXTEND: +react-native-razorpay
└── src/
    ├── constants/strings.json                      # EXTEND: orders.*, payments.* keys
    ├── services/api/apiClient.ts                   # EXTEND: optional Bearer-token request support
    ├── features/
    │   ├── auth/context/SessionContext.tsx         # EXTEND: expose uid + getIdToken()
    │   ├── payments/                               # NEW feature folder
    │   │   ├── types.ts                            # NEW: checkout result/session DTOs
    │   │   └── services/
    │   │       ├── paymentsApi.ts                  # NEW: checkout session + confirm (via apiClient)
    │   │       ├── paymentsApi.test.ts             # NEW
    │   │       ├── razorpayCheckout.ts             # NEW: platform split (android SDK | web checkout.js)
    │   │       └── razorpayCheckout.test.ts        # NEW
    │   └── orders/
    │       ├── types.ts                            # NEW: OrderSummary view model
    │       ├── services/
    │       │   ├── ordersApi.ts                    # NEW: GET confirmed orders
    │       │   └── ordersApi.test.ts               # NEW
    │       └── components/
    │           ├── OrderCard/                      # NEW component trio (.tsx/.styles.ts/.test.tsx)
    │           └── OrdersScreen/
    │               ├── OrdersScreen.tsx            # EXTEND: totals fix, Place Order button,
    │               │                               #   handlePlaceOrder flow, Active tab
    │               ├── OrdersScreen.styles.ts      # EXTEND: totalBand polish, placeOrder styles
    │               └── OrdersScreen.test.tsx       # EXTEND: totals/button/payment-state tests

server/
├── .env.example                                    # EXTEND: RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET placeholders
└── src/
    ├── config/env.ts                               # EXTEND: razorpay credential accessors
    ├── routes/index.ts                             # EXTEND: 3 new protected routes
    ├── controllers/
    │   ├── paymentsController.ts                   # NEW (+ .test.ts)
    │   └── ordersController.ts                     # NEW (+ .test.ts)
    ├── services/
    │   ├── paymentsService.ts                      # NEW: create Razorpay order via fetch,
    │   │                                           #   recompute amount, paise conversion (+ .test.ts)
    │   └── orderService.ts                         # NEW: HMAC-SHA256 verify (timing-safe),
    │                                               #   ORD-#### minting, persistence, listing (+ .test.ts)
    ├── models/
    │   └── orderModel.ts                           # NEW: Firestore writes/reads (+ .test.ts)
    ├── types/
    │   ├── payments.ts                             # NEW: checkout session / confirmation DTOs
    │   └── order.ts                                # NEW: OrderDocument / OrderResponse
    └── utils/responses.ts                          # unchanged
```

**Structure Decision**: Monorepo mobile + API (existing layout). Client work concentrates in two feature folders (`payments/`, `orders/`) plus minimal extensions to shared infra (`SessionContext`, `apiClient`, strings). Server follows the established layered pattern exactly as `cart*` does today; the external Razorpay integration lives only in `paymentsService`.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| *(none)* | | |
