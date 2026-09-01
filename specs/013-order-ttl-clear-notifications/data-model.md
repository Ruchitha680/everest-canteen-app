# Data Model & State Transitions: 013-order-ttl-clear-notifications

Feature: Order TTL cleanup (72h after Done) + clear FCM order notifications.
Spec: [spec.md](./spec.md)

---

## Entity: Order (Firestore collection `orders`, auto-ID documents)

### Schema changes (additive)

| Field | Type | Notes |
|-------|------|-------|
| `orderId` | string | Unchanged |
| `uid` | string | Unchanged |
| `userName?` / `userPhone?` | string | Unchanged |
| `status` | `'Confirmed' \| 'Done'` | Unchanged |
| `createdAt` | string (ISO) | Unchanged |
| `completedAt?` | string (ISO) | **NEW** — written when the order transitions to `Done` |
| `expireAt?` | Firestore `Timestamp` | **NEW** — `completedAt + 72h`; drives Firestore TTL deletion |
| `items` | `OrderLineItem[]` | Unchanged |
| `amountPaise` | number | Unchanged |
| `currency` | `'INR'` | Unchanged |

### Additive rules

- `Confirmed` orders: `completedAt` / `expireAt` **absent** — TTL must never touch ongoing orders.
- `Done` orders: both fields **present**; `expireAt` is exactly 72h after `completedAt`.
- Legacy `Done` orders (created before this feature): receive `expireAt = now + 72h` via one-time backfill so they are not stranded.

### Commit path

Single transactional update in `transitionOrderToDone`:

```
tx.update(ref, { status: 'Done', completedAt: <now ISO>, expireAt: <Timestamp.now() + 72h> })
```

## Firestore TTL policy

| Property | Value |
|----------|-------|
| Collection group | `orders` |
| Field | `expireAt` |
| Policy state | `ACTIVE` |
| Retention after field value | 72h after the value stored (field includes the +72h offset) |

Enabled via `scripts/enable-order-ttl.mjs` (REST `PATCH` on the field resource using a bearer token minted from the firebase-admin service-account credential). TTL deletion is server-managed by Firestore; client `onSnapshot` subscriptions reflect removal automatically, and deletion does not traverse Firestore security rules.

## Push token model (no schema change)

`NotificationTokenKind = 'web' | 'expo'` is re-used: web browser FCM tokens stay `'web'`; **Android FCM device tokens are also stored as `'web'`** so the existing firebase-admin `messaging.send` path delivers to both without new kinds. `'expo'` tokens stop being produced (Android migrates off `expo-notifications`); legacy `'expo'` records are simply ignored by the order/ticket paths.