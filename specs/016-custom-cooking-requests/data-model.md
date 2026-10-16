# Phase 1 Data Model: Custom Cooking Requests on Orders

## Entities

### 1. CartCookingRequests (client-local, pre-checkout)

| Attribute | Type | Rules / Validation | Source |
|-----------|------|--------------------|--------|
| (key) `itemId` | `string` | Must match an item with quantity > 0 in `CartQuantities`; one entry max (object key) | `CartContext.requests` |
| (value) request text | `string` | Trimmed; empty/whitespace-only ⇒ entry removed (never stored); ≤ 200 chars enforced at input (`maxLength`) | Popup Save |

- **Storage**: AsyncStorage key `cartRequests:<userId>` (or `cartRequests:guest`), JSON
  object of string→string. **Never** sent to `PUT/GET /api/v1/cart`.
- **Relationships**: 0..1 request per cart item; entry exists only while the item has
  quantity > 0.
- **Transitions**:
  - `absent → present` — Save with non-empty text (popup, FR-003).
  - `present → present` — Save with edited text (FR-013).
  - `present → absent` — Save with empty/whitespace (FR-004); item removed (FR-015);
    quantity decays to 0; hydration prune (R7); order placed (`cart.reset()`).
  - Cleared wholesale on `CartContext.reset()` after successful order placement.
- **Immutability**: Once the order is placed, no path mutates it (FR-016).

### 2. CartLine (client, cart review — extended)

Existing entity in `client/src/features/orders/types.ts`.

| Field | Type | Change |
|-------|------|--------|
| `cookingRequest` | `string \| null` | **NEW**, optional-in-practice: `cart.requests[id] ?? null` |

- Populated by `useCartLines`; drives both the saved-request display and the popup pre-fill
  source (via cart context). No other field changes; totals math untouched (FR-012).

### 3. CheckoutItemRequest (wire, client → server) — extended

Existing entity in `server/src/types/payments.ts`.

| Field | Type | Change |
|-------|------|--------|
| `cookingRequest` | `string \| undefined` | **NEW**, optional |

- Emitted by `paymentsApi.createCheckoutSession` when a request is present.
- **Server validation** (in `mergeAndValidateItems`): must be string if present; trim;
  ≤ 200 chars; empty after trim ⇒ dropped; duplicate `itemId` with conflicting non-empty
  requests ⇒ `CheckoutValidationError` (400 VALIDATION).

### 4. PaymentIntentItem (server, paid snapshot) — extended

| Field | Type | Change |
|-------|------|--------|
| `cookingRequest` | `string \| undefined` | **NEW**, optional; set only when non-empty after trim |

- Written once at `createPaymentIntent` during checkout; never mutated afterwards → the
  request is frozen with the charged items (FR-016).

### 5. OrderLineItem (server + client, placed order) — extended

Server (`server/src/types/order.ts`) and client (`client/src/features/orders/types.ts`)
in parallel:

| Field | Type | Change |
|-------|------|--------|
| `cookingRequest` | `string \| undefined` (server) / `?: string` (client) | **NEW**, optional; omitted entirely when no request |

- Built in `createOrderForPaidIntent` from the intent entry — the only order-construction
  site (covers client confirm, resolve retries, webhook).
- **No state transitions**: line items are immutable after creation.
- Rendered by `OrderCard` beneath each line; highlighted presentation (FR-008).

## Validation Rules Summary

| # | Rule | Enforced at | Spec ref |
|---|------|-------------|----------|
| V1 | Free text, any characters incl. emoji/line breaks | Input (no charset filter) | Q3 |
| V2 | ≤ 200 chars | Client `maxLength` + server length check | FR-017 |
| V3 | Empty/whitespace ⇒ no request stored | Client save + server trim-drop | FR-004 |
| V4 | One request per cart item | Object-keyed map | FR-006 |
| V5 | Conflicting duplicates ⇒ 400 | Server `mergeAndValidateItems` | R3 |
| V6 | Request follows item removal | Context remove/prune | FR-015 |
| V7 | Immutable post-placement | Architectural (intent snapshot) | FR-016 |

## State Transitions (request lifecycle)

```text
[no request] --Save(text)--> [saved: text] --Edit+Save--> [saved: new text]
     ^                          |  ^
     |                          |  |
     +--Save(empty)-- [saved: text]  |
     +--item removed / qty 0 -------+
     +--cart.reset() after order placed
                                |
                     [order placed] --(intent snapshot)--> OrderLineItem.cookingRequest
                                                           (immutable, chef/customer views)
```

## Legacy / Compatibility

- Orders without the field: `cookingRequest === undefined` → render nothing (no empty
  placeholder, FR-010). `isOrderSummary` unchanged (items are only checked as an array —
  R6).
- Carts persisted before this feature: `cartRequests:<uid>` missing → `{}` (default).
- Firestore: optional field, no migration; TTL purge and list queries unaffected.
