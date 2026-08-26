# Research: Real-Time Menu Sync

**Feature**: 011-realtime-menu-sync
**Date**: 2026-08-25

## R1: How should the client react to menu changes affecting the cart?

**Decision**: Add a `useEffect` inside `CartProvider` that subscribes to `MenuDataContext` changes. When items change, compare cart quantities against the latest menu state and:
- Remove cart entries for newly unavailable items (with toast)
- Show inline warnings for items below updated minimum quantity
- Update prices in cart lines when price changes

**Rationale**: `CartProvider` is already mounted inside `MenuDataProvider` in `_layout.tsx` (line 69-70), so it has access to `useMenuData()`. This is the simplest approach — no new subscriptions, no new contexts. The existing `MenuDataContext` already subscribes to real-time menu updates via `subscribeToMenuItems()`.

**Alternatives considered**:
- *New CartMenuListener context*: Over-engineered; the existing context hierarchy already provides the dependency.
- *Server-push invalidation*: Would require new API endpoints and WebSocket infrastructure; the existing Firestore subscription + polling is sufficient.

## R2: How should the global toast system work?

**Decision**: Create a lightweight `ToastProvider` + `useToast()` hook with:
- `ToastProvider` wrapping the app in `_layout.tsx` (inside `ThemeProvider`, before `SessionProvider`)
- `useToast()` returns `{ show(message, duration?) }` 
- Toast renders as an absolutely-positioned overlay at the top of the screen
- Auto-dismiss after configurable duration (default 4s)
- Queues multiple toasts (show sequentially)

**Rationale**: The existing LoginScreen has a local toast pattern (lines 91-110 of LoginScreen.tsx). A global version follows the same pattern but as a context provider. No external dependencies needed. The toast component is simple enough to implement from scratch.

**Alternatives considered**:
- *react-native-toast-message library*: Adds external dependency; the constitution discourages new dependencies unless necessary. The toast UI is simple enough to build.
- *Snackbar pattern (Material Design)*: Would require more complex animation; a simple top-overlay toast is sufficient for this use case.

## R3: How should server-side order validation work?

**Decision**: Strengthen `confirmPaymentAndCreateOrder()` in `orderService.ts` to validate each cart item against the current menu state before creating the order:
1. After reading the cart, fetch each item from Firestore via `getMenuItem()`
2. Check `item.available === true` for each item
3. Check cart quantity >= `item.minQuantity` (requires extending `MenuItemDocument` to include `minQuantity`)
4. If any validation fails, throw `OrderValidationError` with details about which items failed

**Rationale**: The server already calls `getMenuItem()` in `cartService.ts` for individual item validation. The order service currently skips this check. Adding it before order creation is a minimal change that closes the validation gap.

**Alternatives considered**:
- *New validation endpoint*: Unnecessary; the validation can happen inline in the existing order creation flow.
- *Client-only validation*: Insufficient; the spec requires server-side validation (FR-010, FR-011).

## R4: How should past orders show unavailable items?

**Decision**: Modify `OrderCard` component to check each line item's `itemId` against the current menu data. If the item's `isAvailable` is `false`, render an "UNAVAILABLE" label with strikethrough styling.

**Rationale**: `OrderCard` already receives `order` data. The `useMenuData()` hook provides the current menu items list. A simple lookup by `itemId` determines availability status. No new data fetching needed — the menu is already in memory.

**Alternatives considered**:
- *Store availability snapshot in order*: Would require order schema changes and migration; checking live menu data is simpler and more accurate.
- *New API endpoint for order item availability*: Unnecessary overhead; the data is already available client-side.

## R5: How should the server expose `minQuantity` for order validation?

**Decision**: Extend `MenuItemDocument` in `server/src/types/cart.ts` to include `minQuantity` and `categoryId`. Update `getMenuItem()` in `menuModel.ts` to read these fields from Firestore.

**Rationale**: The Firestore `menuItems` collection already stores `minQuantity` and `categoryId` (confirmed by client-side types and seed data). The server model currently only reads `name`, `price`, and `available`. Adding two more field reads is a trivial change.

**Alternatives considered**:
- *Separate bulk lookup endpoint*: Unnecessary; the existing `getMenuItem()` is sufficient for per-item validation during order creation.

## R6: How should the client disable the Place Order button?

**Decision**: In `OrdersScreen.tsx`, compute `canPlaceOrder` by checking:
1. `lines.length > 0` (cart has items)
2. No cart item has `isAvailable === false` (checked against menu data)
3. No cart item has quantity below its `minQuantity` (checked against menu data)
4. `!placing` (not already placing)

The `Place Order` button's `disabled` prop uses `!canPlaceOrder`.

**Rationale**: This is a pure client-side computation using data already available from `useCart()` and `useMenuData()`. The server-side validation (R3) serves as a safety net; the client-side check provides immediate UX feedback.

**Alternatives considered**:
- *New validation hook*: Unnecessary; the computation is simple enough to inline in the component.
- *Context-based validation state*: Over-engineered; the validation is specific to the OrdersScreen.

## R7: How should inline warnings for minimum quantity violations work?

**Decision**: Create a reusable `InlineWarning` component that displays a warning message with an icon. In `OrdersScreen.tsx`, for each cart line, check if `quantity < item.minQuantity`. If so, render `<InlineWarning>` below the line item showing "{itemName} requires minimum {minQuantity} units".

**Rationale**: The spec clarifies this should be a persistent inline warning (not a toast). A reusable component keeps the UI consistent and testable.

**Alternatives considered**:
- *Toast for min quantity*: Rejected per clarification — inline warning was chosen for persistence.
- *Modal dialog*: Too disruptive for a warning that should remain visible while the user adjusts.
