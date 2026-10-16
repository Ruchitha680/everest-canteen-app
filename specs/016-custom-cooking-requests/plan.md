# Implementation Plan: Custom Cooking Requests on Orders

**Branch**: `016-custom-cooking-requests` | **Date**: 2026-10-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/016-custom-cooking-requests/spec.md`

## Summary

Add a per-item, customer-authored **cooking request** that is entered from a text-input popup
reachable via a **Customize Order** option below each cart line, persisted **locally on device**
alongside cart quantities (never in the server cart), submitted with the checkout request so it
is snapshotted into the payment intent, stored on the order's line items, and rendered
highlighted on the chef's Orders screen (and plainly on the customer's own order card).

Key technical approach:

- **Client**: extend `CartContext` with a local-only `requests: Record<itemId, string>`
  map (AsyncStorage key alongside cart quantities), surface **Customize Order** +
  saved-request display in `CartLineRow`, pass requests through `useCartLines` →
  `useCheckout` → `createCheckoutSession`, and render highlighted request blocks on
  `OrderCard` line rows.
- **Server**: widen the checkout contract (`CheckoutItemRequest.cookingRequest?`), validate
  it in `createCheckoutSession` (string, ≤200 chars after trim, whitespace = absent,
  conflicting duplicates = 400), snapshot it into `PaymentIntentItem.cookingRequest?`, and
  copy it onto `OrderLineItem.cookingRequest?` in the single order-creation path
  (`createOrderForPaidIntent`). No changes to server cart, payment, status, or notification
  code paths.

## Technical Context

**Language/Version**: TypeScript 5.x on both sides (client via Expo; server via `tsc`)

**Primary Dependencies**: React Native + Expo + React Native Web (client); Node.js + Express +
Firebase Functions/Firestore (server); AsyncStorage (local persistence); Jest + Supertest

**Storage**: Client — AsyncStorage (`cart:<uid>` quantities today; new sibling key
`cartRequests:<uid>`, device-local only). Server — Firestore `orders` / `paymentIntents`
documents gain one optional string field per line item.

**Testing**: `npm run test:client`, `npm run test:server` (Jest); TDD RED → GREEN → REFACTOR
per constitution X; `npm run typecheck`, `npm run typecheck:server`, lint + format gates.

**Target Platform**: Android + Web (React Native Web); no iOS artifacts.

**Project Type**: Mobile + API (client feature + Express backend)

**Performance Goals**: No measurable cart-to-order latency increase (spec SC-006: ≤1s);
request render is presentational (SC-003: visible without extra taps).

**Constraints**: Free text ≤200 chars (emoji, line breaks allowed); one request per cart
item; requests never written to the server cart; requests immutable after order placement;
notification payloads unchanged; existing checkout/payment behaviour byte-identical when no
requests are present.

**Scale/Scope**: Single canteen (tens of concurrent users); ~8 touched source areas per side;
~10 test files; no schema migration (Firestore fields optional).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Gate (constitution) | Status | Evidence |
|---|----------------------|--------|----------|
| I | Client/Server separation | PASS | Requests are client-local until submitted with checkout; server derives order data only from the validated intent snapshot. No secrets cross the boundary. |
| II | Android + Web only | PASS | No iOS files; `AppModal`/`TextInputField` are RN-Web compatible existing components. |
| III | Expo Router / `client/app/` untouched | PASS | Zero route changes; all work under `client/src/features/`. |
| IV | Feature-based architecture | PASS | Cart state → `features/cart`; cart-line UI, popup, `OrderCard` render → `features/orders`; API payload typing → `features/payments/services/paymentsApi.ts`. Data flow Component → Hook → Feature Service → API Service maintained. |
| V | Component structure & reuse | PASS | New `CustomizeOrderDialog/` follows `Component.tsx` / `.styles.ts` / `.test.tsx`; reuses existing `AppModal`, `TextInputField`, `ConfirmDialog` layout pattern; no `index.ts` barrels. |
| VI | TypeScript strictness | PASS | Optional field `cookingRequest?: string` added to each side's own existing types (`client/src/features/orders/types.ts`, `server/src/types/payments.ts`, `server/src/types/order.ts`); no `any`; no cross-side type file duplication introduced — each side already owns its contract types. |
| VII | Centralized strings | PASS | All new UI copy added under `client/src/constants/strings.json` → `orders.*`. |
| VIII | Styling/theming | PASS | New styles in `.styles.ts` files consuming `theme` values only; no hardcoded colors; existing branding unchanged. |
| IX | Backend layering | PASS | Validation in `services/paymentsService.ts`; types in `types/`; routes/controllers untouched (payload pass-through). |
| X | TDD (non-negotiable) | PASS | Test files listed in Project Structure are written first; per-component and per-service tests. |
| XI | Testing standards | PASS | Behaviour-focused tests (popup save/cancel, persistence, checkout payload, order persistence, chef render, empty/legacy paths). |
| XII | Code quality / no unrelated refactoring | PASS | Only additive changes to touched files; guard and notification code untouched. |
| XIII | Security | PASS | User-supplied text is length-bounded, stored as data, never executed; no secrets involved; requests only ever visible to the authenticated chef/customer through existing order access rules. |

**Gate result**: PASS — no violations, Complexity Tracking table stays empty.

**Post-Phase 1 re-check**: PASS — the design (research/data-model/contracts) introduces no
new dependencies, directories, routes, or platform files; all client copy is
`strings.json`-bound; server validation stays inside the existing service layer; type
changes are optional-field additions to existing per-side types; TDD test surfaces are
enumerated in Project Structure. No violations to justify.

## Project Structure

### Documentation (this feature)

```text
specs/016-custom-cooking-requests/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output (checkout + order payload contracts)
├── checklists/
│   └── requirements.md  # From /speckit.specify
├── spec.md              # Feature spec (clarified)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created here)
```

### Source Code (repository root)

```text
client/src/
├── features/
│   ├── cart/
│   │   ├── context/
│   │   │   ├── CartContext.tsx            # + requests map, setRequest, prune, reset
│   │   │   └── CartContext.test.tsx       # + request persistence/removal/reset tests
│   │   └── services/
│   │       ├── cartStorage.ts             # + loadCartRequests/saveCartRequests (new key)
│   │       └── cartStorage.test.ts        # + request storage round-trip/validation tests
│   ├── orders/
│   │   ├── types.ts                       # + CartLine.cookingRequest, OrderLineItem.cookingRequest
│   │   ├── hooks/
│   │   │   ├── useCartLines.ts            # + map cart requests into lines
│   │   │   └── useCheckout.ts             # + pass cookingRequest to createCheckoutSession
│   │   └── components/
│   │       ├── CartLineRow/
│   │       │   ├── CartLineRow.tsx        # + Customize Order option + saved request display
│   │       │   ├── CartLineRow.styles.ts  # + option & request styles
│   │       │   └── CartLineRow.test.tsx   # NEW: option, dialog, save/cancel, display, clear
│   │       ├── CustomizeOrderDialog/
│   │       │   ├── CustomizeOrderDialog.tsx       # NEW: AppModal + multiline input + Save/Cancel
│   │       │   ├── CustomizeOrderDialog.styles.ts # NEW
│   │       │   └── CustomizeOrderDialog.test.tsx  # NEW
│   │       └── OrderCard/
│   │           ├── OrderCard.tsx          # + highlighted request block per line
│   │           ├── OrderCard.styles.ts    # + highlight styles (theme tokens)
│   │           └── OrderCard.test.tsx     # + request render / absent / per-item tests
│   └── payments/
│       └── services/
│           └── paymentsApi.ts             # + cookingRequest in checkout item payload type
└── constants/
    └── strings.json                       # + orders.customizeOrder* and label keys

server/src/
├── types/
│   ├── payments.ts                        # + CheckoutItemRequest.cookingRequest?, PaymentIntentItem.cookingRequest?
│   └── order.ts                           # + OrderLineItem.cookingRequest?
├── services/
│   ├── paymentsService.ts                 # + validate/normalize cookingRequest in mergeAndValidateItems
│   ├── paymentsService.test.ts            # + bound/whitespace/conflict/duplicate tests
│   ├── orderService.ts                    # + copy cookingRequest onto order line in createOrderForPaidIntent
│   └── orderService.test.ts               # + intent→order request persistence tests
└── orders.contract.test.ts                # + checkout accepts & order echoes cookingRequest
```

**Structure Decision**: Mobile + API layout already established by the repository — client
feature folders under `client/src/features/`, layered Express backend under `server/src/`.
No new top-level directories, no new dependencies, no route or navigation changes.

## Complexity Tracking

No Constitution Check violations — table intentionally empty.
