# Contract: Order document / order responses — cooking request field

**Status**: additive, optional field on line items. Affects every surface that returns an
order: `GET /api/v1/orders`, kitchen list, `POST /api/v1/orders` (confirm), payment
resolve, realtime SSE payloads, and the webhook-built Firestore document.

## Line item shape (server, `OrderLineItem`)

```jsonc
{
  "itemId": "drinks-lassi",
  "name": "Lassi",
  "unitPriceRupees": 30,
  "quantity": 2,
  "lineAmountPaise": 6000,
  "cookingRequest": "less sweet, no ice"   // NEW — optional; OMITTED when no request
}
```

## Rules

| Rule | Behaviour |
|------|-----------|
| Field present | Non-empty trimmed string (≤ 200 chars), copied verbatim from the payment intent |
| No request | Field **omitted** (not `""`, not `null`) — consumers must treat missing as "no request" |
| Order-level request | Not supported — requests are strictly per line item (FR-006) |
| Mutability | Never changes after order creation (FR-016) |

## Client consumption (`OrderSummary.items` → `OrderCard`)

- `line.cookingRequest` optional string; absent ⇒ no request block rendered (FR-010).
- `orderSummaryGuard.isOrderSummary` is **unchanged** — it validates only
  `Array.isArray(items)`, so orders with or without the field pass identically
  (cached-list safety preserved).

## Notification contract — NO CHANGE

New-order / accepted / completed push payloads remain byte-identical (clarification Q5).
Cooking requests are surfaced only through the Chef's Orders screen data path.

## Backward compatibility

| Scenario | Result |
|----------|--------|
| Legacy order (created before feature) | Field absent on every read path; renders exactly as today |
| New order, no requests | Field absent; order JSON identical to today (SC-004) |
| New order, with requests | Field present on the owning line only (SC-002) |
