# API Contracts: Order Completed Notification

**Feature**: 011-order-completed-notification
**Date**: 2026-08-28

## New Endpoints

None. This feature is triggered as a side effect of the existing completion endpoint.

## Modified Endpoints

### PATCH `/api/v1/orders/:orderId/status` (existing)

No change to the request/response contract. After a successful `Confirmed → Done` transition, the server triggers a completion notification to the owning user as a side effect.

**Side Effect**:
- Server sends an FCM notification to the owning user only (`order.uid`) after the status is successfully updated.
- Notification is triggered only on the first successful `'updated'` transition; repeated attempts (`'conflict'`) do not send a notification.
- Notification failures are logged but do not affect the response.
- Response remains unchanged: `{ order: OrderDocument }` (or `404` / `409` per existing contract).

## Internal Service Contracts

### NotificationService

```typescript
interface NotificationService {
  sendOrderCompletedNotification(order: OrderDocument): Promise<void>;
}
```

**Behavior**:
- Retrieves the owning user's FCM tokens from `users/{order.uid}.fcmTokens`
- Builds the user-completed payload (`title: "Order Ready"`, `body`, `data: { orderId, items, total }`)
- Sends via Firebase Admin SDK `messaging().sendEach()`
- Retries failed deliveries up to 3 times with exponential backoff
- Removes invalid tokens from the user profile on `registration-token-not-registered` error
- Never throws to the caller (failures are logged and swallowed)

### OrderService

```typescript
markOrderDone(orderId: string, rawBody: unknown): Promise<OrderDoneResult>;
```

**Behavior** (extended):
- Triggers `sendOrderCompletedNotification` only when `transitionOrderToDone` resolves to `'updated'`
- Does NOT notify on `'missing'` (not-found) or `'already-done'` (conflict) — prevents duplicates
- Wraps the notification call in try/catch so notification failure never fails the request or rolls back the order
