# Contract: Checkout Screen

**Feature**: `016-checkout-screen` | **Date**: 2026-09-30
**Kind**: UI contract (client application surface)

This feature exposes no new HTTP endpoint, no new server contract, and no new persisted format. It does define three client-side interfaces: the new route, the new shared header component, and the widened signatures of three existing order hooks. Consumers of the cart, payment and order APIs are unaffected.

---

## C-1. Route `/checkout`

### Declaration

`client/app/checkout.tsx` — root `Stack` sibling of `(tabs)`, `profile.tsx` and the legal pages.

```
URL:        /checkout?role=<"user" | "chef">
Stack key:  checkout
Query:      role — REQUIRED for tab-shell parity; validated, never trusted
```

### Gate contract

Evaluated top to bottom; first match wins.

| # | Condition | Result |
|---|---|---|
| 1 | no authenticated session (`AuthGuard`) | redirect `/sign-in` |
| 2 | `!isRole(session.role)` (TS-narrowing safety, as in `orders.tsx` / `profile.tsx`) | redirect `/sign-in` |
| 3 | `session.role === 'chef'` | redirect `/menu?role=chef` |
| 4 | `params.role` missing, not a role, or `!== session.role` | redirect `/menu?role=<sessionRole>` |
| 5 | otherwise | render `<CheckoutScreen role={sessionRole} />` |

**Invariants**
- I-1: the `?role=` parameter NEVER grants access; role always comes from `useSession()`.
- I-2: rules 2–4 mirror `ProfileGate` exactly, so Profile and Checkout behave identically on a role mismatch.
- I-3: a signed-out visitor and a Chef can never see cart contents on this route.
- I-4: every redirect lands on a route that exists and carries `?role=`.

### Entrypoints

| Source | Call | Notes |
|---|---|---|
| `MenuScreen` → `ViewCartButton` (`view-cart-button`) | `router.push('/checkout?role=' + role)` | visible only when `!isChef && cart.hasItems`; visibility unchanged (FR-003) |
| Direct navigation / deep link / bookmarked URL | `/checkout?role=user` | must render, not dead-end (FR-007, FR-008) |
| Android hardware back | — | not an entrypoint; see C-3 |

---

## C-2. Component `ScreenBackHeader`

### Declaration

`client/src/components/ScreenBackHeader/ScreenBackHeader.tsx`

```ts
interface ScreenBackHeaderProps {
  title: string;                    // from strings.json
  backAccessibilityLabel: string;   // from strings.json; accessible name
  topInset: number;                 // useSafeAreaInsets().top
  onBack: () => void;               // caller's navigation decision
  testIDPrefix: string;             // mints the four testIDs below
}
```

### Contract

| Element | Contract |
|---|---|
| Back control | `Pressable`, `accessibilityRole="button"`, `accessibilityLabel={backAccessibilityLabel}`, `hitSlop={12}` |
| Back icon | `Feather` `chevron-left`, `size={20}`, `color={theme.colors.heading}` |
| Back control surface | 36×36, `borderRadius: 18`, `backgroundColor: colors.actionBg`, 1px `colors.border` border, centered |
| Effective touch target | ≥ 60×60 (36 visual + 12 hitSlop each side) — FR-009 |
| Title | `AppText variant="sectionHeading"`, `fonts.bold`, `typography.size.lg`, `colors.heading` |
| Arrangement | back control then title, `flexDirection: 'row'`, `gap: spacing.s`, `alignItems: 'center'` — FR-006 |
| Bar | `colors.card` background, 1px `colors.border` bottom border, `paddingTop: spacing.m + topInset`, `paddingBottom: spacing.m`, `maxWidth: dimensions.menuCardMaxWidth - spacing.l * 2`, self-centred |
| Invariant | consumes only theme tokens; no hard-coded colors or sizes |

### Emitted testIDs

| testID | Element |
|---|---|
| `<prefix>-header` | outer bar |
| `<prefix>-header-group` | back control + title group |
| `<prefix>-back` | the `Pressable` |
| `<prefix>-back-circle` | the circular surface |

**Preservation requirement**: with `testIDPrefix="profile"` the emitted testIDs are byte-identical to today's (`profile-header`, `profile-header-group`, `profile-back`, `profile-back-circle`), so the existing `ProfileScreen.test.tsx` assertions continue to pass unchanged.

### Consumers

| Consumer | `title` | `backAccessibilityLabel` | `onBack` | prefix |
|---|---|---|---|---|
| `ProfileHeaderBar` (existing) | `strings.profile.title` | `strings.common.backAccessibilityLabel` | `router.canGoBack() ? router.back() : router.replace('/menu?role=' + role)` | `profile` |
| `CheckoutScreen` (new) | `strings.checkout.title` | `strings.common.backAccessibilityLabel` | same two-branch decision (FR-006, FR-007) | `checkout` |

**Duplication prohibition**: exactly one implementation of the back affordance exists in the codebase. `ProfileHeaderBar` is an adapter, not a second copy.

---

## C-3. Back-navigation behaviour

| Trigger | Condition | Action | Destination | Requirement |
|---|---|---|---|---|
| In-app back control | `router.canGoBack()` true | `router.back()` | previous screen (Menu in the normal path) | FR-006 |
| In-app back control | `router.canGoBack()` false | `router.replace('/menu?role=' + role)` | Menu screen | FR-007 |
| Android hardware back / gesture | always | `router.dismissTo({ pathname: '/menu', params: { role } })` via `useAndroidBackToMenu` | Menu screen | FR-010 |

**Invariants**
- I-1: the Menu screen is the guaranteed destination of all three paths.
- I-2: the cart is never cleared, mutated, or re-synced by any back path.
- I-3: pressing back repeatedly is idempotent and never throws or lands on a blank route.
- I-4: pressing back while a payment is in progress leaves the payment state intact; `usePaymentLockEffect` continues to gate the tab shell.

---

## C-4. Widened hook signatures

Three existing hooks are re-expressed with a screen-agnostic boolean. **No behavioural condition is added, removed, or reordered** (FR-018, FR-019).

### `useNotificationBanner`

```ts
// before
useNotificationBanner({ statusTab, cartHasItems, ongoingOrderIds }: {
  statusTab: StatusTab; cartHasItems: boolean; ongoingOrderIds: string[];
})

// after
useNotificationBanner({ active, cartHasItems, ongoingOrderIds }: {
  active: boolean; cartHasItems: boolean; ongoingOrderIds: string[];
})
```

`showNotificationBanner` becomes:

```
active && cartHasItems && !notificationsEnabled && !notificationsOptedOut && suppressedOrderIds === null
```

| Caller | `active` |
|---|---|
| `CheckoutScreen` | `true` |
| `OrdersScreen` | removed (banner is relocated, D-005) |

Unchanged: `handleEnableNotifications` (web → `NotificationPermissionModal`; native → 2000 ms minimum loader then auto-dismiss), `handleDismissNotificationBanner` (records `ongoingOrderIds`), reset when a new ongoing order id appears, `MIN_NOTIFICATION_ENABLE_MS = 2000`.

### `useOrderRemovalToast`

```ts
// before
useOrderRemovalToast({ items, statusTab }: { items: MenuItem[]; statusTab: StatusTab })
// after
useOrderRemovalToast({ items, active }: { items: MenuItem[]; active: boolean })
```

Every `statusTab === 'ongoing'` guard becomes `active`; the episode/merge logic, `REMOVAL_MERGE_KEY = 'item-removal'`, and the `itemHidden`/`itemsHidden`/`itemDeleted`/`itemsDeleted` message formatting are byte-identical.

| Caller | `active` |
|---|---|
| `CheckoutScreen` | `true` |
| `OrdersScreen` | removed |

### `useOrdersHistory`

```ts
// before
useOrdersHistory({ statusTab, onProcessingSettled })
// after
useOrdersHistory({ enableOngoingRefresh, onProcessingSettled })
```

Effect 1 (load cache + subscribe to realtime order updates) is unchanged and always runs. Effect 2 (the authenticated `listOrders` network refresh) now runs when `enableOngoingRefresh` is true.

| Caller | `enableOngoingRefresh` |
|---|---|
| `OrdersScreen` | `statusTab === 'ongoing'` |
| `CheckoutScreen` | `true` — required by `useCheckout`'s post-payment resolution |

**Backward-compatibility note**: these are internal client hooks with no external consumers; the only call sites are `OrdersScreen` and the new `CheckoutScreen`, both updated in the same change.

---

## C-5. New hook `useOngoingOrders`

```ts
useOngoingOrders(orders: OrderSummary[]): {
  ongoingOrders: OrderSummary[];
  ongoingOrderIds: string[];
}
```

Extracts the derivation currently inlined in `OrdersScreen`:

```
ongoing = orders.filter(o =>
  o.status === 'Confirmed' ||
  (refundFeature && (o.status === 'Accepted' || o.status === 'Cancelled')))

ongoingOrderIds = ongoing.map(o => o.orderId)
```

Reads the `refundFeature` flag from `useFeatureFlags()` internally. Consumed by `OrdersScreen` (badge + `PlacedOrdersList`) and `CheckoutScreen` (banner dismissal reset), so the "ongoing" rule has exactly one definition (D-004).

**Invariants**: identical filter and flag gate as before; no order status is added, removed, or re-mapped.

---

## C-6. Strings contract

`client/src/constants/strings.json`

| Key | Action | Value |
|---|---|---|
| `checkout.title` | **add** | `"Checkout"` |
| `checkout.empty` | **add** | `"Your Cart is empty"` (verbatim, moved from `orders.empty`) |
| `common.backAccessibilityLabel` | **add** | `"Go back"` (moved from `profile.backAccessibilityLabel`) |
| `orders.title` | **remove** | moved to `checkout.title`; was only used by the cart heading |
| `orders.empty` | **remove** | moved to `checkout.empty` |
| `profile.backAccessibilityLabel` | **remove** | moved to `common.backAccessibilityLabel` |
| `cart.viewCart` | unchanged | `"View Cart"` |
| `orders.placeOrder`, `orders.removeItem`, `orders.feeDisclaimer`, `orders.totalLabel`, `orders.itemsCountOne`, `orders.itemsCountOther` | unchanged | consumed by cart components that did not move |
| `orders.itemHidden`, `orders.itemsHidden`, `orders.itemDeleted`, `orders.itemsDeleted`, `orders.removedHeader` | unchanged | auto-removal notice copy (FR-016) |
| `orders.notificationBanner*`, `orders.notificationPopup*` | unchanged | banner copy (FR-018) |
| `realtimeSync.unavailableBadge`, `realtimeSync.minQuantityWarning` | unchanged | unavailable + minimum warnings |

**Invariants**: no literal appears twice in the file; nothing user-facing is hard-coded in a component; `strings.json` holds no dynamic values (Principle VII).

---

## C-7. Removed surface

| Removed | From | Reason |
|---|---|---|
| `ordersDot` prop | `AppHeader`, `BottomTabBar`, `client/app/(tabs)/_layout.tsx` | FR-005 — no cart on the Orders tab |
| `ordersDotWarning` prop | `AppHeader`, `BottomTabBar`, `client/app/(tabs)/_layout.tsx` | FR-005 |
| `ordersDot` / `ordersDotWarning` styles | `AppHeader.styles.ts`, `BottomTabBar.styles.ts` | unused after removal (Principle XII) |
| `orders-dot` testID | both components' output | surface no longer exists |
| `useHasUnavailableInCart()` call | `client/app/(tabs)/_layout.tsx` | only fed the removed dot — **the hook itself is kept** |
| cart card, cart empty state, `strings.orders.title` heading, Place Order | `OrdersScreen.tsx` / `.styles.ts` | FR-004 — relocated to Checkout |
| `NotificationBanner`, `RazorpayWebViewCheckout`, `PaymentResultPopup`, `ProcessingOverlay`, `useCheckout`, `useOrderRemovalToast` | `OrdersScreen.tsx` | relocated to Checkout (D-005) |

**Retained deliberately**: `useHasUnavailableInCart` (feature API, still meaningful), `useCartValidation.hasUnavailableItems` / `canPlaceOrder` (still gate Place Order on Checkout), `useOrdersStatusTab` (Orders still has On going / Delivered), `CartOrderCard` and its children in place under `features/orders/components/` (D-001).
