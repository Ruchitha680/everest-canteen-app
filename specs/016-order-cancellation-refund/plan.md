# Implementation Plan: Order Cancellation & Refund Processing

**Branch**: `feature/implement-refund-functionality`
**Spec**: `spec.md`
**Predecessor**: `015-order-accept-cancel-refund` (client UI + flag, no server)

## Architecture

The increment is entirely server-led, with a small client copy change.

```
Client (ConfirmDialog on confirm)
  → POST /api/v1/orders/:orderId/cancel        (requireAuth)
      → orderCancelController
          → orderService.cancelOrder            (authorize + transition)
              → orderModel.transitionOrderToCancelled   (atomic refund gate)
              → emitOrdersChange (SSE)
              → refundService.requestRefundForOrder     (never throws)
                  → Razorpay POST /v1/payments/:id/refund
                  → orderModel.markOrderRefundProcessed | ...Failed
```

Recovery paths for a failed refund:

```
Razorpay refund.processed | refund.failed  →  webhookService (reconcile)
onSchedule('every 15 minutes')            →  refundService.retryPendingRefunds
```

## Decisions

1. **New spec `016`, not an amendment to `015`.** 015 is UI-only by its own
   scope boundary and should stay that way. Its missing `tasks.md`,
   `data-model.md`, and `contracts/` are historical and not backfilled.

2. **Cancel gets its own endpoint.** `POST /:orderId/cancel` is used by *both*
   the chef and the customer. `PATCH /:orderId/status` keeps `Accepted` and
   `Done` and stays chef-only, which preserves the existing guard test.

   - Alternative rejected: dropping `requireChef` from `PATCH /status` and
     authorising inside the service. That would widen a privileged surface
     shared by four other status semantics and break an intentional
     chef-only invariant.

3. **Authorisation lives in the service, not the route.** The route is
   `requireAuth` only; the service permits chef-or-owner. Ownership cannot be
   expressed as route middleware because a chef may cancel any order.

4. **The cancel transaction is the refund gate.** `transitionOrderToCancelled`
   only fires from `Confirmed` and atomically stamps `refundStatus: 'pending'`.
   Exactly one caller can win, so exactly one refund can ever be initiated.
   This is the first of the two double-refund guards (FR-007).

5. **Retry checks before it creates.** Before each retry the sweep calls
   `GET /v1/payments/:id/refunds` and adopts an existing refund if one is
   present. This is the second guard, and it deliberately does not rely on
   Razorpay honouring an idempotency header — that behaviour is unverified.

6. **The refund never fails the cancel.** The HTTP response is independent of
   Razorpay. Failures are recorded as `refundStatus: 'failed'` with an attempt
   count and surfaced by the retry sweep. Rationale: a third party's uptime
   must not control our order state, and a chef cannot be blocked from
   cancelling an out-of-stock item because Razorpay is degraded.

7. **Refund state lives on the order document.** No new collection, no new
   Firestore read path, and no rules change. `firestore.rules` already lets
   the owner and chef read orders, so the new optional fields flow to the
   client without a schema migration.

8. **Endpoints are not gated on `REFUND_FEATURE`.** The flag is a client UI
   gate. Gating the endpoint too would strand orders cancelled while the flag
   was on but not yet refunded after it was flipped off — suppressing refunds
   is the one failure mode we most want to avoid.

9. **Bounded retries with a loud terminal state.** `REFUND_RETRY_MAX_ATTEMPTS`
   defaults to 12 (roughly three hours at a 15-minute cadence). Attempts
   beyond the cap stop and log at error level so the condition is greppable
   rather than silent.

10. **No push notification for the refund.** The dialog states the amount and
    the destination up front; the `Cancelled` badge is the standing signal.
    Adding a third notification channel for a user-initiated action is noise.

11. **Authorized-but-uncaptured payments are `skipped`, not `failed`.** There
    is nothing to refund; the authorization lapses on its own. Marking it
    `failed` would burn retry attempts forever on a no-op.

12. **`hasOngoingOrders` widens to `Confirmed` + `Accepted` but not
    `Cancelled`.** A customer with a cancelled-and-refunded order must still be
    able to delete their account.

13. **No new ConfirmDialog props.** The dialog already renders icon, title,
    body, and two buttons. The refund is expressed through interpolated body
    copy and the confirm label.

## Code Changes

### Server — types

- `server/src/types/order.ts`
  - `OrderStatus` → `'Confirmed' | 'Accepted' | 'Done' | 'Cancelled'`.
  - New `RefundStatus` =
    `'none' | 'pending' | 'processed' | 'failed' | 'skipped'`.
  - `OrderDocument` gains optional `cancelledAt`, `cancelledBy`,
    `refundStatus`, `refundAmountPaise`, `refundId`, `refundRequestedAt`,
    `refundProcessedAt`, `refundAttempts`, `refundLastError`.
  - `OrderCancelResponse`.

### Server — model

- `server/src/models/orderModel.ts`
  - `transitionOrderToAccepted(orderId)`.
  - `transitionOrderToCancelled(orderId, actor)` — the refund gate.
  - `markOrderRefundProcessed(orderId, refundId)`.
  - `markOrderRefundFailed(orderId, error)`.
  - `claimOrderRefundAttempt(orderId)` — transactional, bumps attempts.
  - `listOrdersAwaitingRefund(limit)`.
  - `listKitchenOrdersNewestFirst()` — `in ['Confirmed','Accepted']` (cancelled orders live on the Cancelled tab).
  - `hasOngoingOrders` — `in ['Confirmed','Accepted']`.

### Server — services

- `server/src/services/refundService.ts` (new)
  - `createRazorpayRefund`, `listRazorpayRefunds`,
    `requestRefundForOrder`, `retryPendingRefunds`.
- `server/src/services/orderService.ts`
  - `markOrderDone` → `updateOrderStatus` accepting `Accepted`/`Done` only.
  - `cancelOrder(orderId, actor, caller)` with chef-or-owner authorisation.
- `server/src/services/webhookService.ts`
  - `refund.processed` / `refund.failed` reconciliation.

### Server — http

- `server/src/routes/index.ts` — add `POST /api/v1/orders/:orderId/cancel`.
- `server/src/controllers/ordersController.ts` — `orderCancelController`.
- `server/src/config/env.ts` — `getRefundRetryMaxAttempts()`.
- `server/src/functions.ts` — `retryPendingRefunds` scheduler.

### Client

- `client/src/constants/strings.json` — refund-aware dialog copy.
- `client/src/features/orders/services/formatOrderAmount.ts` (new).
- `client/src/features/orders/services/ordersApi.ts` — `POST /cancel`.
- `client/src/features/kitchen/services/kitchenApi.ts` — `POST /cancel`.
- `client/src/features/orders/hooks/useCustomerCancel.ts` — amount-aware notice.
- `client/src/features/kitchen/hooks/useKitchenQueueScreen.ts` — same.
- `client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx` —
  confirm label.
- `client/src/features/kitchen/components/KitchenScreen/KitchenScreen.tsx` —
  confirm label.
- `client/src/features/legal/components/RefundCancellationContent/RefundCancellationContent.tsx`
  — policy rewrite.

## Riskiest Changes

1. **`POST /cancel` is a new money-moving endpoint.** Authorisation bugs here
   let a user refund another user. Covered by explicit owner/chef/stranger
   tests.
2. **Widening `OrderStatus` touches every server order query.** `listConfirmedOrdersNewestFirst`
   and `hasOngoingOrders` are both read by existing features; the kitchen list
   change alters what the chef sees and is covered by contract tests.
3. **The retry sweep is a scheduled function that moves money.** A logic error
   could double-refund, so the adopt-before-create check is mandatory rather
   than an optimisation.

## Verification

`npm run test:server`, `npm run test:client`, `npm run typecheck`,
`npm run typecheck:server`, `npm run lint:server`, `npm run lint:client`,
`npm run format:check:server`, `npm run format:check:client`.
