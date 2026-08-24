# HTTP API Contract: Orders & Payments

**Feature**: 008-razorpay-place-order | **Date**: 2026-08-24

Conventions inherited from the existing API (see `specs/007-add-menu-item-to-cart/contracts/http-api.md`):

- Base path: Express app mounted by Firebase Functions (local dev: `http://localhost:3000`).
- Success responses: 2xx with a JSON payload (no envelope).
- Error responses: `{ "error": { "code": ApiErrorCode, "message": string } }`.
- `ApiErrorCode` values used here already exist in `server/src/types/http.ts`: `VALIDATION`, `NOT_FOUND`, `CONFLICT`, `UNAUTHORIZED`, `INTERNAL`. No enum changes.
- Authentication: all three endpoints require `Authorization: Bearer <Firebase ID token>` (existing `requireAuth` middleware; resolves `req.uid`).

New env vars (server-only, Infisical-managed): `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`. Missing credentials surface as `INTERNAL` ("payment provider not configured") at request time.

---

## POST /api/v1/payments/order

Creates a Razorpay order for the current cart contents. The payable amount is
computed **server-side** from authoritative Firestore menu prices; client values
are never trusted. Amounts use integer paise.

**Request**

```json
{
  "items": [
    { "itemId": "egg-veggie-plate", "quantity": 2 },
    { "itemId": "flat-white", "quantity": 1 }
  ]
}
```

| Field | Rules |
|---|---|
| `items` | required, non-empty array |
| `items[].itemId` | required non-empty string |
| `items[].quantity` | required integer ≥ 1 |

Duplicate `itemId` entries are merged (quantities summed) before validation.

**Response 200**

```json
{
  "razorpayOrderId": "order_RB58MiP5SPFYyM",
  "keyId": "rzp_test_XXXXXXXXXXXX",
  "amountPaise": 2098,
  "currency": "INR",
  "displayTotal": "₹20.98"
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION` | Malformed body / empty items / quantity < 1 or non-integer |
| 401 | `UNAUTHORIZED` | Missing/expired ID token (`requireAuth`) |
| 404 | `NOT_FOUND` | Any `itemId` does not resolve to a menu item |
| 409 | `CONFLICT` | Any menu item is currently unavailable |
| 500 | `INTERNAL` | Provider unreachable/error, or Razorpay credentials not configured |

---

## POST /api/v1/orders

Verifies a completed payment and — only when the signature is genuine —
persists a Confirmed order. This is the sole write path to the `orders`
collection.

**Request**

```json
{
  "razorpayOrderId": "order_RB58MiP5SPFYyM",
  "razorpayPaymentId": "pay_29QQoUBi66xm2f",
  "razorpaySignature": "9ef4dffbfd490e7f8c47a2b5…"
}
```

All three fields: required, non-empty strings.

Server behavior:
1. Recompute `HMAC_SHA256(RAZORPAY_KEY_SECRET, razorpayOrderId + "|" + razorpayPaymentId)` (lowercase hex) and compare with `razorpaySignature` using a timing-safe equality check.
2. On mismatch → 400 `VALIDATION` ("Invalid payment signature"), **no write**.
3. On match → mint unique `ORD-####`, persist Order (status `Confirmed`, item snapshots captured at checkout-session time are re-derived from the same authoritative price read, `amountPaise`, `createdAt`, owning `uid`), return 201.

**Response 201**

```json
{
  "order": {
    "orderId": "ORD-2633",
    "uid": "firebase-uid-string",
    "status": "Confirmed",
    "createdAt": "2026-08-24T03:00:00.000Z",
    "items": [
      { "itemId": "egg-veggie-plate", "name": "Egg & Veggie Plate", "unitPriceRupees": 20, "quantity": 1, "lineAmountPaise": 2000 },
      { "itemId": "flat-white", "name": "Flat White", "unitPriceRupees": 4, "quantity": 1, "lineAmountPaise": 400 }
    ],
    "amountPaise": 2400,
    "currency": "INR"
  }
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION` | Missing/blank confirmation fields, or tampered/invalid signature (no order created) |
| 401 | `UNAUTHORIZED` | Missing/expired ID token |
| 500 | `INTERNAL` | Persistence failure after verification (no partial writes), or credentials not configured |

Note: an invalid signature and a missing field both return 400 but with distinct messages; neither creates an order (spec FR-020).

---

## GET /api/v1/orders

Lists the authenticated user's confirmed orders, newest first (server sorts by
`createdAt` descending).

**Response 200**

```json
{
  "orders": [
    {
      "orderId": "ORD-2633",
      "uid": "…",
      "status": "Confirmed",
      "createdAt": "2026-08-24T03:00:00.000Z",
      "items": [ /* same shape as above */ ],
      "amountPaise": 2400,
      "currency": "INR"
    },
    {
      "orderId": "ORD-3071",
      "createdAt": "2026-08-23T12:32:00.000Z",
      "items": [ /* … */ ],
      "amountPaise": 1848,
      "currency": "INR"
    }
  ]
}
```

Empty history returns `{ "orders": [] }`.

**Errors**

| Status | Code | When |
|---|---|---|
| 401 | `UNAUTHORIZED` | Missing/expired ID token |
| 500 | `INTERNAL` | Read failure |

---

## Client consumption map

| Endpoint | Client caller |
|---|---|
| `POST /api/v1/payments/order` | `features/payments/services/paymentsApi.createCheckoutSession()` |
| `POST /api/v1/orders` | `features/payments/services/paymentsApi.confirmAndCreateOrder()` |
| `GET /api/v1/orders` | `features/orders/services/ordersApi.listOrders()` |

All three go through `client/src/services/api/apiClient.ts` (extended with
optional Bearer-token support). The platform-specific sheet opening lives in
`features/payments/services/razorpayCheckout.ts` and consumes only the 200
payload of `POST /api/v1/payments/order`.
