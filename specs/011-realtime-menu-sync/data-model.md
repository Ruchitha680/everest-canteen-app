# Data Model: Real-Time Menu Sync

**Feature**: 011-realtime-menu-sync
**Date**: 2026-08-25

## Existing Entities (No Schema Changes)

### Menu Item (Firestore: `menuItems/{itemId}`)

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | Document ID (e.g., `breakfast-aloo-paratha`) |
| `categoryId` | string | FK to category (e.g., `breakfast`, `lunch`) |
| `name` | string | Display name |
| `description` | string | Item description |
| `price` | number | Price in rupees |
| `imageUrl` | string \| null | Always null currently |
| `isAvailable` | boolean | Chef-controlled availability toggle |
| `minQuantity` | number \| null | Minimum order quantity (null = 1) |
| `branchId` | string | Server-only, not exposed to client |
| `createdAt` | number | Server-only timestamp |
| `updatedAt` | number | Server-only timestamp |

**No schema changes needed.** All required fields already exist in Firestore.

### Cart (Firestore: `carts/{uid}`)

| Field | Type | Notes |
|-------|------|-------|
| `items[].itemId` | string | FK to menuItems |
| `items[].name` | string | Denormalized name |
| `items[].unitPrice` | number | Denormalized price at time of add |
| `items[].qty` | number | Current quantity |
| `updatedAt` | number | Last modification timestamp |

**No schema changes needed.** Cart items are validated against menu on every write.

### Order (Firestore: `orders/{auto-id}`)

| Field | Type | Notes |
|-------|------|-------|
| `orderId` | string | Human-readable ID (e.g., `ORD-1234`) |
| `uid` | string | User ID |
| `status` | `'Confirmed' \| 'Done'` | Order lifecycle state |
| `createdAt` | string | ISO timestamp |
| `items[].itemId` | string | FK to menuItems |
| `items[].name` | string | Denormalized name |
| `items[].unitPriceRupees` | number | Price at time of order |
| `items[].quantity` | number | Ordered quantity |
| `items[].lineAmountPaise` | number | line amount in paise |
| `amountPaise` | number | Total in paise |
| `currency` | `'INR'` | Fixed |

**No schema changes needed.** Past order unavailable labeling uses live menu data, not stored snapshots.

## Type Changes Required

### Server: `MenuItemDocument` (server/src/types/cart.ts)

**Current**:
```typescript
interface MenuItemDocument {
  id: string;
  name: string;
  price: number;
  available: boolean;
}
```

**Updated**:
```typescript
interface MenuItemDocument {
  id: string;
  name: string;
  price: number;
  available: boolean;
  minQuantity: number | null;  // NEW: needed for order validation
  categoryId: string;          // NEW: for completeness
}
```

**Rationale**: `getMenuItem()` in `menuModel.ts` currently only reads 4 fields. Adding 2 more field reads enables server-side minimum quantity validation during order placement.

### Client: New Types

#### Toast Types (client/src/features/toast/types.ts)

```typescript
interface ToastMessage {
  id: string;
  message: string;
  duration?: number;
}

interface ToastContextValue {
  show: (message: string, duration?: number) => void;
  dismiss: () => void;
}
```

#### Cart Validation Types (client/src/features/cart/hooks/useCartValidation.ts)

```typescript
interface CartItemValidation {
  itemId: string;
  isUnavailable: boolean;
  isBelowMinimum: boolean;
  requiredMinimum: number;
  currentQuantity: number;
}

interface CartValidationResult {
  hasUnavailableItems: boolean;
  hasQuantityViolations: boolean;
  canPlaceOrder: boolean;
  itemValidations: CartItemValidation[];
}
```

## State Transitions

### Cart Item Lifecycle (Chef-Triggered)

```
[Active in Cart] ──Chef disables item──> [Removed from Cart] + [Toast shown]
[Active in Cart] ──Chef increases min──> [Active + InlineWarning] (if qty < new min)
[Active in Cart] ──Chef changes price──> [Active with new price] + [Toast shown]
[Active in Cart] ──Chef moves category──> [Active, no change to cart] (category is menu-only)
```

### Place Order Validation Flow

```
[User taps Place Order]
  → Client checks: no unavailable items, all quantities >= min
  → If fails: button disabled, user sees inline warnings
  → If passes: API call → Server validates each item against Firestore
    → If server validation fails: OrderValidationError thrown, order not created
    → If passes: order created, cart cleared
```

## Validation Rules

| Rule | Source | Enforced Where |
|------|--------|----------------|
| Cart item must be available | FR-006, FR-010 | Client (button disable) + Server (order creation) |
| Cart quantity >= minQuantity | FR-009, FR-010 | Client (button disable + inline warning) + Server (order creation) |
| Cart total recalculated on item removal | FR-004 | Client (OrdersScreen) |
| No duplicate items on category change | FR-014 | Server (menu CRUD already prevents) |
| Item attributes preserved on category change | FR-015 | Server (PATCH only updates categoryId) |
