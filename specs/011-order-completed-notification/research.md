# Research: Order Completed Notification

**Feature**: 011-order-completed-notification
**Date**: 2026-08-28

## Research Questions

### 1. Reuse Existing FCM Notification Infrastructure

**Decision**: Reuse the existing `server/src/services/notificationService.ts` (`sendWithRetry`, retry with backoff, stale-token cleanup) and `server/src/services/fcmTokenService.ts` (`getTokensByUid`).

**Rationale**:
- `sendWithRetry` already implements 3 retries with exponential backoff (1000ms, 2000ms, 4000ms) and invalid-token cleanup — exactly what FR-006/FR-007 require.
- The order-placed notification already targets a specific user via `getTokensByUid(order.uid)`, providing the exact user-only targeting mechanism needed (FR-010).
- Reuse avoids duplication (constitution principle XII).

**Implementation Approach**:
- Add a `buildOrderCompletedNotificationPayload(order)` helper and a `sendOrderCompletedNotification(order)` function in `notificationService.ts`.
- `sendOrderCompletedNotification` sends only to the owning user's tokens — no chef branch (unlike the order-placed variant).
- Reuse `sendWithRetry` for delivery.

### 2. Notification Trigger Integration Point

**Decision**: Trigger the completion notification in `orderService.markOrderDone` (`server/src/services/orderService.ts:269`), and only when `transitionOrderToDone` resolves to `'updated'`.

**Rationale**:
- `markOrderDone` is the single server-side point that maps the chef's request to the transactional status update.
- The atomic `transitionOrderToDone` return value already distinguishes the first successful transition (`'updated'`) from repeats (`'already-done'`) and missing orders (`'missing'`).

**Implementation Approach**:
- Only call `sendOrderCompletedNotification` when the outcome is `'updated'`. This satisfies FR-004 (trigger only after successful update), FR-005 (no notification when update fails), and FR-008 (no duplicates — repeats resolve to `'already-done'`/`'conflict'` and send nothing).
- Wrap the call in try/catch so a notification failure never fails the request or rolls back the order (FR-007).

**Alternatives Considered**:
- Firestore trigger on order status change: Rejected because duplicate handling would require separate dedup state; the existing atomic transaction already provides idempotency.
- Client-side trigger: Rejected because the client could be offline or reconnect after the transition.

### 3. User-Only Targeting (No Chef Notification)

**Decision**: The completion notification is sent only to `order.uid` via `getTokensByUid`. No chef is notified for this event.

**Rationale**:
- The chef is the actor who marks the order done; notifying them about their own action is redundant.
- Spec clarification (2026-08-28) confirms user-only targeting.

**Implementation Approach**:
- `sendOrderCompletedNotification(order)` reads tokens only via `getTokensByUid(order.uid)` and builds only user payloads.

### 4. Duplicate Prevention

**Decision**: Rely on the existing atomic transactional transition outcome to guarantee exactly-once notification.

**Rationale**:
- The 010 order-placed spec claimed duplicate prevention via "order ID tracking" but `notificationService.ts` does not implement any dedup. For completion, the transaction outcome provides dedup for the first time without extra state.
- `transitionOrderToDone` re-reads status inside a transaction and updates only when `Confirmed`; concurrent duplicate requests serialize, so only one call resolves `'updated'`.

**Implementation Approach**:
- Gate the notification on `outcome === 'updated'`. No additional dedup state is required.

### 5. Notification Content Structure

**Decision**: Define a user-completion payload with order ID, item names with quantities, total, and a clear "completed" title/body.

**Rationale**:
- Aligns with FR-002/FR-003.
- Reuses the same `data` shape as the order-placed user payload (`orderId`, `items`, `total`), consistent with existing client handling.

**Implementation Approach**:
- User payload: `{ title: "Order Ready", body: "Your order #ORD-XXXX is ready", data: { orderId, items, total } }`.
