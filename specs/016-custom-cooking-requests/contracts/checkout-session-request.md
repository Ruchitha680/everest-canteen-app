# Contract: POST /api/v1/payments/order (checkout session) — cooking request extension

**Status**: additive, backward compatible. Unchanged for clients that omit the field.

## Request

`Content-Type: application/json` · `Authorization: Bearer <idToken>` (existing `requireAuth`)

```jsonc
{
  "items": [
    {
      "itemId": "drinks-lassi",        // required, unchanged
      "quantity": 2,                    // required, integer >= 1, unchanged
      "cookingRequest": "less sweet, no ice"   // NEW — optional string
    }
  ]
}
```

### Field rules (server-validated in `mergeAndValidateItems`)

| Rule | Behaviour on violation |
|------|------------------------|
| `cookingRequest` absent | OK — line carries no request |
| Not a string | `400 VALIDATION` (`CheckoutValidationError`) |
| Trimmed length > 200 | `400 VALIDATION` |
| Empty / whitespace-only after trim | Field dropped (treated as absent) — no error |
| Two entries with same `itemId` and *different non-empty* requests | `400 VALIDATION` |
| Two entries with same `itemId`, one empty + one non-empty | Non-empty kept, quantities merged (existing merge) |

## Effect

The trimmed request is stored on `PaymentIntentItem.cookingRequest` inside the payment
intent (paid snapshot) and later copied to `OrderLineItem.cookingRequest` by
`createOrderForPaidIntent`. **No price/amount field changes** — `amountPaise` computation
is identical with or without requests.

## Errors (unchanged shape)

```json
{ "error": { "code": "VALIDATION", "message": "..." } }
```

## Compatibility matrix

| Client sends | Server behaviour |
|--------------|------------------|
| No `cookingRequest` (old client) | Identical to today |
| Valid request | Stored on intent → order |
| Over-length / conflicting | 400 — checkout blocked before payment (no charge) |
