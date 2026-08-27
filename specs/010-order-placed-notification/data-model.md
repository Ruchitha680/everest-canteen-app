# Data Model: Order Placed Notification

**Feature**: 010-order-placed-notification
**Date**: 2026-08-25

## Entity Overview

This feature extends existing entities (User, Order) and introduces no new top-level entities. Notification metadata is stored within the user profile.

## Extended Entities

### User Profile (`users/{uid}`)

Adds FCM token storage to the existing user profile document.

| Field | Type | Description | Required |
|-------|------|-------------|----------|
| uid | string | User ID (matches Firebase Auth UID) | Yes |
| email | string | User email | Yes |
| displayName | string | User's display name (username for chef notifications) | Yes |
| role | string | User role: `'user'` or `'chef'` | Yes |
| fcmTokens | string[] | Array of FCM device tokens for push notifications | No |
| notificationsEnabled | boolean | User's notification preference | Yes |

**Validation Rules**:
- `fcmTokens` must be non-empty array of strings when present
- Each token must be a valid FCM registration token format
- Tokens are unique per device; duplicate tokens are rejected

**State Transitions**:
- Token added on app launch or permission grant
- Token removed on logout or when FCM reports `registration-token-not-registered`

### Order (`orders/{orderId}`)

No structural changes to the Order entity. Notification is triggered after order creation.

| Field | Type | Description | Required |
|-------|------|-------------|----------|
| orderId | string | Unique order identifier (e.g., `ORD-XXXX`) | Yes |
| uid | string | User ID who placed the order | Yes |
| items | OrderLineItem[] | Order items with quantities | Yes |
| total | number | Total amount in paise | Yes |
| status | OrderStatus | `'Confirmed'` or `'Done'` | Yes |
| createdAt | Timestamp | Order creation timestamp | Yes |

**Notification Trigger**:
- Notifications are sent after `status` is set to `'Confirmed'` and document is written to Firestore
- No changes to order lifecycle for this feature

## Notification Payload Structure

### User Notification

```typescript
{
  title: "Order Confirmed",
  body: `Order #${orderId} placed successfully`,
  data: {
    orderId: string,
    items: string,        // JSON stringified OrderLineItem[]
    total: string         // Total in paise as string
  }
}
```

### Chef Notification

```typescript
{
  title: "New Order",
  body: `Order #${orderId} from ${username}`,
  data: {
    orderId: string,
    items: string,        // JSON stringified OrderLineItem[]
    total: string,        // Total in paise as string
    username: string      // Customer's display name
  }
}
```

## Relationships

```
User (1) ──has many──> FCM Tokens (device registrations)
User (1) ──places──> Orders (many)
Order (many) ──triggers──> Notifications (2: one to user, one to chef)
```

## Firestore Collections

| Collection | Document ID | Purpose |
|------------|-------------|---------|
| `users` | `{uid}` | User profile with `fcmTokens` array |
| `orders` | `{orderId}` | Order documents (existing) |

No new collections are required for this feature.
