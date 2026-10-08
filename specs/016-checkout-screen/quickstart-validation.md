# Quickstart validation record: `016-checkout-screen`

**Date**: 2026-10-01 | **Target**: `quickstart.md` §4–§7

## Status legend

| Status | Meaning |
|---|---|
| **Auto-pass** | The row's expected behaviour is asserted by an automated test in the delivered suites; that test passes. |
| **Auto-pass + visual** | Logic is asserted automatically; the visual/interaction confirmation still needs a browser or device. |
| **Manual pending** | Needs a running app (live payment provider, two sessions, real hardware back, real network drop) — not executable in the current environment. |

Environment note: this run executed the full Jest suite and every gate in `quickstart.md` §2. No browser, emulator or live Razorpay credentials are available here, so rows marked **Manual pending** or **Auto-pass + visual** still need a human walkthrough. Each row lists the automated evidence that already covers its logic.

## 4. Web validation

| # | Status | Evidence / what remains |
|---|---|---|
| W-1 | Auto-pass | `MenuScreen.test.tsx` — "shows the View Cart button for users once an item is added and hides it when emptied", "hides the View Cart button for users when the cart is empty" |
| W-2 | Auto-pass | `MenuScreen.test.tsx` — "takes the user to the cart/checkout flow when View Cart is tapped" (asserts `/checkout?role=user`); `CheckoutScreen.test.tsx` title + back chevron render |
| W-3 | Auto-pass + visual | `ScreenBackHeader.test.tsx` (7 tests: title, accessible name, single `onBack` call, prefixed testIDs, 36×36 circle + 12 hit slop, 20pt chevron); `ProfileScreen.test.tsx` (71 tests) green unchanged. Visual parity needs a browser. |
| W-4 | Auto-pass | `CheckoutScreen.test.tsx` — "updates the grand total from the stepper and removes at minimum quantity", "removes an item instantly through its cross button", "sums quantities across products for the total item count" |
| W-5 | Auto-pass | `CheckoutScreen.validation.test.tsx` (4 tests) — warning shown/blocked below the minimum, Place Order re-enabled when valid |
| W-6 | Auto-pass | `CheckoutScreen.backNavigation.test.tsx` — "goes back in place when there is history to pop", "never mutates the cart when the back control is pressed" |
| W-7 | Auto-pass | `CheckoutScreen.backNavigation.test.tsx` — "falls back to the menu screen when there is no history to pop"; `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.route.test.tsx` renders without history |
| W-8 | Auto-pass | Same row as W-7 — the `canGoBack()` fallback is the assertion, not the animation |
| W-9 | Auto-pass | `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.route.test.tsx` — "redirects to the member menu when the role param is a chef but the session is a user", "redirects to the member menu when the role param is missing" |
| W-10 | Auto-pass | `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.route.test.tsx` — "redirects to sign-in when there is no session" |
| W-11 | Auto-pass | `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.route.test.tsx` — "redirects a chef session to the chef menu", "never renders checkout for a chef even when the role param matches" |
| W-12 | Manual pending | Logic auto-pass: `CheckoutScreen.postOrder.test.tsx` — "replaces to the orders screen after a confirmed order instead of pushing", "still shows the success popup after replacing to orders", "empties the cart so Back can never return to a stale checkout"; `CheckoutScreen.test.tsx` "places an order: session, sheet, confirmation and cart reset", "shows a success pop-up only after the order appears in the UI list". Needs one real test payment. |
| W-13 | Auto-pass | Same file — the cart-emptied assertion plus `replace` (never `push`) is exactly this row |
| W-14 | Auto-pass | `CheckoutScreen.responsive.test.tsx` — "caps the body at the menu card max width and self-centres it", "renders every cart line inside the body with no empty or loading branch". Visual re-check in a resized browser pending. |
| W-15 | Auto-pass + visual | Logical order is fixed by component structure (header → banner → lines → totals/Place Order). Keyboard walkthrough needs a browser. |
| W-16 | Auto-pass | `CheckoutScreen.responsive.test.tsx` — "keeps the same cap when the palette is dark", "drives the cart card and totals from the active palette", "drives the shared header title from the active palette"; no platform-specific files and no hard-coded colours in `CheckoutScreen.styles.ts` |
| W-17 | Auto-pass + visual | `CheckoutScreen.notificationBanner.test.tsx` — "appears once the cart has items", "runs the existing notification enablement flow from Enable", "shows a loader on Enable for 2s, then closes the banner", "stays hidden while notifications are enabled"; `CheckoutScreen.notificationPermissionPopup.test.tsx` — "shows the popup when Enable is pressed on web", "does not directly enable notifications when Enable is pressed on web". Real browser prompt pending. |
| W-18 | Auto-pass | `CheckoutScreen.notificationBanner.test.tsx` — "stays dismissed until a new order is placed and confirmed, then returns", "ignores an already-ongoing order and only releases on a new confirmation" |
| W-19 | Auto-pass | `OrdersScreen.test.tsx` (9 history tests, no cart/totals/Place Order cases remain); `CheckoutScreen.notificationBanner.test.tsx` — "renders no banner anywhere in the tree for the empty-cart state", "renders no banner anywhere in the tree when notifications are enabled" (FR-020 regression) |
| W-20 | Auto-pass | `BottomTabBar.test.tsx` — "never renders a cart indicator on the orders tab"; `AppHeader.test.tsx` dot cases removed; `OrdersScreen.test.tsx` ongoing badge behaviour unchanged |

## 5. Android validation

| # | Status | Evidence / what remains |
|---|---|---|
| W-1 → W-19 | Auto-pass | Same evidence as §4; the platform-neutral components and hooks are shared. |
| A-1 | Auto-pass + visual | `CheckoutScreen.backNavigation.test.tsx` — "sends the Android hardware back to the menu screen for the role" (asserts the `useAndroidBackToMenu` subscription fires). Real gesture pending. |
| A-2 | Auto-pass + visual | Same row plus "removes the Android hardware back listener on unmount". Repeated-press run needs a device. |
| A-3 | Auto-pass + visual | `CheckoutScreen.responsive.test.tsx` cap + header-above-content assertions; tablet/landscape run pending. |
| A-4 | Auto-pass + visual | Sticky header is `stickyHeaderIndices={[0]}` on the capped ScrollView; line rendering asserted by "renders every cart line inside the body with no empty or loading branch". 10+ line scroll needs a device. |
| A-5 | Manual pending | Logic auto-pass: `CheckoutScreen.test.tsx` (28 tests, incl. reconciliation and native-sheet success) and `CheckoutScreen.postOrder.test.tsx`. Real Razorpay run pending. |

## 6. Unavailable-item validation

| # | Status | Evidence / what remains |
|---|---|---|
| U-1 | Auto-pass | `CheckoutScreen.unavailable.test.tsx` — a normal available line renders with a stepper (`CheckoutScreen.test.tsx` "lists items with a stepper, unique-item count and grand total") |
| U-2 | Manual pending | Logic auto-pass: `CheckoutScreen.removalToast.test.tsx` — "removes a hidden item from cart and shows a toast"; `CheckoutScreen.unavailable.test.tsx` — "mounts the reactive removal watcher with the menu items and active true"; `useOrderRemovalToast.test.tsx` — "removes and announces once active turns true". Needs a chef session acting on a second device. |
| U-3 | Manual pending | Logic auto-pass: `CheckoutScreen.removalToast.test.tsx` — "removes a deleted item from cart and shows a toast"; "does not show toast when items have not changed". Two-session run pending. |
| U-4 | Auto-pass | `CheckoutScreen.removalToast.test.tsx` — "shows a single merged toast when multiple items are removed across separate updates", "does not carry stale names into a later, separate removal toast"; `useOrderRemovalToast.test.tsx` — "resets the merge episode so a later removal does not carry stale names" |
| U-5 | Auto-pass | `CheckoutScreen.unavailable.test.tsx` — "badges an unavailable restored line and mutes it", "blocks the stepper but not removal for an unavailable line", "blocks Place Order while an unavailable line is present" |
| U-6 | Auto-pass | `CheckoutScreen.unavailable.test.tsx` — "re-enables Place Order once every unavailable line is removed", "still allows Place Order when no line is unavailable" |
| U-7 | Auto-pass | Frozen Menu suites unchanged and green (`MenuScreen.test.tsx`, `chefUserSync.test.tsx`, menu data tests); `git diff` shows no change under `client/src/features/menu/components/MenuItemCard/` |
| U-8 | Auto-pass | `OrdersScreen.test.tsx` — history rendering asserts plain `OrderCard` items with no unavailable badge |

## 7. Regression checks

| # | Status | Evidence / what remains |
|---|---|---|
| R-1 | Auto-pass | `OrdersScreen.test.tsx` — Ongoing/Delivered toggle, focus resets, Done ordering + 72h retention; `OrdersScreen.customerCancel.test.tsx` (7 tests) — cancel dialog and notice |
| R-2 | Auto-pass | `BottomTabBar.test.tsx` / `AppHeader.test.tsx` dot suppression; chef kitchen suites untouched and green |
| R-3 | Auto-pass | `CheckoutScreen.test.tsx` — "shows a cart icon and the empty message while the cart is empty" plus the "loader immediately after payment" case; `CartProvider` hydration tests green |
| R-4 | Auto-pass | Added for this walkthrough: `CheckoutScreen.test.tsx` — "blocks Place Order and explains why while the canteen is paused" (paused message + disabled Place Order). This behaviour had no automated coverage before the move. |
| R-5 | Auto-pass | Profile (71 tests), tickets, legal, edit-profile and sign-out suites untouched and green |
| R-6 | Manual pending | Offline gating is a frozen, app-shell concern; its suites stay green, but a real network drop needs a device. |
| R-7 | Auto-pass | `CheckoutScreen.test.tsx` — "reconciles a remembered payment on mount and creates the order", "reconciles a remembered payment silently on tab return (no success pop-up)", "keeps reconciling a dropped checkout while showing the failure pop-up until the order is created"; `CheckoutScreen.postOrder.test.tsx` — "replaces to orders on the reconciliation path too, never pushing" |

## Quality gates (`quickstart.md` §2)

| Gate | Result |
|---|---|
| `npm run test:client` | pass — 159 suites, 1968 tests |
| `npm run test:server` | pass — 68 suites, 1036 tests |
| `npm run typecheck` | pass |
| `npm run typecheck:server` | pass |
| `npm run lint:client` | pass |
| `npm run format:check:client` | pass |
| `npm run lint:server` | pass |
| `npm run format:check:server` | pass |

## Outstanding manual work

Rows still needing a human run with a browser/emulator (and for U-2/U-3/W-12/A-5 a live payment and a second session):

- W-3, W-12, W-14, W-15, W-17 visual/confirmatory parts
- A-1 → A-5 device checks
- U-2, U-3 two-session episodes
- R-6 offline check