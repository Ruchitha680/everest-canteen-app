# Tasks: Order Cancellation & Refund Processing

Legend: `[x]` done · `[ ]` pending

## Phase 0 — Specification

- [x] T001 Create spec artifacts under `specs/016-order-cancellation-refund/`
- [x] T002 Record refund API research and decisions in `research.md`

## Phase 1 — Server types

- [x] T010 Widen `OrderStatus` to four states in `server/src/types/order.ts`
- [x] T011 Add `RefundStatus` and the optional refund fields to `OrderDocument`
- [x] T012 Add `OrderCancelResponse`
- [x] T013 Test the widened union compiles and existing order types still resolve

## Phase 2 — Order model

- [x] T020 RED: `transitionOrderToAccepted` tests
- [x] T021 GREEN: `transitionOrderToAccepted` — `Confirmed` only
- [x] T022 RED: `transitionOrderToCancelled` tests, including the concurrent
      double-cancel case
- [x] T023 GREEN: `transitionOrderToCancelled` — the atomic refund gate,
      stamping `cancelledAt`, `cancelledBy`, `refundStatus: 'pending'`,
      `refundAmountPaise`, `refundRequestedAt`
- [x] T024 RED/GREEN: `markOrderRefundProcessed`, `markOrderRefundFailed`
- [x] T025 RED/GREEN: `claimOrderRefundAttempt` — transactional attempt bump
- [x] T026 RED/GREEN: `listOrdersAwaitingRefund`
- [x] T027 RED/GREEN: `listKitchenOrdersNewestFirst` — `in` query
- [x] T028 RED/GREEN: `hasOngoingOrders` — `Confirmed` + `Accepted`, not `Cancelled`

## Phase 3 — Refund service

- [x] T030 RED: `createRazorpayRefund` tests — success, provider HTTP error,
      unreachable network, malformed body
- [x] T031 GREEN: `createRazorpayRefund` — never throws, returns a result union
- [x] T032 RED/GREEN: `listRazorpayRefunds` — prefers `processed`, falls back
      to `pending`; a failed lookup is `unknown`, never an empty list, so the
      caller can fail closed instead of creating a duplicate refund
- [x] T033 RED: `requestRefundForOrder` — full refund, uncaptured → `skipped`,
      missing payment id → `skipped`
- [x] T034 GREEN: `requestRefundForOrder` — claim, call, persist outcome
- [x] T035 RED: `retryPendingRefunds` — adopts an existing refund rather than
      creating a duplicate; a failing order does not abort the batch
- [x] T036 GREEN: `retryPendingRefunds` sweep
- [x] T037 RED/GREEN: terminal state past the attempt cap logs and stops

## Phase 4 — Order service

- [x] T040 RED: `updateOrderStatus` accepts `Accepted` and `Done`, rejects
      `Cancelled` and every malformed body
- [x] T041 GREEN: `updateOrderStatus`
- [x] T042 RED: `cancelOrder` — chef, owner, stranger, non-`Confirmed`, unknown,
      missing payment id
- [x] T043 GREEN: `cancelOrder` — transition, SSE emit, then refund; `200`
      regardless of the refund outcome

## Phase 5 — HTTP layer

- [x] T050 RED: `POST /:orderId/cancel` contract tests — 401, 403, 404, 409,
      422, 200
- [x] T051 GREEN: `orderCancelController` + route registration
- [x] T052 RED/GREEN: assert `PATCH /status` still rejects `Cancelled` and stays
      chef-only
- [x] T053 RED/GREEN: kitchen queue returns the three active statuses
- [x] T054 RED/GREEN: `hasOngoingOrders` account-deletion regression

## Phase 6 — Webhook and scheduler

- [x] T060 RED: `refund.processed` / `refund.failed` reconciliation
- [x] T061 GREEN: webhook refund events
- [x] T062 RED/GREEN: `retryPendingRefunds` registered as a scheduled function
- [x] T063 `getRefundRetryMaxAttempts()` in `config/env.ts`, whitelisted into
      `.env.example`, `server/.env.example`, `scripts/write-functions-env.mjs`

## Phase 7 — Client strings and copy

- [x] T070 Add refund-aware dialog copy to `strings.json` with `{amount}`
- [x] T071 Add `formatOrderAmount` helper
- [x] T072 Chef `KitchenScreen` uses the new title, body, and confirm label
- [x] T073 Customer `OrdersScreen` uses the new title, body, and confirm label

## Phase 8 — Client wiring

- [x] T080 `cancelOwnOrder` → `POST /api/v1/orders/:id/cancel`
- [x] T081 `cancelOrder` (kitchen) → `POST /api/v1/orders/:id/cancel`
- [x] T082 Customer hook builds the notice from the response refund amount
- [x] T083 Chef hook builds the notice from the response refund amount
- [x] T084 Widen the client `OrderSummary` with the optional refund fields

## Phase 9 — Client tests

- [x] T090 Update `ordersApi` / `kitchenApi` request-shape tests
- [x] T091 `OrdersScreen.customerCancel.test.tsx` — dialog names the amount,
      confirm label, correct endpoint
- [x] T092 `KitchenScreen.test.tsx` — chef copy names the amount
- [x] T093 `useCustomerCancel.test.tsx` — amount-aware notice, `422` handling
- [x] T094 `useKitchenQueueScreen` tests — amount-aware notice
- [x] T095 Guard accepts the widened `OrderSummary`

## Phase 10 — Docs and gates

- [x] T100 Rewrite the in-app Refund & Cancellation Policy
- [x] T101 `npm run test:server` — 69 suites, 1128 passing
- [x] T102 `npm run test:client` — 151 suites, 1937 passing
- [x] T103 `npm run typecheck:server` — clean
- [x] T104 `npm run typecheck` — clean
- [x] T105 `npm run lint:server` and `npm run lint:client` — clean
- [x] T106 `npm run format:check:server` and `npm run format:check:client` — clean
