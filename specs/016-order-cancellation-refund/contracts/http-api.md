# HTTP API Contract: Order Cancellation & Refund Processing

Base path: `/api/v1`. All routes below are added to or changed within the
existing `server/src/routes/index.ts` router. Error bodies use the existing
shape: `{ "error": { "code": "…", "message": "…" } }`.

---

## 1. `POST /api/v1/orders/:orderId/cancel` (new)

Cancels an order and initiates a full refund. Callable by the chef or by the
customer who owns the order.

**Auth**: `requireAuth` (any verified account).
**Authorisation**: performed in the service — the caller must be the order
owner or the configured chef. This cannot be route middleware because a chef
may cancel any order while a customer may cancel only their own.

**Request body**: none. The action is the whole request; there is no amount
parameter, by design (FR-005).

### Success — `200 OK`

```json
{
  "order": {
    "orderId": "ORD-4821",
    "uid": "user-42",
    "status": "Cancelled",
    "amountPaise": 25000,
    "currency": "INR",
    "items": [ { "itemId": "itm-7", "name": "Masala Chai",
                 "unitPriceRupees": 10, "quantity": 5,
                 "lineAmountPaise": 5000 } ],
    "createdAt": "2026-09-29T10:00:00.000Z",
    "cancelledAt": "2026-09-29T10:04:12.000Z",
    "cancelledBy": "user",
    "refundStatus": "processed",
    "refundAmountPaise": 25000,
    "refundId": "rfnd_Qk9xYz123",
    "refundRequestedAt": "2026-09-29T10:04:12.000Z",
    "refundProcessedAt": "2026-09-29T10:04:13.400Z",
    "refundAttempts": 1
  }
}
```

`refundStatus` in the response tells the client what actually happened to the
money:

| Value      | Meaning                                        | Client implication                       |
| ---------- | ---------------------------------------------- | ---------------------------------------- |
| `processed`| Refund confirmed by Razorpay                    | Money is on its way                       |
| `pending`  | Refund claimed, call in flight                  | Money will be refunded                    |
| `failed`   | Call failed; queued for retry                   | Money will be refunded, slightly later    |
| `skipped`  | Payment never captured; nothing to refund        | No money to return; order simply cancelled |

The endpoint returns `200` for all of these. A refund failure never fails the
cancel (FR-006).

### Errors

| Status | Code          | When                                                                  |
| ------ | ------------- | --------------------------------------------------------------------- |
| `401`  | `UNAUTHORIZED`| No or invalid bearer token                                            |
| `403`  | `FORBIDDEN`   | Authenticated, but not the owner and not the chef                     |
| `404`  | `NOT_FOUND`   | No order with that `orderId`                                          |
| `409`  | `CONFLICT`    | Order is `Accepted`, `Done`, or already `Cancelled`                   |
| `422`  | `UNPROCESSABLE` | Order has no `razorpayPaymentId`; nothing can be refunded            |

`403` is deliberately evaluated before `404` only for the ownership question;
a stranger cancelling an unknown order receives `404`, since revealing that an
order exists is itself a disclosure.

---

## 2. `PATCH /api/v1/orders/:orderId/status` (changed)

**Auth**: `requireAuth`, `requireChef` — unchanged, and still pinned by
`server/src/routes/guardChef.test.ts:30`.

### Accepted bodies

```json
{ "status": "Accepted" }
{ "status": "Done" }
```

### Rejected bodies

`{"status":"Cancelled"}` now returns `400 VALIDATION`. Cancellation moved to
`POST /:orderId/cancel` so that "cancel" is one explicit operation rather than
a status value (see `research.md` §1).

Any other body shape — extra keys, a missing `status`, an unknown status, or a
non-object — remains `400 VALIDATION`, exactly as today.

### Success — `200 OK`

Same envelope as before: `{ "order": OrderDocument }`.

### Errors

Unchanged: `401`, `403` (non-chef), `404`, `409` (already `Done`).

---

## 3. `GET /api/v1/kitchen/orders` (changed, shape unchanged)

**Auth**: `requireAuth`, `requireChef` — unchanged.

Default (no query) now returns `Confirmed`, `Accepted`, **and** `Cancelled`
orders, newest first, so the chef retains a record of what they cancelled
(FR-011). This matches the client's realtime `in` query introduced in spec 015
(`client/src/features/kitchen/services/kitchenRealtime.ts:34-36`) so the
initial fetch and the realtime feed agree.

`?status=Done` continues to return only `Done` orders within the retention
window.

---

## 4. `POST /api/v1/webhooks/razorpay` (changed)

**Auth**: HMAC signature over the raw body — unchanged. The event vocabulary is
extended.

| Event             | Behaviour                                                       |
| ----------------- | --------------------------------------------------------------- |
| `payment.captured`    | Unchanged                                                     |
| `payment.authorized`  | Unchanged                                                     |
| `payment.failed`      | Unchanged                                                     |
| `refund.processed`    | Marks the matching order `refundStatus: 'processed'` with the refund id |
| `refund.failed`       | Marks the matching order `refundStatus: 'failed'` so the sweep retries |

A refund event is matched to an order by its `payment_id`. An event with no
matching order is logged at warn and ignored — the same tolerance the existing
payment events use.

These events are **reconciliation**, not the primary path. The normal flow is
the synchronous call in `POST /:orderId/cancel`; the webhook exists to repair
the case where that call succeeded but the local write was lost.

---

## 5. Scheduled sweep (not an HTTP route)

`retryPendingRefunds`, `onSchedule('every 15 minutes', 'Asia/Kolkata')`,
secrets `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.

1. Query cancelled orders whose `refundStatus` is `pending` or `failed` and
   whose `refundAttempts` is below `REFUND_RETRY_MAX_ATTEMPTS` (default 12).
2. For each, transactionally claim the attempt.
3. `GET /v1/payments/:paymentId/refunds`; if a refund already exists, adopt
   it and mark `processed`.
4. Otherwise `POST /v1/payments/:paymentId/refund` and mark `processed` or
   `failed`.
5. One order's failure never aborts the batch.

Attempts beyond the cap are not retried and log at error level.

---

## Unchanged endpoints (regression surface)

`POST /api/v1/orders`, `GET /api/v1/orders`, `POST /api/v1/payments/order`,
`POST /api/v1/payments/resolve`, `GET /api/v1/config/features`, the SSE
streams, and all menu/ticket/cart/profile routes must behave exactly as before.
