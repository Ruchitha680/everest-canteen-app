# Quickstart: Order Placed Notification

**Feature**: 010-order-placed-notification
**Date**: 2026-08-25

## Overview

This feature sends FCM push notifications to the user and chef when an order is successfully placed.

## Prerequisites

1. Firebase project with Cloud Messaging enabled
2. `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` environment variable configured
3. Firebase Admin SDK initialized with service account (already configured)

## Implementation Steps

### 1. Client: Register FCM Token

**Files to create/modify**:
- `client/src/features/notifications/services/fcmTokenService.ts` - Token registration logic
- `client/src/features/notifications/hooks/useFCMToken.ts` - Hook to register token on app launch
- `client/src/app/_layout.tsx` - Integrate token registration

**Key actions**:
- Request notification permission using `expo-notifications`
- Get device FCM token via `getDevicePushTokenAsync()`
- Send token to server via `POST /api/v1/users/fcm-token`
- Listen for token refresh and update server

### 2. Server: FCM Token Management

**Files to create/modify**:
- `server/src/services/fcmTokenService.ts` - Token CRUD operations
- `server/src/controllers/fcmTokenController.ts` - HTTP handlers
- `server/src/routes/index.ts` - Register new routes
- `server/src/models/userModel.ts` - Add `fcmTokens` field handling

**Key actions**:
- Add `registerToken`, `removeToken`, `getTokensByUid` methods
- Add controller for `POST /api/v1/users/fcm-token` and `DELETE /api/v1/users/fcm-token`
- Update user profile to include `fcmTokens` array

### 3. Server: Notification Service

**Files to create/modify**:
- `server/src/services/notificationService.ts` - Core notification logic
- `server/src/services/orderService.ts` - Integrate notification trigger

**Key actions**:
- Implement `sendOrderPlacedNotification()` method
- Build notification payloads for user and chef
- Send via `messaging().sendEach()`
- Implement retry with exponential backoff (3 attempts)
- Handle invalid token cleanup

### 4. Server: Integrate with Order Creation

**Files to modify**:
- `server/src/services/orderService.ts` - Add notification trigger after order creation

**Key actions**:
- After `orderModel.createOrder()` succeeds, call `notificationService.sendOrderPlacedNotification()`
- Wrap in try-catch to ensure notification failures don't affect order creation

### 5. Client: Notification Display (Optional Enhancement)

**Files to create/modify**:
- `client/src/features/notifications/services/notificationHandler.ts` - Handle incoming notifications
- `client/src/app/_layout.tsx` - Register notification listeners

**Key actions**:
- Set up `NotificationReceivedListener` for foreground notifications
- Set up `NotificationResponseListener` for tap-to-open
- Display in-app notification banner when order is placed

## Testing

### Unit Tests
- `server/src/services/notificationService.test.ts` - Test notification sending and retry logic
- `server/src/services/fcmTokenService.test.ts` - Test token registration and cleanup
- `client/src/features/notifications/services/fcmTokenService.test.ts` - Test client token service

### Integration Tests
- `server/src/services/orderService.test.ts` - Test order creation triggers notification
- `server/src/controllers/fcmTokenController.test.ts` - Test API endpoints

### Contract Tests
- `server/src/contracts/notification.contract.test.ts` - Test API contracts

## Environment Variables

```bash
# Client (already configured)
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=<sender-id>

# Server (already configured)
FIREBASE_SERVICE_ACCOUNT=<service-account-json>
```

## Success Criteria Verification

- [ ] SC-001: Place order → user and chef receive notifications
- [ ] SC-002: Fail order creation → no notifications sent
- [ ] SC-003: Trigger same order event multiple times → one notification per recipient
- [ ] SC-004: Disable notification service → order still succeeds
- [ ] SC-005: Notifications delivered within 30 seconds
- [ ] SC-006: Failed notifications retried up to 3 times
