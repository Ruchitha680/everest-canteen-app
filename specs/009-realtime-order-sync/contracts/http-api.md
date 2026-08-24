# HTTP API Contract: 009-realtime-order-sync

Single source of truth for the two new endpoints and the widened status
model. Base URL: `EXPO_PUBLIC_API_BASE_URL`. All bodies are JSON; all error
responses use the shared `failure()` envelope:

```json
{ "error": { "code": "<CODE>", "message": "<human readable>" } }
```

Codes: `VALIDATION` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403),
`NOT_FOUND` (404), `CONFLICT` (409), `INTERNAL` (500).

**Authentication**: both endpoints require `Authorization: Bearer <Firebase
ID token>` (`requireAuth`) **and** chef verification — the decoded token's
email must equal server env `CHEF_EMAIL` (`requireChef`). Customers keep
using the existing `GET /api/v1/orders` unchanged.

---

## GET /api/v1/kitchen/orders

Pending kitchen queue for the chef screen.

### Request

- Headers: `Authorization: Bearer <chef ID token>`
- Body: none
- Query params: none

### Response 200

```json
{
  "orders": [
    {
      "orderId": "ORD-4821",
      "uid": "8kQ2…",
      "status": "Confirmed",
      "createdAt": "2026-08-24T09:15:03.482Z",
      "items": [
        {
          "itemId": "momo-steam-veg",
          "name": "Steamed Veg Momos",
          "unitPriceRupees": 80,
          "quantity": 2,
          "lineAmountPaise": 16000
        }
      ],
      "amountPaise": 16000,
      "currency": "INR"
    }
  ]
}
```

Ordering: `createdAt` ascending, tiebreak `orderId` ascending (FR-003).
Contents: only `status == 'Confirmed'`.

### Errors

| Status | Code | When |
|--------|------|------|
| 401 | UNAUTHORIZED | Missing/invalid/expired token |
| 403 | FORBIDDEN | Valid token but caller is not the chef (email mismatch) |
| 500 | INTERNAL | Store failure |

---

## PATCH /api/v1/orders/:orderId/status

Complete exactly one pending order (chef only). The only legal transition is
`Confirmed → Done`.

### Request

- Headers: `Authorization: Bearer <chef ID token>`
- Path param: `orderId` — e.g. `ORD-4821`
- Body:

```json
{ "status": "Done" }
```

### Response 200

The updated order document (same shape as queue entries, now
`"status": "Done"`):

```json
{ "order": { "orderId": "ORD-4821", "status": "Done", "…": "…" } }
```

### Errors

| Status | Code | When |
|--------|------|------|
| 400 | VALIDATION | Body missing / `status` not exactly `'Done'` / malformed JSON |
| 401 | UNAUTHORIZED | Missing/invalid/expired token |
| 403 | FORBIDDEN | Caller is not the chef |
| 404 | NOT_FOUND | No order with that `orderId` |
| 409 | CONFLICT | Order already `'Done'` (repeat/raced submission) — treated as success-noop by the client |
| 500 | INTERNAL | Store failure |

Concurrency: implemented as a Firestore transaction that re-reads the order
before writing, so simultaneous submissions yield one 200 and the rest 409.

---

## Unchanged endpoints consumed by this feature

| Endpoint | Change |
|----------|--------|
| `POST /api/v1/orders`, `GET /api/v1/orders` | None. `GET` responses may now contain `status: 'Done'` rows — clients must render real status (FR-012) |
| `POST /api/v1/payments/order` | None |

## Widened response field

`status`: was `'Confirmed'` (only value) → now `'Confirmed' | 'Done'`.
Applies to every payload containing an order document.

---

## Client consumption map

| Contract element | Client caller | Screen |
|------------------|---------------|--------|
| `GET /kitchen/orders` | `features/kitchen/services/kitchenApi.ts → fetchPendingKitchenQueue(token)` (Android poll + cache hydrate) | KitchenScreen (chef) |
| `PATCH /orders/:orderId/status` | `features/kitchen/services/kitchenApi.ts → markOrderDone(token, orderId)` | KitchenScreen Mark-as-Done button |
| Web realtime queue channel | Firestore snapshot on `orders where status=='Confirmed' orderBy createdAt asc` via `kitchenQueueStorage.ts` | KitchenScreen (chef, web) |
| Customer live updates | Firestore snapshot on own-orders query via new `features/orders/services/orderRealtime.ts` + `userOrdersStorage.ts`; REST `GET /orders` remains initial/reconnect fetch | OrdersScreen ongoing/delivered tabs |

Client error mapping (`apiClient.ApiErrorCode`): union extended with
`UNAUTHORIZED` (→ sign-in-required notice per existing expired-session
handling) and `FORBIDDEN` (→ access-denied notice); `CONFLICT` handled as
silent convergence on mark-done.
