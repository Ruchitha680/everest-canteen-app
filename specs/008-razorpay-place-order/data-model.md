# Data Model: Razorpay Checkout & Place Order

**Feature**: 008-razorpay-place-order | **Date**: 2026-08-24

All monetary amounts are **integer paise** in transit and storage (`amountPaise`);
rupee formatting (`₹N.NN`) happens only at the presentation boundary.

## Entities

### Order (Firestore `orders/{autoId}`)

A confirmed, immutable purchase record. Written exactly once, only after
server-side signature verification succeeds.

| Field | Type | Rules |
|---|---|---|
| `orderId` | string | Display reference `ORD-####` (1000–9999), unique across collection; minted server-side with collision retry |
| `uid` | string | Owning authenticated user; required; listing filter key |
| `status` | `'Confirmed'` | Only status in this feature (no transitions out) |
| `createdAt` | ISO-8601 timestamp | Server clock at confirmation |
| `items` | OrderLineItem[] | ≥1 entries; snapshot — never mutated by later menu changes |
| `amountPaise` | integer | > 0; equals paid provider amount |
| `currency` | `'INR'` | Fixed |

**Relationships**: belongs to one user (`uid`); derived from one PaymentAttempt;
independent of Cart after creation.

### OrderLineItem (embedded in Order.items)

Snapshot of one menu item inside an order.

| Field | Type | Rules |
|---|---|---|
| `itemId` | string | Reference to source menu item (informational post-purchase) |
| `name` | string | Snapshot of name at purchase time |
| `unitPriceRupees` | integer | Snapshot unit price as displayed (whole rupees today) |
| `quantity` | integer | ≥ 1 |
| `lineAmountPaise` | integer | = unitPriceRupees × 100 × quantity |

### PaymentAttempt (transient, NOT persisted in v1)

Lifecycle of one checkout try. Exists only in-flight; terminal outcomes leave no
trace except a confirmed Order (success) or nothing (cancel/fail/invalid).

```
Cart --[Place Order]--> created ──provider order created──> awaiting_result
awaiting_result ──verified signature──> CONFIRMED  → writes Order; client clears cart
awaiting_result ──user dismissed─────→ CANCELLED   → no write; cart intact
awaiting_result ──provider failure───→ FAILED      → no write; cart intact
awaiting_result ──bad/missing sig────→ INVALID     → 400 response; no write
any state ──double tap / retry while unresolved──→ ignored (single-flight guard)
```

### CheckoutSession (API response DTO, not stored)

| Field | Type | Notes |
|---|---|---|
| `razorpayOrderId` | string | Provider id (`order_…`) from Orders API |
| `keyId` | string | Public key id; sole client-side payment identifier |
| `amountPaise` | integer | Server-computed from authoritative prices |
| `currency` | `'INR'` | |
| `displayTotal` | string | Convenience: `"₹20.98"` preformatted for UI parity checks |

## Validation rules (enforced server-side)

1. Checkout request items: non-empty array; each `{itemId: non-empty string, quantity: integer ≥ 1}`.
2. Every `itemId` must resolve to an existing AND available `menuItems/{id}` → else 404 / 409 respectively (mirrors cart error mapping).
3. Confirmation request: all three Razorpay fields present, non-empty strings → else 400 VALIDATION.
4. Signature must match recomputed HMAC (timing-safe) → else 400 VALIDATION (message distinguishes invalid signature).
5. Authenticated session (Firebase ID token) required on all three endpoints → else 401 via existing `requireAuth`.
6. ORD-#### uniqueness enforced at write with bounded regeneration retries.

## State transitions

- **Order**: none (created directly in `Confirmed`; immutable).
- **PaymentAttempt**: see diagram above — single successful transition to
  CONFIRMED; all other terminals leave no persistent artifact.
- **Cart**: unchanged by failed attempts; cleared client-side ONLY after the
  confirm endpoint returns 201 (source of truth = server confirmation).
