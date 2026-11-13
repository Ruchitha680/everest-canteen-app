# Research: Order Cancellation & Refund Processing

Decisions taken during planning, with the reasoning that settled them.

## 1. Cancel as a dedicated endpoint vs. widening `PATCH /status`

**Decision**: `POST /api/v1/orders/:orderId/cancel`, used by chef and customer.
`PATCH /:orderId/status` keeps `Accepted` and `Done` and stays chef-only.

**Alternatives considered**:

- *Drop `requireChef` from `PATCH /status` and authorise in the service.*
  Rejected. It widens a privileged surface shared by four status semantics, and
  `server/src/routes/guardChef.test.ts:30` deliberately pins the route as
  chef-only. A customer cancel would then have to be expressed as a status
  change, which conflates "what the order is" with "move the money back".
- *Keep two cancel paths (chef via `PATCH /status`, customer via a new
  owner route).* Rejected. Two code paths for one business action doubles the
  refund logic and doubles the double-refund surface. One endpoint, one path.

## 2. Making the cancel independent of the refund call

**Decision**: The transaction commits the cancel first; the refund call runs
afterwards and cannot change the response.

The alternative — call Razorpay first, refuse the cancel if it fails — was
rejected on a concrete scenario: a chef at the counter with an out-of-stock
item cannot process anything else for the duration of a Razorpay outage, and
the customer is left holding a live order. A third party's uptime must not gate
our order state.

The cost is accepted explicitly: a customer can briefly see `Cancelled` while
the refund is still queued. The dialog copy closes that gap by naming the
amount and the destination before the customer confirms.

## 3. Double-refund prevention

Two independent guards, because a double refund costs real money.

**Guard 1 — the transaction is the gate.** `transitionOrderToCancelled` only
succeeds from `Confirmed` and atomically writes `refundStatus: 'pending'`. A
second concurrent cancel finds the order already `Cancelled` and gets
`409 CONFLICT`. Only one caller ever reaches the refund call.

**Guard 2 — check before you create.** The retry sweep calls
`GET /v1/payments/:paymentId/refunds` before creating anything, and adopts an
existing refund if one is present.

Guard 2 covers the case Guard 1 cannot: the refund reaches Razorpay, Razorpay
processes it, but the reply never arrives (timeout) or the follow-up Firestore
write fails. We then believe the refund failed while Razorpay believes it
succeeded. Without Guard 2 the next sweep would refund the customer a second
time.

**On the Razorpay idempotency header**: Razorpay documents an idempotency key
for refund creation, but that support is unverified in this codebase and could
change. The design therefore does not depend on it. It is left as a possible
later optimisation and recorded in §4.

## 4. Razorpay refund API (to verify against live docs before rollout)

Recorded from the documented shape; **not** verified against the live
dashboard during planning.

- Create: `POST https://api.razorpay.com/v1/payments/:paymentId/refund`
  - body: `{ "amount": <paise>, "currency": "INR", "speed": "normal" }`
  - `amount` omitted means a full refund; we always send it explicitly so the
    requested amount is visible in provider logs.
  - response: `{ "id": "rfnd_…", "status": "processed"|"pending", "amount": … }`
- Payment lookup: `GET https://api.razorpay.com/v1/payments/:paymentId`
  - response includes `status` and `amount_refunded`.
  - used to classify capture state before any refund is attempted.
- List: `GET https://api.razorpay.com/v1/payments/:paymentId/refunds`
  - response: `{ "entity": "collection", "items": [ … ] }`
  - adopted refund = the newest item with `status === 'processed'`, else the
    newest item with `status === 'pending'`, else none.
- Refunding an **authorized but uncaptured** payment is not supported. The
  correct action is to let the authorization lapse. This is why an uncaptured
  payment is recorded as `skipped` rather than `failed` — there is nothing to
  call, and marking it `failed` would burn retry attempts forever.
- A Razorpay payment in `authorized`, `created`, or `attempted` is uncaptured,
  so it is recorded as `skipped`. Every other known state is treated as
  captured and eligible for a refund.
- **The list lookup is tri-state, not a boolean.** A successful empty list
  means "no refund exists yet, safe to create one". A *failed* lookup is
  `unknown`, which is **not** the same as empty. Treating an unreachable
  provider as an empty list would let a retry create a second refund against a
  payment that already had one. So an `unknown` lookup fails closed: the order
  stays `pending` and is retried, and no create call is made.
- Webhook events: `refund.processed`, `refund.failed`. Both are handled as
  reconciliation, not as the primary path.

Auth follows the existing pattern in `orderService.ts:55`
(`Basic base64(keyId:keySecret)`), sourced from the existing `defineSecret`
bindings. No new secret is required.

## 5. Refund state on the order document vs. a new collection

**Decision**: optional fields on the order document.

A separate `refunds` collection would need its own read path, its own rules
change, and a client query to surface refund state. The order document is
already readable by the owner and the chef, so the new optional fields reach
the client with no schema migration and no rules change. The data volume is
one refund per order, so co-locating is appropriate rather than denormalising.

## 6. Retry cadence and the attempt cap

**Decision**: every 15 minutes, capped at 12 attempts (`REFUND_RETRY_MAX_ATTEMPTS`,
overridable via Infisical). Roughly three hours of retries.

The 15-minute cadence is chosen against Razorpay's documented settlement
windows: paying out the customer faster than the provider can move money buys
nothing, and a shorter cadence multiplies function invocations for no benefit.
A 12-attempt cap means a genuinely permanent failure (for example a closed or
invalid payment method) stops retrying rather than running forever, and the
terminal state logs at error level so it is greppable. Approximately 96
invocations per day at an effectively zero cost when there is no work to do.

## 7. Not gating the endpoints on `REFUND_FEATURE`

**Decision**: `POST /cancel` is not gated.

`REFUND_FEATURE` is a client UI gate introduced by spec 015. Gating the server
too would mean that flipping the flag off strands every order cancelled while
it was on but not yet refunded — the sweeper keeps running, but nobody can
cancel, and, more importantly, a future mistake in the flag could silently stop
refunds from being initiated. Suppressing refunds is the single failure mode
most worth avoiding. The flag continues to control only what the UI renders.

## 8. Account-deletion gate

`hasOngoingOrders` widens to `Confirmed` and `Accepted` but deliberately
**excludes** `Cancelled`. A customer whose order was cancelled and refunded
must still be able to delete their account; blocking them would strand them on
an account for an order that no longer exists.

## 9. Notification on refund

**Decision**: reversed — the cancellation push names the refund amount and window.

Originally **none**. That reasoning assumed the user always learned the outcome
from the confirm dialog, which is true when they cancel their own order. It does
not hold for a **chef-initiated** cancellation: the user never saw a dialog, so
without a refund mention the only signal they get is "your order was cancelled"
and no indication that money is on its way. That reads as a lost payment.

The push is therefore the right home for it, and it is the same channel already
carrying the cancellation — no new provider integration. Two constraints keep it
honest:

- The amount is quoted from `amountPaise`, which is always the full refund
  (there are no partial refunds), so the figure cannot drift from what is
  actually credited.
- The body promises *initiation*, not settlement. The push is sent before
  Razorpay is called, and a failed refund stays queued for
  `retryPendingRefunds`, so "will be credited ... within 5-10 working days"
  describes intent, not a confirmed bank transfer.

The window is `5-10` working days, matching the refund policy page. The cancel
dialog previously said `2-10`; the two are now unified on `5-10`. Reporting
*completion* remains out of scope — `refundStatus` is on the order document and
can drive a later signal without another provider integration.

## 10. Client copy: no new dialog props

**Decision**: express the refund through interpolated body copy and the confirm
label only.

`ConfirmDialog` already renders an icon, a title, a body, and two buttons, and it
is shared by four features. Adding a `refundAmount` prop would widen a shared
component for one caller. The established interpolation convention
(`strings.orders.itemHidden.replace('{name}', …)` in
`useOrderRemovalToast.ts:20-31`) is reused rather than introducing an i18n
library.
