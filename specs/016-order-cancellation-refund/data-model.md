# Data Model: Order Cancellation & Refund Processing

All changes are **additive and optional** on the existing `orders` collection.
No collection is added, no field is removed, and no Firestore rules change
(`firestore.rules` already permits the owner and the chef to read orders).

## `OrderStatus` (widened)

```ts
export type OrderStatus = 'Confirmed' | 'Accepted' | 'Done' | 'Cancelled';
```

| Value         | Client label | Meaning                        | Terminal |
| ------------- | ------------ | ------------------------------ | -------- |
| `Confirmed`   | Placed       | Submitted, not yet accepted    | no       |
| `Accepted`    | Preparing    | Chef accepted, being prepared  | no       |
| `Done`        | Delivered    | Completed                      | yes      |
| `Cancelled`   | Cancelled    | Cancelled, refund owed or paid | yes      |

Allowed transitions:

```
Confirmed -> Accepted
Confirmed -> Cancelled
Accepted  -> Done
```

Everything else is refused with `409 CONFLICT`. In particular
`Accepted -> Cancelled` is **not** permitted in this increment.

## `RefundStatus` (new)

```ts
export type RefundStatus =
  | 'none'      // field absent; no refund expected
  | 'pending'   // claimed; refund call in flight or queued
  | 'processed' // Razorpay accepted the refund (see note)
  | 'failed'    // last attempt failed; eligible for retry
  | 'skipped'   // nothing to refund (never captured); never retried
```

`skipped` is terminal and never re-enters the retry sweep.

**Note on `processed`**: the local model deliberately collapses Razorpay's
`processed` and `pending` responses into the single `processed` state. Razorpay
has *accepted* the refund at that point, so the money is committed and the
order must not be refunded again. Keeping it locally `pending` would send the
order back through the retry sweep, and each pass would burn an attempt
against a refund that already exists. Final settlement is still reconciled by
the `refund.processed` and `refund.failed` webhooks, which are the only things
that can move an order out of a state Razorpay has already accepted.


## `OrderDocument` additions

| Field               | Type                     | Written by                                     | Notes                                                   |
| ------------------- | ------------------------ | ---------------------------------------------- | ------------------------------------------------------- |
| `cancelledAt`       | `string` (ISO)           | `transitionOrderToCancelled`                   | Same clock as the status change                          |
| `cancelledBy`       | `'user' \| 'chef'`       | `transitionOrderToCancelled`                   | Recorded for audit; not shown in the UI                  |
| `refundStatus`      | `RefundStatus`           | transition + refund service                    | Absent means `none`                                      |
| `refundAmountPaise` | `number`                 | `transitionOrderToCancelled`                   | Always equals `amountPaise` (full refund, FR-005)        |
| `refundId`          | `string`                 | refund service / webhook                       | Razorpay refund id, e.g. `rfnd_…`                        |
| `refundRequestedAt` | `string` (ISO)           | `transitionOrderToCancelled`                   | Set atomically with the cancel                           |
| `refundProcessedAt` | `string` (ISO)           | refund service                                 | Set when `refundStatus` becomes `processed`              |
| `refundAttempts`    | `number`                 | `claimOrderRefundAttempt`                      | Bounded by `REFUND_RETRY_MAX_ATTEMPTS`                   |
| `refundLastError`   | `string`                 | refund service                                 | Truncated provider error, for support triage             |

### State diagram for the refund fields

```
                 transitionOrderToCancelled (only from Confirmed)
   (absent)  ────────────────────────────────────────────▶  pending
                                                          │      │
                                            claim + call │      │ claim + call
                                                          ▼      ▼
                                              failed ◀──────────▶ processed
                                                 │                   ▲
                          attempts < max, sweep  │                   │
                                                 └──▶ (stop)         │ refund.processed
                                                      log error        │ webhook
```

## Derived queries

| Function                          | Change                                                                |
| --------------------------------- | --------------------------------------------------------------------- |
| `listKitchenOrdersNewestFirst()`  | `where('status','in',['Confirmed','Accepted'])` — cancelled orders are served by `listCancelledOrdersDescending` for the Cancelled tab |
| `hasOngoingOrders(uid)`           | `where('status','in',['Confirmed','Accepted'])` — `Cancelled` is not ongoing |
| `listOrdersAwaitingRefund(limit)` | `status == 'Cancelled'` and `refundStatus in ['pending','failed']` and `attempts < max` |

`listConfirmedOrdersNewestFirst` is retained for callers that genuinely want
only `Confirmed` orders.

## Client types

`client/src/features/orders/types.ts` `OrderSummary` gains the same optional
refund fields so the notice can name the exact amount from the server response
rather than reconstructing it locally.

`client/src/features/orders/services/orderSummaryGuard.ts` continues to accept
every member of the widened union (FR-017 of spec 015) — a single unrecognised
cached order must not invalidate the whole cached list.

## Explicitly unchanged

- `items`, `amountPaise`, `currency`, `razorpayOrderId`, `razorpayPaymentId`.
- `expireAt` / the 72-hour retention purge, which only targets `Done` orders.
  Cancelled orders are deliberately **not** purged, so a queued refund stays
  discoverable by the retry sweep.
- `paymentIntents` collection.
