# Data Model & State Transitions: 009-realtime-order-sync

Feature: Real-time order sync between customer and chef.
Spec: [spec.md](./spec.md) · Contracts: [contracts/http-api.md](./contracts/http-api.md)

---

## Entity: Order (Firestore collection `orders`, auto-ID documents)

Existing entity from spec 008; this feature widens `status` only.
**No migration**: pre-feature documents already hold `status: 'Confirmed'`
and remain valid pending orders (spec Assumptions).

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `orderId` | string | Format `ORD-####` (1000–9999), unique across collection | Minted by `mintOrderId()` at creation; business reference shown in both UIs; queue sort tiebreaker |
| `uid` | string | Non-empty; Firebase Auth uid of the ordering customer | Ownership: customer-scoped reads (`resource.data.uid == request.auth.uid`) and customer list endpoint |
| `status` | `'Confirmed' \| 'Done'` | Exactly two values (**widened by this feature**) | Only legal transition: `Confirmed → Done`; enforced server-side transactionally |
| `createdAt` | string | ISO 8601 UTC timestamp | Set once at creation, immutable; primary queue sort key ascending |
| `items` | `OrderLineItem[]` | ≥1 entry | Frozen snapshot from the server-side cart at payment confirmation |
| `amountPaise` | number | Integer paise > 0 | Sum of line amounts; display divides by 100 |
| `currency` | `'INR'` | Literal | Fixed |

### OrderLineItem (embedded array element — unchanged)

| Field | Type | Constraints |
|-------|------|-------------|
| `itemId` | string | Menu item reference at purchase time |
| `name` | string | Display name snapshot |
| `unitPriceRupees` | number | Snapshot unit price |
| `quantity` | number | ≥1 |
| `lineAmountPaise` | number | `round(unitPriceRupees * 100) * quantity` |

### Validation rules introduced by this feature

1. Status transition body must be exactly `{ status: 'Done' }` — missing,
   extra-typed, or other-valued `status` → `400 VALIDATION`.
2. Target order must exist → else `404 NOT_FOUND`.
3. Transition only from `'Confirmed'`; a second attempt → `409 CONFLICT`
   (idempotent-feeling convergence per FR-008).
4. Caller must pass `requireAuth` (valid Firebase ID token) **and**
   `requireChef` (token email equals configured chef email) for both new
   endpoints → else `401 UNAUTHORIZED` / `403 FORBIDDEN`.
5. Client SDK writes to `orders` remain impossible (rules
   `allow write: if false`) — all writes flow through the Express/Admin path.

---

## Entity: ChefEmailConfig (Firestore doc `config/chefEmail`)

New single-document configuration consumed by security rules.

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `email` | string | Lower-cased chef sign-in email | Must equal server env `CHEF_EMAIL`; read via rules `get()` to authorize chef reads of `orders`. Setup-seeded (quickstart.md); not written by app code |

Read access: authenticated clients (`allow get`). Write access: none from
clients — seeded once via console/script like `config/serviceStatus`.

---

## Derived view: Kitchen Queue

Not stored anywhere. Definition: all `orders` where `status == 'Confirmed'`,
sorted by `createdAt` ascending, tiebroken by `orderId` ascending
(deterministic under identical timestamps — spec Edge Cases). Delivered on:

- Web: realtime query snapshot.
- Android + fallback: `GET /api/v1/kitchen/orders` (server applies the same
  definition).

Client cache: AsyncStorage key `kitchen.queue.v1` holding the last known
queue JSON; hydrates first paint, survives offline, converges on next update
(never resurrects completed orders because the authoritative channel always
sends the full pending set).

## Derived view: Customer order lists

Ongoing = own orders with `status == 'Confirmed'`, newest-first
(`createdAt desc`, existing behavior). Delivered = own orders with
`status == 'Done'`, newest-first. Cache key `orders.user.v1`.

---

## State transitions

```text
                    ┌──────────────────────────────────────────┐
                    │   (creation, spec 008 flow, unchanged)    │
                    ▼                                          │
            ┌───────────────┐   PATCH /orders/:id/status    ┌─────────┐
            │  'Confirmed'  │ ──── { status: 'Done' } ────▶ │  'Done' │
            │   (pending)   │      requireAuth+requireChef  │ (final) │
            └───────────────┘                               └─────────┘
                    │                                           │
                    │ any other mutation attempt:               │ repeat attempts:
                    │  none defined                             │ 409 CONFLICT (no-op)
                    │ unknown orderId:                          │
                    │  404 NOT_FOUND                            │
```

Transition guarantees (FR-006/008/014):

- Exactly-once effect: Firestore `runTransaction` re-reads status inside the
  transaction; concurrent racers produce one success + one `409`.
- Terminality: `'Done'` has no outgoing edges in any client view — caches
  converge forward only.
- No other field mutates after creation (items/amount/uid/createdAt are
  frozen snapshots).

---

## Type changes summary (mirrored pairs, pinned by contract)

| Location | Change |
|----------|--------|
| `server/src/types/order.ts` | `export type OrderStatus = 'Confirmed' \| 'Done';` |
| `client/src/features/orders/types.ts` | same widening (OrderSummary.status) |
| `server/src/types/http.ts` | no change (`AuthenticatedRequest.uid` reused) |
| `client/src/services/api/apiClient.ts` | `ApiErrorCode` union += `'UNAUTHORIZED' \| 'FORBIDDEN'` |

Cross-feature reuse: `features/kitchen/` imports order types type-only from
`features/orders/types.ts` — no duplicated shapes (Principle VI).
