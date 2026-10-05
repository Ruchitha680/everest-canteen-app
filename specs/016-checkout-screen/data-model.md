# Phase 1 Data Model: Separate Checkout Screen with Back Navigation

**Feature**: `016-checkout-screen` | **Date**: 2026-09-30

This feature introduces **no new persisted data, no schema change, and no new domain types**. The cart, its persistence, its server synchronisation, the order records and the payment session all remain exactly as they are (FR-026, FR-027). What follows documents the *presentation* model the new screen consumes, the state that moves between screens, and the derived values whose definitions this feature changes ownership of.

---

## 1. Entities (all pre-existing, all unchanged)

### Cart

**Source**: `client/src/features/cart/context/CartContext.tsx` via `useCart()`

| Field | Type | Notes |
|---|---|---|
| `quantities` | `Record<string, number>` | itemId → qty; the only persisted + synced representation |
| `hydrated` | `boolean` | false until persisted storage has been read |
| `hasItems` | `boolean` | derived: any quantity > 0 |
| `add` / `setQty` / `remove` / `reset` | functions | unchanged; optimistic + debounced server sync |

**Unchanged by this feature.** The Checkout screen is a new *consumer*, not a new owner.

### CartLine

**Source**: `client/src/features/orders/types.ts`, produced by `useCartLines()` (`features/orders/hooks/useCartLines.ts`)

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | menu item id |
| `name` | `string` | display name |
| `price` | `number` | unit price |
| `imageUrl` | `string \| null` | thumbnail |
| `qty` | `number` | current quantity |
| `minQuantity` / `maxQuantity` | `number \| null` | item limits |
| `isUnavailable` | `boolean` | menu item is absent or `isAvailable === false` |
| `isBelowMinimum` | `boolean` | `qty < minQuantity` |
| `requiredMinimum` | `number \| null` | the minimum to satisfy |

`isUnavailable` is set by `useCartValidation().itemValidation.isUnavailable`, where `isUnavailable = menuItem ? !menuItem.isAvailable : true`. A line whose menu item no longer exists at all is therefore also `isUnavailable` — which is how US3 scenario 6 ("not presented as a valid orderable item") is satisfied without a new flag.

### CartTotals

**Source**: `useCartLines()`

| Field | Type | Meaning |
|---|---|---|
| `totalItems` | `number` | sum of quantities; gates the Place Order button |
| `formattedTotal` | `string` | localized currency total |
| `countLabel` | `string` | "N item(s)" |

### CartValidation

**Source**: `client/src/features/cart/hooks/useCartValidation.ts`

| Field | Type | Used for |
|---|---|---|
| `hasUnavailableItems` | `boolean` | FR-013 — blocks Place Order |
| `hasQuantityViolations` | `boolean` | blocks Place Order |
| `canPlaceOrder` | `boolean` | `!hasUnavailableItems && !hasQuantityViolations` |

### OrderSummary

**Source**: `features/orders/types.ts`, produced by `useOrdersHistory()`

Consumed on Checkout **only** by `useCheckout` — for the post-payment resolution path: when a Razorpay redirect returns, `useCheckout` checks whether the order it just armed (`razorpayOrderId`) has appeared in `orders`, and falls back to a direct `listOrders` call. Without this, a paid-but-unconfirmed order could not be reconciled from the Checkout screen.

### Unavailable Item (lifecycle)

This is the one lifecycle whose *ownership* moves, not whose *rules* move.

```
                 menu item isAvailable: true ──────────────┐
                              │                             │
                    cart line added                         │
                              │                             │
   chef hides / deletes the item                            │
                              ▼                             │
              CartMenuSync: recordRemoval(id, name) ────┐   │  (NOT removed here)
              (useOrderRemovalToast drains the queue)   │   │
                              │                         │   │
                              ▼                         │   │
        CheckoutScreen focused + hook active             │   │
                              │                         │   │
              ┌───────────────┴───────────────┐         │   │
              ▼                               ▼         │   │
   line rendered with              cart.remove(id)     │   │
   isUnavailable = true            + merged toast      │   │
   · muted + "UNAVAILABLE"                             │   │
   · qty increase blocked                              │   │
   · Place Order blocked ─────────────────────────────┘   │
              │                                             │
   customer removes the line ───────────────────────────────┘
```

**Rules (unchanged, FR-016):** removal happens, and the notice naming the removed item(s) is shown, exactly as today. The Checkout screen's unavailable treatment (FR-011) is visible for the window between the menu change and the removal, and indefinitely for a line that was already unavailable when the cart was restored.

---

## 2. Presentation model (new)

### ScreenBackHeader props

The one genuinely new interface. Not persisted; not domain data.

| Prop | Type | Required | Meaning |
|---|---|---|---|
| `title` | `string` | yes | screen title text (from `strings.json`) |
| `backAccessibilityLabel` | `string` | yes | accessible name for the icon-only back control (from `strings.json`) |
| `topInset` | `number` | yes | `useSafeAreaInsets().top`, applied as top padding |
| `onBack` | `() => void` | yes | caller's navigation decision |
| `testIDPrefix` | `string` | yes | mints `<prefix>-header`, `<prefix>-header-group`, `<prefix>-back`, `<prefix>-back-circle` |

**Layout contract** (token-for-token from `ProfileHeaderBar.styles.ts`, so the two headers cannot drift):

```
headerBar        backgroundColor colors.card, borderBottomWidth 1, borderBottomColor colors.border,
                paddingTop spacing.m + topInset, paddingBottom spacing.m,
                alignSelf 'center', width '100%', maxWidth dimensions.menuCardMaxWidth - spacing.l * 2
  headerInnerWrap  alignSelf 'center', width '100%', maxWidth dimensions.menuCardMaxWidth,
                   paddingHorizontal spacing.l
    headerInner    flexDirection 'row', alignItems 'center', width '100%'
      headerGroup  flexDirection 'row', alignItems 'center', gap spacing.s
        Pressable   hitSlop 12, accessibilityRole 'button'   → 36×36 hit area
          backCircle  width 36, height 36, borderRadius 18, backgroundColor colors.actionBg,
                      borderWidth 1, borderColor colors.border, centered
            Feather chevron-left, size 20, color colors.heading
        screenTitle  fontFamily fonts.bold, fontSize typography.size.lg, color colors.heading
```

**Touch target**: 36×36 visual + `hitSlop={12}` → a 60×60 effective target, satisfying FR-009.

### CheckoutScreen composition (new)

```
View (flex: 1, backgroundColor colors.pageBg)
├── processingOrder | (placing && !webviewCheckout)
│     └── ProcessingOverlay            (testID 'order-processing' | 'payment-redirect-overlay')
└── else
    └── ScrollView (stickyHeaderIndices [0], testID 'checkout-screen')
        ├── ScreenBackHeader           (testIDPrefix 'checkout')
        ├── NotificationBanner         (when banner.showNotificationBanner)
        ├── lines.length === 0
        │     └── empty card           (testID 'checkout-empty', icon 'checkout-empty-icon')
        │   else
        │     └── CartOrderCard        (lines, totals, canPlaceOrder, canteenStatus, placing, isCompact)
        └── paused message              (when canteenStatus === 'paused', testID 'checkout-paused-message')
├── RazorpayWebViewCheckout             (when checkout.webviewCheckout)
├── PaymentResultPopup                  (checkout.paymentPopup)
└── NotificationPermissionModal         (web only, when banner.notificationPopupVisible)
```

**Absent by design**: `SegmentedToggle` (no status tabs), `PlacedOrdersList` (no order history on Checkout), `ConfirmDialog` (cancel-order belongs to Orders), `useCustomerCancel`.

### Screen state

| State | Source | Presentation on Checkout |
|---|---|---|
| `lines`, `totals` | `useCartLines()` | cart card, or empty state when `length === 0` |
| `canPlaceOrder` | `useCartValidation()` | `CartOrderCard` → `PlaceOrderButton` disabled |
| `canteenStatus` | `useMenuData().status` | paused message + Place Order disabled |
| `cart.hasItems` | `useCart()` | banner condition, `ViewCartButton` visibility |
| `processingOrder`, `placing`, `webviewCheckout`, `paymentPopup` | `useCheckout()` | overlays, popups, WebView |
| `showNotificationBanner`, `enablingNotifications`, `notificationPopupVisible` | `useNotificationBanner({ active: true, … })` | banner + web permission modal |
| `ongoingOrders`, `ongoingOrderIds` | `useOngoingOrders()` (new) | Orders badge; banner dismissal reset on Checkout |
| `hydrated` | `useCart()` | not rendered — no loading branch (FR-022) |
| `role` | `useSession()` | back target, Android back target, post-order redirect |

**Validation rules** (all pre-existing, all re-exercised, none new):
- `canPlaceOrder = !hasUnavailableItems && !hasQuantityViolations` → gates Place Order (FR-013).
- `isUnavailable = menuItem ? !menuItem.isAvailable : true` → drives the line treatment (FR-011) and, for a deleted item, the "not a valid orderable item" case (US3 scenario 6).
- `useCartValidation` also enforces min/max quantity per line.

---

## 3. Navigation model (new)

### Route table delta

| Route | File | Status | Guard | Purpose |
|---|---|---|---|---|
| `/checkout?role=<role>` | `client/app/checkout.tsx` | **NEW** | `AuthGuard` + role gate | the cart (FR-001) |
| `/orders?role=<role>` | `client/app/(tabs)/orders.tsx` | existing, cart removed | `AuthGuard` + role gate | order history only (FR-004) |
| `/menu?role=<role>` | `client/app/(tabs)/menu.tsx` | existing | `AuthGuard` + role gate | back destination (FR-007) |
| `/profile?role=<role>` | `client/app/profile.tsx` | existing, refactored | `AuthGuard` + role gate | back-button reference impl (FR-006) |

### Navigation transitions

| Trigger | From | Action | To |
|---|---|---|---|
| `ViewCartButton` press | Menu | `router.push('/checkout?role=' + role)` | Checkout (history exists → back pops) |
| Header back press, history present | Checkout | `router.back()` | Menu (the tab below) |
| Header back press, no history (web cold load / deep link) | Checkout | `router.replace('/menu?role=' + role)` | Menu |
| Android hardware back | Checkout | `router.dismissTo({ pathname: '/menu', params: { role } })` | Menu |
| Order placed successfully | Checkout | `router.replace('/orders?role=' + role)` | Orders, On going, new order visible |
| Role mismatch / chef / signed out | Checkout | `<Redirect>` | `/menu?role=…` or `/sign-in` |

**Why `push` from the Menu screen**: matches `AppHeader`'s `router.push('/profile?role=' + role)`, and guarantees `router.canGoBack()` is true on the normal path so the in-app back button pops rather than replaces — identical to Profile (FR-007, FR-008).

**Why `replace` after a successful order**: prevents Back from returning to a Checkout whose cart was just reset — a dead end that would violate the back button's "Menu screen" contract (D-006).

### Navigation state ownership change

| Piece of navigation state | Before | After |
|---|---|---|
| Which screen hosts the cart | Orders "On going" tab | `/checkout` stack route |
| Cart entry point | `MenuScreen` → `router.navigate('/orders?role&tab=ongoing')` | `MenuScreen` → `router.push('/checkout?role=')` |
| Orders tab cart dot | `ordersDot = !isKitchen && cart.hasItems` | removed (FR-005) |
| Orders tab unavailable dot | `ordersDotWarning = !isKitchen && hasUnavailable` | removed (FR-005) |
| Orders tab ongoing badge | `ongoingOrders.length` | unchanged |
| Android hardware back on the cart surface | `useAndroidBackToMenu` in `OrdersScreen` | `useAndroidBackToMenu` in `CheckoutScreen` |
| In-app back button on the cart surface | none | `ScreenBackHeader` (FR-006) |

---

## 4. Contracts affected

| Contract | Status |
|---|---|
| `POST /api/v1/cart/items`, `PATCH`/`DELETE` cart item, `PUT /api/v1/cart` | **unchanged** — same requests, same payloads, same debounced sync |
| `POST /api/v1/payments/checkout-session`, payment confirm, `GET /api/v1/orders` | **unchanged** — `useCheckout` is reused verbatim |
| Cart persistence (`cartStorage.ts`: `loadCartQuantities` / `saveCartQuantities` / `clearCartQuantities`) | **unchanged** — no new key, no new shape, no new hydration flag (FR-022, FR-027) |
| Order cache (`userOrdersStorage.ts`) | **unchanged** |
| Menu realtime subscription (`MenuDataContext`) | **unchanged** — `isAvailable` semantics untouched (FR-015) |

The full screen-level interface is specified in [`contracts/checkout-screen.md`](./contracts/checkout-screen.md).
