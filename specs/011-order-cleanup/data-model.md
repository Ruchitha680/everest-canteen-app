# Data Model & State Transitions: 011-order-cleanup

Feature: Scheduled completed order cleanup at 10:00 PM IST.
Spec: [spec.md](./spec.md)

---

## Entity: Order (Firestore collection `orders`, auto-ID documents)

No schema changes. This feature reads and deletes existing documents.

| Field | Type | Cleanup Relevance |
|-------|------|-------------------|
| `orderId` | string | Identifies the document for deletion |
| `uid` | string | Not used by cleanup |
| `status` | `'Confirmed' \| 'Done'` | **Filter key**: only `'Done'` documents are deleted |
| `createdAt` | string | Not used by cleanup (no time-based filtering) |
| `items` | `OrderLineItem[]` | Not used by cleanup |
| `amountPaise` | number | Not used by cleanup |
| `currency` | `'INR'` | Not used by cleanup |

### Cleanup Query

```
collection('orders').where('status', '==', 'Done').limit(BATCH_SIZE)
```

Returns a batch of document references for deletion. Repeated until no more documents are returned.

### Deletion Method

Firestore batch operations: up to 500 deletes per batch. Each batch is committed atomically. Failed batches are logged but do not abort the overall cleanup.

---

## State transitions

No new transitions. Existing transitions remain:

```text
                    ┌──────────────────────────────────────────┐
                    │   (creation, spec 008 flow, unchanged)    │
                    ▼                                          │
            ┌───────────────┐   PATCH /orders/:id/status    ┌─────────┐
            │  'Confirmed'  │ ──── { status: 'Done' } ────▶ │  'Done' │
            │   (pending)   │      requireAuth+requireChef  │ (final) │
            └───────────────┘                               └─────────┘
                    │                                           │
                    │                                           │
                    │                                    10:00 PM IST:
                    │                                    DELETED from Firestore
```

The cleanup is not a state transition — it is a permanent removal of terminal-state documents.

---

## Type changes summary

| Location | Change |
|----------|--------|
| `server/src/types/order.ts` | None — `OrderStatus` already includes `'Done'` |
| `client/src/features/orders/types.ts` | None |
| `server/src/models/orderModel.ts` | Add `listDoneOrdersForDeletion(limit)` method |
| `server/src/services/cleanupService.ts` | New file — cleanup logic |
| `server/src/functions.ts` | Extend — add `scheduledCleanup` export |

No new types needed. Reuses existing `OrderDocument` and `OrderStatus`.
