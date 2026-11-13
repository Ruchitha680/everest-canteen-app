# Feature Specification: Order Cancellation & Refund Processing

**Feature Branch**: `feature/implement-refund-functionality`
**Created**: 2026-09-29
**Status**: Draft for implementation
**Input**: Spec 015 (`015-order-accept-cancel-refund`) shipped the client UI for
accept/cancel behind the `REFUND_FEATURE` flag and explicitly deferred
"the Razorpay refund call, refund persistence, and notifications" to a later
server increment. This spec is that increment.

## Summary

Cancelling an order is a money-moving action. Today the confirmation dialogs
promise nothing about the money, and the server rejects every cancel with a
`400`. This feature makes cancelling a real, server-enforced operation that
refunds the customer in full, and rewrites the confirmation dialogs so the
customer and the chef are told exactly what happens to the money before they
confirm.

## Scope Boundary

This increment is the **server-side refund path plus the dialog copy**.

- It DOES: add the server status transitions, add the cancel endpoint, call
  Razorpay's refund API, persist refund state, reconcile via webhooks and a
  scheduled retry, and rewrite the cancel dialogs to state the refund.
- It does NOT: add partial refunds, add chef-entered refund amounts, allow
  cancelling a `Preparing` order, add a push notification for the refund, or
  add a server-side kill switch.

## User Stories

### User Story 1 — Chef Cancels and the Customer Is Refunded (P1)

As the chef, when I cannot fulfil a `Placed` order I can tap **Cancel**. The
dialog tells me the exact amount that will be refunded to the customer. On
confirm the order becomes `Cancelled` immediately and a refund is issued to
the customer's original payment method.

**Why this priority**: The chef is the most common initiator, and a destructive
money action with a wrong or missing refund is the highest-cost failure.

**Independent Test**: Enable the flag, sign in as the chef, tap Cancel on a
Placed order, confirm, and verify the order shows `Cancelled` and the order
document carries a refund marked processed against the Razorpay payment.

**Acceptance Scenarios**:
1. **Given** a `Placed` order, **When** the chef taps Cancel, **Then** a dialog
   names the refund amount and its confirm button reads "Cancel & Refund".
2. **Given** the dialog is confirmed, **Then** the order becomes `Cancelled`
   and a full refund of `amountPaise` is issued.
3. **Given** the dialog is dismissed, **Then** no request is sent and no
   refund is started.
4. **Given** Razorpay is unreachable at confirm time, **Then** the order still
   becomes `Cancelled` and the refund is recorded as failed and queued for
   retry.

### User Story 2 — Customer Cancels Their Own Order (P1)

As a customer, if I change my mind before the kitchen accepts, I can cancel my
own `Placed` order. The dialog tells me the exact amount that will be refunded
to my payment method and how long it usually takes.

**Independent Test**: Enable the flag, sign in as a customer, cancel a Placed
order, and verify the request succeeds (not `403`), the badge reads
`Cancelled`, and the notice names the refunded amount.

**Acceptance Scenarios**:
1. **Given** a customer and a `Placed` order they own, **When** they confirm
   cancel, **Then** the request succeeds and a full refund is issued.
2. **Given** a customer and an order they do NOT own, **When** they attempt
   cancel, **Then** the server responds `403 FORBIDDEN`.
3. **Given** the order is `Preparing`, **Then** no cancel affordance is shown
   and the server refuses with `409 CONFLICT`.

### User Story 3 — Refunds Survive Razorpay Outages (P1)

As a customer, I am owed my money the moment my order is cancelled, regardless
of whether a third-party payment provider is reachable at that instant. If the
refund cannot be issued immediately it is retried until it succeeds.

**Independent Test**: Force the Razorpay refund call to fail, cancel an order,
then run the retry sweep and verify the refund completes on the later attempt.

**Acceptance Scenarios**:
1. **Given** the refund call fails, **When** the cancel request returns,
   **Then** the order is `Cancelled` and `refundStatus` is `failed` with an
   attempt count.
2. **Given** an order awaiting refund, **When** the scheduled sweep runs,
   **Then** a refund is attempted and the attempt count increases.
3. **Given** a refund was already issued by Razorpay but the local write was
   lost, **When** the sweep runs, **Then** the existing refund is adopted and
   no second refund is created.

### User Story 4 — The Policy Page Matches Reality (P2)

As a customer reading the in-app Refund & Cancellation Policy, I read rules
that describe the behaviour the app actually has.

**Independent Test**: Open the Refund & Cancellation Policy and confirm it no
longer states that orders cannot be cancelled or that confirmed orders are
non-refundable.

**Acceptance Scenarios**:
1. **Given** the policy page, **When** it is read, **Then** it states that a
   placed order can be cancelled before the kitchen accepts it and that the
   full amount is refunded to the original payment method.

---

## Functional Requirements

- **FR-001**: The server `OrderStatus` MUST support `Confirmed`, `Accepted`,
  `Done`, and `Cancelled`.
- **FR-002**: `PATCH /api/v1/orders/:orderId/status` MUST accept
  `{"status":"Accepted"}` and `{"status":"Done"}`, MUST remain chef-only, and
  MUST reject `{"status":"Cancelled"}` with `400 VALIDATION`.
- **FR-003**: `POST /api/v1/orders/:orderId/cancel` MUST require authentication
  and MUST permit a chef or the order owner; any other authenticated caller
  MUST receive `403 FORBIDDEN`.
- **FR-004**: Cancelling MUST be permitted only while the order is `Confirmed`.
  `Accepted`, `Done`, and `Cancelled` orders MUST be refused with
  `409 CONFLICT`.
- **FR-005**: A successful cancel MUST refund the full `amountPaise` of the
  order to its original `razorpayPaymentId`. Partial refunds MUST NOT exist.
- **FR-006**: The cancel MUST succeed and return `200` even when the Razorpay
  refund call fails or is unreachable. A refund failure MUST NOT roll the
  cancel back.
- **FR-007**: The refund MUST be idempotent. A refund MUST be initiated only by
  the caller whose cancel transition won the database transaction, and every
  retry MUST first query Razorpay for an existing refund against the payment
  and adopt it rather than creating a second.
- **FR-008**: A payment that was authorized but never captured MUST be recorded
  as `skipped` and MUST NOT be retried.
- **FR-009**: A scheduled sweep MUST retry orders whose `refundStatus` is
  `pending` or `failed` and whose attempt count is below the configured
  maximum, and MUST stop retrying at that maximum.
- **FR-010**: The webhook handler MUST process `refund.processed` and
  `refund.failed` so a settled refund is reflected even if the original
  response was lost.
- **FR-011**: The kitchen queue query MUST return `Confirmed` and `Accepted`
  orders only; cancelled orders MUST be served by the cancelled-history query
  (`?status=Cancelled`) so the chef retains a record on the Cancelled tab
  without the On going list showing stale work.
- **FR-012**: The account-deletion ongoing-order gate MUST treat `Confirmed` and
  `Accepted` as ongoing and MUST NOT treat `Cancelled` as ongoing.
- **FR-013**: The cancel dialog on both the chef and customer screens MUST name
  the exact amount that will be refunded, and the confirm button MUST read
  "Cancel & Refund".
- **FR-014**: Chef-facing copy MUST state that the customer is refunded;
  customer-facing copy MUST state the destination and the typical settlement
  window.
- **FR-015**: All user-facing strings MUST come from
  `client/src/constants/strings.json` and MUST interpolate the amount from the
  order rather than hardcoding it.
- **FR-016**: Cancelling MUST remain impossible once the dialog is dismissed,
  and repeat taps while a cancel is in flight MUST be ignored.
- **FR-017**: The in-app Refund & Cancellation Policy MUST be updated to match
  the implemented behaviour.
- **FR-018**: The refund endpoints MUST NOT be gated on `REFUND_FEATURE`. The
  flag is a client UI gate; a disabled flag MUST NOT strand an order that is
  already cancelled but not yet refunded.

## Non-Functional Requirements

- Server business logic lives in services; routes contain definitions only.
- Refund operations MUST NOT throw to the HTTP layer; a provider failure is a
  recorded state, not a 500.
- Existing authentication, payment capture, notification, and order-listing
  behaviour MUST NOT change.
- Client and server tests, both typechecks, both lints, and both format checks
  MUST pass.

## Out of Scope

- Partial refunds or chef-entered refund amounts.
- Cancelling an `Accepted` (Preparing) order.
- A push notification when a refund is **completed**. The cancellation push
  announces that the refund has been initiated; reporting completion is a
  separate signal driven by `refundStatus`, not by the cancellation itself.
- A server-side kill switch on `REFUND_FEATURE`.
- Rendering refund state on the order card (optional stretch).
- Purging cancelled orders (they are currently retained indefinitely, which
  this feature depends on for refund discoverability).

## Acceptance Criteria

1. `PATCH /status` accepts `Accepted` and `Done`, rejects `Cancelled`, and
   stays chef-only.
2. `POST /cancel` succeeds for a chef or the owner, and returns `403` for any
   other authenticated caller.
3. A confirmed cancel issues a full refund of `amountPaise`.
4. A Razorpay outage still yields `200` with a `Cancelled` order and a queued
   refund; the sweep later completes it; no duplicate refund is ever created.
5. Both dialogs name the exact refund amount and confirm with "Cancel &
   Refund".
6. The kitchen queue returns `Confirmed` and `Accepted` orders; cancelled
   orders are returned by `?status=Cancelled` and appear only on the Cancelled
   tab.
7. The policy page no longer contradicts the implemented behaviour.
8. All quality gates pass.

## Dependencies

- Razorpay credentials already present in the environment.
- Spec 015 client work (feature flag, `Accepted`/`Cancelled` client types,
  confirmation dialogs) already merged.
