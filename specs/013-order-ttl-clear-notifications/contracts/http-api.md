# HTTP/API Contract: 013-order-ttl-clear-notifications

No routes change. The TTL + notification work is server-internal and client-internal.

## Affected behaviors (observable via existing routes)

### POST /api/v1/orders (place order — unchanged route)

Response unchanged (`{ order }`). Side effects now:

- User push: title "Order is Confirmed", body "Your order is confirmed · <items> (<total>)",
  delivered to the ordering device's FCM token (web or Android). Failure never fails/rolls back.
- Chef push: title "New order placed", body "<name> ordered: <items> (<total>)".

### PATCH/… mark order Done (existing route, unchanged shape)

Transition to `Done` also writes `completedAt` (ISO string) and `expireAt`
(Firestore Timestamp = completedAt + 48h) on the order document. Subsequent
attempts remain idempotent (`already-done` / `conflict`).

### POST /api/v1/users/fcm-token (unchanged)

Android registers its FCM device token with `kind: 'web'` (same delivery path as
browser tokens). No `'expo'` tokens are produced anymore; legacy records ignored.

## Firestore writes

| Operation | Write |
|-----------|-------|
| Order created | existing document + none of the new fields |
| Order → Done | `status:'Done'`, `completedAt`, `expireAt` (transactional) |
| TTL enable (once) | field policy `orders.expireAt` → ACTIVE |
| Backfill (once) | legacy `Done` orders get `expireAt = now + 48h` |

## Push delivery

FCM (`firebase-admin/messaging`) with 3-retry backoff for transient errors; Expo
push is not used for order notifications. Android display via notifee channel `orders`.