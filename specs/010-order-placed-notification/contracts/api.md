# API Contracts: Order Placed Notification

**Feature**: 010-order-placed-notification
**Date**: 2026-08-25

## New Endpoints

### POST `/api/v1/users/fcm-token`

Register or update FCM token for the authenticated user.

**Request**:
```typescript
{
  token: string;  // FCM device registration token
}
```

**Response (200)**:
```typescript
{
  ok: true;
  message: string;
}
```

**Response (400)**:
```typescript
{
  ok: false;
  error: {
    code: "INVALID_TOKEN";
    message: string;
  }
}
```

**Response (401)**:
```typescript
{
  ok: false;
  error: {
    code: "UNAUTHENTICATED";
    message: string;
  }
}
```

**Auth**: `requireAuth` middleware

**Behavior**:
- Adds token to user's `fcmTokens` array if not already present
- If token already exists, no-op (returns success)
- Maximum 5 tokens per user (oldest removed if exceeded)

---

### DELETE `/api/v1/users/fcm-token`

Remove an FCM token for the authenticated user.

**Request**:
```typescript
{
  token: string;  // FCM device registration token to remove
}
```

**Response (200)**:
```typescript
{
  ok: true;
  message: string;
}
```

**Auth**: `requireAuth` middleware

**Behavior**:
- Removes token from user's `fcmTokens` array
- No-op if token not found

---

## Modified Endpoints

### POST `/api/v1/orders` (existing)

No changes to the endpoint contract. After successful order creation, the server triggers notification sending as a side effect.

**Side Effect**:
- Server sends FCM notifications to user and chef after order is created
- Notification failures are logged but do not affect the response
- Response remains unchanged: `{ order: OrderDocument }`

---

## Internal Service Contracts

### NotificationService

```typescript
interface NotificationService {
  sendOrderPlacedNotification(
    order: OrderDocument,
    user: UserDocument
  ): Promise<void>;
}
```

**Behavior**:
- Retrieves user's FCM tokens from `users/{uid}.fcmTokens`
- Retrieves chef's FCM token from `config/chefEmail` or chef's profile
- Builds notification payloads (different for user vs chef)
- Sends via Firebase Admin SDK `messaging().sendEach()`
- Retries failed deliveries up to 3 times with exponential backoff
- Removes invalid tokens from user profile on `registration-token-not-registered` error

### FCMTokenService

```typescript
interface FCMTokenService {
  registerToken(uid: string, token: string): Promise<void>;
  removeToken(uid: string, token: string): Promise<void>;
  getTokensByUid(uid: string): Promise<string[]>;
}
```

**Behavior**:
- `registerToken`: Adds token to user's `fcmTokens` array (max 5, deduplicates)
- `removeToken`: Removes token from user's `fcmTokens` array
- `getTokensByUid`: Returns all FCM tokens for a user
