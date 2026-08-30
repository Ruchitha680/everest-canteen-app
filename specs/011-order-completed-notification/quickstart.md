# Quickstart: Order Completed Notification

**Feature**: 011-order-completed-notification
**Date**: 2026-08-28

## Overview

This feature sends an FCM push notification to the owning user when the chef marks their order as done. It extends the existing server-side order completion flow and reuses the existing FCM notification infrastructure.

## Prerequisites

1. Firebase project with Cloud Messaging enabled (already configured).
2. Firebase Admin SDK initialized with service account (already configured).
3. Existing order completion endpoint `PATCH /api/v1/orders/:orderId/status` (already implemented, spec 009).
4. Existing notification infrastructure `server/src/services/notificationService.ts` and `server/src/services/fcmTokenService.ts` (already implemented, spec 010).

## Implementation Steps

### 1. Server: Notification Service

**File to modify**:
- `server/src/services/notificationService.ts`

**Key actions**:
- Add `buildOrderCompletedNotificationPayload(order)` — user payload with title "Order Ready", body "Your order #<id> is ready", and `data: { orderId, items, total }`.
- Add `sendOrderCompletedNotification(order)` that looks up the owning user's tokens via `getTokensByUid(order.uid)`, builds user payloads, and sends via `sendWithRetry`. No chef branch.

### 2. Server: Integrate with Order Completion

**File to modify**:
- `server/src/services/orderService.ts`

**Key actions**:
- In `markOrderDone`, after `transitionOrderToDone` resolves to `'updated'`, call `notificationService.sendOrderCompletedNotification(found.data)`.
- Do NOT call it on `'missing'` or `'already-done'` (prevents duplicate notifications).
- Wrap the call in try/catch so notification failures don't affect the order status.

### 3. Tests (TDD)

**Files to create/modify**:
- `server/src/services/notificationService.test.ts` — new: test completed payload + sending
- `server/src/services/orderService.test.ts` — extend `markOrderDone` suite: notifies on `updated`, not on `missing`/`already-done`, swallows notification errors

## Testing

### Unit Tests
- `server/src/services/notificationService.test.ts` - Test the completed notification payload and delivery to user tokens only.

### Service Tests
- `server/src/services/orderService.test.ts` - Test that `markOrderDone` triggers the notification only on the first successful transition and never on conflict/missing, and that notification failure does not fail the order.

## Environment Variables

No new environment variables are required. Existing `FIREBASE_SERVICE_ACCOUNT` (server) is used.

## Success Criteria Verification

- [ ] SC-001: Mark order done → owning user receives notification
- [ ] SC-002: Failed status update → no notification sent
- [ ] SC-003: Repeat/concurrent completion → one notification per order
- [ ] SC-004: Disable notification service → order status still updates to `Done`
- [ ] SC-005: Notification delivered within 30 seconds
- [ ] SC-006: Failed notifications retried up to 3 times
