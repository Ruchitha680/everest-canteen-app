# Data Model: Order Completed Notification

**Feature**: 011-order-completed-notification
**Date**: 2026-08-28

## Entity Overview

This feature extends the existing Order lifecycle and introduces no new top-level entities. FCM tokens are already stored on the user profile. No Firestore schema changes are required.

## Extended Entities

### Order (`orders/{docId}`)

No structural changes. The completion notification is triggered as a side effect of the transactional `Confirmed → Done` transition.

| Field | Type | Description | Required |
|-------|------|-------------|----------|
| orderId | string | Unique order identifier (e.g., `ORD-XXXX`) | Yes |
| uid | string | User ID who placed the order | Yes |
| userName? | string | Customer name snapshot | No |
| userPhone? | string | Customer phone snapshot | No |
| status | OrderStatus | `'Confirmed'` (pending) or `'Done'` (completed) | Yes |
| createdAt | string | ISO 8601 UTC creation timestamp | Yes |
| items | OrderLineItem[] | Order items with quantities | Yes |
| amountPaise | number | Total amount in paise | Yes |
| currency | 'INR' | Currency | Yes |

**Notification Trigger**:
- Notifications are sent only after `status` is set to `'Done'` (first successful transition only).
- No changes to the order lifecycle for this feature.

## Notification Payload Structure

### User Completed Notification

```typescript
{
  title: "Order Ready",
  body: `Your order #${orderId} is ready`,
  data: {
    orderId: string,
    items: string,        // JSON stringified OrderLineItem[]
    total: string         // Total in paise as string
  }
}
```

No chef payload is sent for the completion event (user-only targeting).

## Relationships

```
User (1) ──has many──> FCM Tokens (device registrations)
User (1) ──owns──> Order (many)
Order (many) ──triggers──> Completed Notification (1, user-only)
```

## Firestore Collections

| Collection | Document ID | Purpose |
|------------|-------------|---------|
| `users` | `{uid}` | User profile with `fcmTokens` array |
| `orders` | `{docId}` | Order documents (existing) |

No new collections are required for this feature.
