# Quickstart: Real-Time Menu Sync

**Feature**: 011-realtime-menu-sync
**Date**: 2026-08-25

## What This Feature Does

When the Chef changes menu items (disables, adjusts minimum quantity, changes price, moves category), the User's Order screen reflects those changes immediately — without page refresh. The cart auto-removes unavailable items, shows inline warnings for quantity violations, and disables Place Order when the cart is invalid.

## Key Files to Understand

### Client (what changes)

| File | Change Type | Purpose |
|------|-------------|---------|
| `client/src/features/toast/` | **NEW** | Global toast notification system |
| `client/src/features/cart/context/CartContext.tsx` | **MODIFY** | Subscribe to menu changes; auto-remove unavailable items; show toasts |
| `client/src/features/cart/hooks/useCartValidation.ts` | **NEW** | Compute cart validity (unavailable items, min quantity violations) |
| `client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx` | **MODIFY** | Show inline warnings, disable Place Order, use validation hook |
| `client/src/features/orders/components/OrderCard/OrderCard.tsx` | **MODIFY** | Show "UNAVAILABLE" label on past order items |
| `client/src/components/InlineWarning/` | **NEW** | Reusable inline warning component |
| `client/src/constants/strings.json` | **MODIFY** | Add toast/warning/unavailable strings |
| `client/app/_layout.tsx` | **MODIFY** | Add ToastProvider to provider hierarchy |

### Server (what changes)

| File | Change Type | Purpose |
|------|-------------|---------|
| `server/src/types/cart.ts` | **MODIFY** | Extend `MenuItemDocument` with `minQuantity`, `categoryId` |
| `server/src/models/menuModel.ts` | **MODIFY** | Read `minQuantity` and `categoryId` from Firestore |
| `server/src/services/orderService.ts` | **MODIFY** | Validate cart items against current menu before order creation |

### Unchanged (important context)

| File | Why It Matters |
|------|----------------|
| `client/src/features/menu/context/MenuDataContext.tsx` | Already subscribes to real-time menu updates; provides `items` array |
| `client/src/features/menu/services/menuStorage.ts` | Already handles three-channel sync (Firestore, polling, storage events) |
| `client/src/features/cart/services/cartApi.ts` | Cart API layer unchanged |
| `server/src/services/cartService.ts` | Server cart validation already checks availability |

## Architecture at a Glance

```
Chef edits menu item
  → MenuDataContext updates (real-time via Firestore/polling)
  → CartContext detects menu change via useMenuData()
    → Removes unavailable items + shows toast
    → Shows inline warnings for min quantity violations
  → OrdersScreen recomputes canPlaceOrder
    → Disables/enables Place Order button
  → User places order
    → Client validates cart locally
    → Server validates cart against Firestore (NEW)
    → Order created or rejected
```

## Provider Hierarchy (updated)

```
ThemeProvider
  └─ ToastProvider          ← NEW
      └─ SessionProvider
          └─ CartProvider    ← MODIFIED (subscribes to menu changes)
              └─ MenuDataProvider
                  └─ TicketsDataProvider
                      └─ Stack (routes)
```

## Testing Approach

- **TDD**: Write tests first for each component/hook
- **Client tests**: Jest + @testing-library/react-native
- **Server tests**: Jest + supertest (contract tests)
- **Run commands**: `npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`

## Key Behaviors to Verify

1. Chef disables item → User sees "Unavailable" label + toast + item removed from cart
2. Chef increases min qty → User sees inline warning below cart item
3. Cart has unavailable items → Place Order disabled
4. Cart has qty below minimum → Place Order disabled
5. Chef changes price → Cart updates + toast shown
6. Chef moves category → Item appears in new category, no duplicates
7. Past order shows "UNAVAILABLE" label on disabled items
8. All behaviors work on both web and mobile
