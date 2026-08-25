# API Contract: Order Placement Validation

**Feature**: 011-realtime-menu-sync
**Date**: 2026-08-25

## Modified Endpoint: POST /api/v1/orders

The existing order creation endpoint gains server-side menu validation. No new endpoint is needed.

### Request

```http
POST /api/v1/orders
Authorization: Bearer <firebase-id-token>
Content-Type: application/json

{
  "razorpayOrderId": "order_xxx",
  "razorpayPaymentId": "pay_xxx",
  "razorpaySignature": "abc123..."
}
```

### Success Response (201)

```json
{
  "order": {
    "orderId": "ORD-1234",
    "uid": "user-uid",
    "status": "Confirmed",
    "createdAt": "2026-08-25T10:00:00.000Z",
    "items": [
      {
        "itemId": "breakfast-aloo-paratha",
        "name": "Aloo Paratha",
        "unitPriceRupees": 40,
        "quantity": 2,
        "lineAmountPaise": 8000
      }
    ],
    "amountPaise": 8000,
    "currency": "INR"
  }
}
```

### Error Response: Unavailable Item (400)

```json
{
  "error": {
    "code": "VALIDATION",
    "message": "Item 'Egg Biryani' is no longer available"
  }
}
```

### Error Response: Below Minimum Quantity (400)

```json
{
  "error": {
    "code": "VALIDATION",
    "message": "Item 'Aloo Paratha' requires a minimum quantity of 5 (you ordered 2)"
  }
}
```

### Error Response: Empty Cart (400)

```json
{
  "error": {
    "code": "VALIDATION",
    "message": "Cannot place an order without items in the cart"
  }
}
```

## Validation Logic (Server-Side)

After reading the cart, before creating the order:

1. For each cart item, fetch the current menu item from Firestore via `getMenuItem(itemId)`
2. Check `item.available === true` — if false, reject with item name in error message
3. Resolve `minQuantity`: use `item.minQuantity ?? 1` — if cart `qty < minQuantity`, reject with item name and required quantity in error message
4. Use the current menu item's `price` (not the cart's denormalized `unitPrice`) for the order line amount — ensures price freshness

## Contract Notes

- The error response format follows the existing `failure()` utility pattern (`code` + `message`)
- The `OrderValidationError` is already handled by the controller with 400 status
- No new HTTP status codes or error codes are introduced
- The existing Razorpay signature verification remains unchanged and happens before menu validation
