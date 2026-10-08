---

description: "Task list for feature 016-checkout-screen — move the customer cart from the Orders tab to a dedicated /checkout screen with a Profile-style back button, unavailable-item treatment, and the notification banner"
---

# Tasks: Separate Checkout Screen with Back Navigation

**Input**: Design documents from `/specs/016-checkout-screen/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/checkout-screen.md, quickstart.md

**Tests**: Included. Constitution Principle X makes TDD **NON-NEGOTIABLE** for this repository, and plan.md records `TDD: PASS`. Every test task below is written and confirmed failing before its implementation task. Because this feature *moves* working code rather than adding new behaviour, most test work is **relocation**: existing, already-green assertions are re-hosted on `CheckoutScreen` so no behavioural claim in FR-002 is ever unpinned.

**Organization**: Tasks are grouped by user story so each story is an independently completable, independently testable increment.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Exact file paths are given in every task

## Conventions for this feature

- **Call the route** `client/app/checkout.tsx`, URL `/checkout?role=<role>`. Mirrors `client/app/profile.tsx`.
- **New screen** lives at `client/src/features/orders/components/CheckoutScreen/` (research D-001). The cart components (`CartOrderCard`, `CartLineRow`, `CartSalesFooter`, `PlaceOrderButton`) are **reused in place** — do not move them.
- **New shared component** is `client/src/components/ScreenBackHeader/` (research D-002). `ProfileHeaderBar` becomes a thin adapter over it and its `.styles.ts` is deleted.
- **Test file naming** follows the existing convention in `client/src/features/orders/components/OrdersScreen/`: `CheckoutScreen.<concern>.test.tsx` beside the component.
- **Do not** add dependencies, change server code, change the cart data model, persistence, sync, payment flow, or `MenuScreen`'s unavailable-item presentation (FR-015, FR-016, FR-026, FR-027).
- **Do not** introduce a loading/empty flash for a returning customer: `CartValue` must not gain a loading flag, and Checkout must not add a hydration gate (FR-022).

## Requirement Traceability

Every functional requirement in `spec.md` maps to at least one task below. Use this to confirm nothing was dropped during the move.

| Req | Requirement in brief | Satisfied by |
| --- | --- | --- |
| FR-001 | Dedicated Checkout destination in the navigation stack | T014, T016 |
| FR-002 | Cart, steppers, removal, warnings, count, total, Place Order unchanged | T013, T016, T017 |
| FR-003 | Reachable from the Menu cart entry point, still non-empty-gated | T021, T022 |
| FR-004 | Orders screen shows order history only | T018, T019, T020 |
| FR-005 | Orders tab cart + warning dots removed, ongoing badge kept | T023, T024 |
| FR-006 | Back button visually consistent with Profile | T005, T006, T016, T030 |
| FR-007 | Back returns to the Menu screen for the role, cart preserved | T026, T028 |
| FR-008 | Back falls back to Menu with no history | T026, T028 |
| FR-009 | Icon-only back control, accessible name, focus order, touch target | T003, T006, T026, T028 |
| FR-010 | Platform back matches the in-app back button | T028 |
| FR-011 | Unavailable line shown, legibly labelled, de-emphasised | T034 |
| FR-012 | Unavailable line cannot be increased but can be removed | T034 |
| FR-013 | Place Order blocked with a plain-language reason | T033, T034 |
| FR-014 | Already-placed order items are not restyled as unavailable | T033 |
| FR-015 | Menu screen's unavailable presentation unchanged | T037, T051 |
| FR-016 | Auto-removal and its notice unchanged, operating from Checkout | T033, T035, T051 |
| FR-017 | Covers restored-unavailable and becomes-unavailable-while-open | T033, T035 |
| FR-018 | Notification banner displayed on Checkout | T039, T041 |
| FR-019 | Banner conditions, Enable, dismissal and reset unchanged | T039, T041, T043 |
| FR-020 | Banner shown nowhere it is not shown today | T042, T041 |
| FR-021 | Checkout has its own empty-cart state | T002, T016, T017 |
| FR-022 | Cart restored before render, no empty-cart flash | T016, T046, T051 |
| FR-023 | Works on web and Android across viewports | T045, T046, T048 |
| FR-024 | All new copy comes from the shared strings file | T002, T005, T006 |
| FR-025 | Signed-in customers only; chef and signed-out redirected | T014, T027, T029 |
| FR-026 | No change to cart data model, persistence, sync or records | T051 |
| FR-027 | Persistence, restoration and post-checkout clearing unchanged | T017, T046, T051 |

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Baseline the repository and land the shared strings every story needs.

- [X] T001 Record a green baseline by running `npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`, `npm run lint:client`, `npm run format:check:client`, `npm run lint:server`, `npm run format:check:server` — all must pass before any change, so later failures are attributable
- [X] T002 [P] Update `client/src/constants/strings.json` per contract C-6: add `common.backAccessibilityLabel` = `"Go back"` and a `checkout` group with `title` = `"Checkout"` and `empty` = `"Your Cart is empty"`; **remove** `profile.backAccessibilityLabel`, `orders.title` and `orders.empty` (moved, not duplicated — Principle VII); leave `orders.placeOrder`, `orders.removeItem`, `orders.feeDisclaimer`, `orders.totalLabel`, `orders.itemsCount*`, `orders.item*Hidden`, `orders.item*Deleted`, `orders.removedHeader`, `orders.notificationBanner*`, `orders.notificationPopup*`, `cart.viewCart` and `realtimeSync.*` untouched

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared plumbing that every user story depends on — the extracted back-header component, the extracted ongoing-order derivation, the three widened order hooks, and the Profile adapter.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T003 [P] Write failing tests for `ScreenBackHeader` in `client/src/components/ScreenBackHeader/ScreenBackHeader.test.tsx` (RED): renders `title`; back `Pressable` has `accessibilityRole="button"` and `accessibilityLabel` equal to the `backAccessibilityLabel` prop; `onPress` calls `onBack` exactly once; emits `<prefix>-header`, `<prefix>-header-group`, `<prefix>-back`, `<prefix>-back-circle`; renders a 36×36 `backCircle` style and `hitSlop={12}`; renders `Feather chevron-left` at size 20 — confirm each fails because the component does not exist
- [X] T004 [P] Write failing tests for the ongoing-order derivation in `client/src/features/orders/hooks/useOngoingOrders.test.tsx` (RED): returns `Confirmed` orders always; additionally returns `Accepted` and `Cancelled` only when `refundFeature` is on (read from `useFeatureFlags`); `ongoingOrderIds` maps `orderId`; returns empty arrays for an empty list — confirm RED
- [X] T005 Create `client/src/components/ScreenBackHeader/ScreenBackHeader.styles.ts` as a token-for-token copy of the current `client/src/features/profile/components/ProfileScreen/ProfileHeaderBar.styles.ts` (`headerBar`, `headerInnerWrap`, `headerInner`, `headerGroup`, `backCircle`, `screenTitle`), exporting `createStyles(theme, topInset)`; use only theme tokens and `dimensions.menuCardMaxWidth`, no hard-coded colors or sizes
- [X] T006 Create `client/src/components/ScreenBackHeader/ScreenBackHeader.tsx` implementing the C-2 contract with props `{ title, backAccessibilityLabel, topInset, onBack, testIDPrefix }`; render the chevron circle and `AppText variant="sectionHeading"` title in a row; make T003 pass (GREEN)
- [X] T007 Create `client/src/features/orders/hooks/useOngoingOrders.ts` exporting `useOngoingOrders(orders: OrderSummary[]): { ongoingOrders: OrderSummary[]; ongoingOrderIds: string[] }`, reading `refundFeature` from `useFeatureFlags()` internally and reproducing the exact filter currently inlined in `OrdersScreen.tsx` (research D-004); make T004 pass (GREEN)
- [X] T008 Refactor `client/src/features/profile/components/ProfileScreen/ProfileHeaderBar.tsx` into a thin adapter over `ScreenBackHeader` — pass `strings.profile.title`, `strings.common.backAccessibilityLabel`, `testIDPrefix="profile"`, and the existing `onBack` (`router.canGoBack() ? router.back() : router.replace('/menu?role=' + role)`); **delete** `client/src/features/profile/components/ProfileScreen/ProfileHeaderBar.styles.ts`; verify `client/src/features/profile/components/ProfileScreen/ProfileScreen.test.tsx` passes **unchanged**, including its `profile-back` and `profile-header-group` assertions
- [X] T009 [P] Widen `client/src/features/orders/hooks/useNotificationBanner.ts` per contract C-4: replace the `statusTab: StatusTab` option with `active: boolean` and change the gate to `active && cartHasItems && !notificationsEnabled && !notificationsOptedOut && suppressedOrderIds === null`; leave `handleEnableNotifications`, `handleDismissNotificationBanner`, `MIN_NOTIFICATION_ENABLE_MS` and the reset effect byte-identical; update the call site in `OrdersScreen.tsx` to pass `active: statusTab === 'ongoing'`
- [X] T010 [P] Widen `client/src/features/orders/hooks/useOrderRemovalToast.ts` per contract C-4: replace the `statusTab: StatusTab` option with `active: boolean`; every `statusTab === 'ongoing'` guard becomes `active`, including the reset effect; leave `REMOVAL_MERGE_KEY`, `formatRemovalMessage` and the merge logic untouched; update the call site in `OrdersScreen.tsx` to pass `active: statusTab === 'ongoing'`
- [X] T011 [P] Widen `client/src/features/orders/hooks/useOrdersHistory.ts` per contract C-4: replace the `statusTab: StatusTab` option with `enableOngoingRefresh: boolean`; keep the cache-load and realtime-subscribe effect unconditional; gate only the authenticated `listOrders` refresh on `enableOngoingRefresh`; update the call site in `OrdersScreen.tsx` to pass `enableOngoingRefresh: statusTab === 'ongoing'`
- [X] T012 Replace the inlined `ongoingOrders` / `ongoingOrderIds` memos in `client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx` with `useOngoingOrders(orders)` from T007, keeping the existing `useFeatureFlags` usage for the ongoing list only; confirm the suite is green

**Checkpoint**: Foundation ready — the shared header, the shared ongoing-order rule and the three screen-agnostic hooks exist, and Profile renders exactly as before. User story implementation can begin.

---

## Phase 3: User Story 1 - Review and Edit the Cart on a Dedicated Checkout Screen (Priority: P1) 🎯 MVP

**Goal**: The editable cart lives on a dedicated `/checkout` destination instead of the Orders tab. The Orders screen is reduced to order history, the Menu screen's cart button points at Checkout, and the Orders tab's cart dots are removed.

**Independent Test**: Add items from the Menu, activate **View Cart**, land on `/checkout`, and verify the cart renders with working quantity steppers, per-line removal, minimum-quantity warnings, item count, total and an enabled **Place Order** that runs the existing payment flow; then open the Orders tab and verify it shows order history only.

### Tests for User Story 1 ⚠️ (write FIRST, confirm they FAIL)

- [X] T013 [P] [US1] Create `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.test.tsx` by relocating the cart and payment cases out of `client/src/features/orders/components/OrdersScreen/OrdersScreen.test.tsx` — move: "shows a cart icon and the empty message while the cart is empty", "lists items with a stepper, unique-item count and grand total", "updates the grand total from the stepper and removes at minimum quantity", "removes an item instantly through its cross button", "sums quantities across products for the total item count", "uses singular wording when exactly one item is in the cart", "renders a place order button whose amount matches the cart total", "sizes the place order button for compact screens", "offers no place order action while the cart is empty", "places an order: session, sheet, confirmation, cart reset …", "shows the loader immediately after payment succeeds so the cart never flashes back", "shows the redirect loader while Razorpay is opening", "shows the cancellation message as soon as Razorpay is dismissed", "shows the cancellation message while cancellation status is being resolved", "asks for a real sign-in instead of attempting payment without a session", "shows the not-completed pop-up and keeps the cart when resolution is unreachable after dismissal", "stays silent and keeps the cart when the provider reports a failed payment", "does not claim success when order confirmation is rejected and the order is not confirmed", "shows the success pop-up only after the order appears in the UI list", "treats an unconfirmed (dismissed) checkout that Razorpay never paid as retryable and keeps the cart", "shows \"Payment Successful\" and clears the cart when Razorpay confirms a dismissed checkout", "keeps reconciling a dropped checkout while showing the failure pop-up until the order is created", "reconciles a remembered payment on mount and creates the order", plus the live-status pop-up cases "shows a success pop-up after the order is confirmed", "shows an error pop-up when the checkout is cancelled and Razorpay never paid", "shows the payment-failed pop-up when a cancelled checkout cannot be verified", "shows \"Payment Successful\" when a dismissed native sheet actually paid"; carry the whole provider/mock scaffolding over verbatim (`expo-router`, `firebase/auth`, `react-native-webview`, `cartApi`, `cartStorage`, `paymentsApi`, `razorpayCheckout`, `ordersApi`, `apiClient`, `useProfile`, `useNotificationPreference` mocks and the `SessionProvider` / `CartProvider` / `MenuDataProvider` / `PaymentLockProvider` wrappers), point the import at `./CheckoutScreen`, and confirm every case fails because that module does not exist yet

### Implementation for User Story 1

- [X] T014 [P] [US1] Create `client/app/checkout.tsx` as a root `Stack` route mirroring `client/app/profile.tsx`: wrap in `AuthGuard`, and in a `CheckoutGate` read `useLocalSearchParams<{ role?: string }>()` and `useSession()`; `<Redirect href="/sign-in" />` when `!isRole(session.role)`; `<Redirect href={`/menu?role=${sessionRole}`} />` when `session.role === 'chef'`, when `params.role` is missing or not a role, or when it does not equal the session role; otherwise render `<CheckoutScreen role={sessionRole} />` — no logic beyond the guard and the render (Principle III)
- [X] T015 [US1] Create `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.styles.ts` exporting `createStyles(theme, { scale })`: move `screen`, `body`, `bigCard`, `emptyCard`, `emptyText`, `emptyCartIcon`, `pausedMessage` from `client/src/features/orders/components/OrdersScreen/OrdersScreen.styles.ts`, and add `content` (flex 1, `self`-centred, `width: '100%'`, `maxWidth: dimensions.menuCardMaxWidth`, `paddingHorizontal: spacing.xl`) for the scroll body; keep `createSegmentOverrides` in the Orders styles file only
- [X] T016 [US1] Create `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.tsx` with prop `{ role: Role; isCompact?: boolean }`, per the composition in data-model.md §2: `useSession`, `useTheme`, `useResponsive`, `useProfile` (for `ownContact`), `useCart`, `useCartValidation`, `useMenuData` (for `canteenStatus`), `useCartLines`, `useOrdersHistory({ enableOngoingRefresh: true })`, `useCheckout`, `useOngoingOrders`; render `ScreenBackHeader` (`title: strings.checkout.title`, `backAccessibilityLabel: strings.common.backAccessibilityLabel`, `testIDPrefix: 'checkout'`, `onBack: () => router.back()` for now — US2 hardens this) as `stickyHeaderIndices={[0]}` child 0 of a `ScrollView` with `testID="checkout-screen"`; then the `NotificationBanner` when `banner.showNotificationBanner`; then the empty card (`testID="checkout-empty"`, `MaterialIcons name="shopping-cart"` size 48, `strings.checkout.empty`) when `lines.length === 0`, otherwise `CartOrderCard` with `canPlaceOrder`, `canteenStatus`, `placing`, `isCompact` and `onPlaceOrder`; then the paused message when `canteenStatus === 'paused'` (`testID="checkout-paused-message"`); then as siblings of the `ScrollView`, `RazorpayWebViewCheckout` when `checkout.webviewCheckout`, `PaymentResultPopup`, and the web-only `NotificationPermissionModal` bound to `banner.notificationPopupVisible`; branch to `ProcessingOverlay` (`testID="order-processing"`) when `checkout.processingOrder` and to the redirect overlay (`testID="payment-redirect-overlay"`) when `checkout.placing && !checkout.webviewCheckout`; do **not** render `SegmentedToggle`, `PlacedOrdersList`, `DeliveredOrdersList`, `ConfirmDialog` or `useCustomerCancel`
- [X] T017 [US1] Make the relocated cases in `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.test.tsx` pass, updating only what the new host legitimately changes: `orders-empty` → `checkout-empty`, `orders-empty-icon` → `checkout-empty-icon`, `orders-paused-message` → `checkout-paused-message`, and the screen root testID `checkout-screen`; every behavioural assertion must be byte-identical to the version in `OrdersScreen.test.tsx`
- [X] T018 [US1] Strip the cart from `client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx`: remove the `useCart`, `useCartValidation`, `useCartLines`, `useCheckout`, `useProfile`, `NotificationBanner`, `CartOrderCard`, `RazorpayWebViewCheckout`, `PaymentResultPopup` and `ProcessingOverlay` usages plus the `strings.orders.title` heading, the empty cart card, the `lines.length === 0` branch and the `ordersDot`-era cart wiring; keep the `SegmentedToggle`, `PlacedOrdersList`, `DeliveredOrdersList`, `useCustomerCancel`, the `ConfirmDialog`, the paused message and the cancel notice; source `ongoingOrders` from `useOngoingOrders`
- [X] T019 [US1] Remove the cart-only styles from `client/src/features/orders/components/OrdersScreen/OrdersScreen.styles.ts` (`bigCard`, `emptyCard`, `emptyText`, `emptyCartIcon`, `heading`), keeping `screen`, `body`, `headerBar`, `list`, `pausedMessage`, `cancelNotice` and `createSegmentOverrides`
- [X] T020 [US1] Prune `client/src/features/orders/components/OrdersScreen/OrdersScreen.test.tsx` down to the cases that still belong to the history screen — "shows the delivered placeholder only while that tab is active", "resets to the Ongoing tab when the screen regains focus", "resets to the Ongoing tab and the top of the list on refocus", "shows the placed-orders empty state on the Ongoing tab when history is empty", and the `OrdersScreen live status sync (009 US3)` cases "keeps the delivered stub empty state when nothing is Done", "renders Done orders newest-first on the Delivered tab via OrderCard", "hides Done orders whose completedAt is past the 72h retention window", "shows only Confirmed orders on the Ongoing tab", "flips a card to Delivered from a subscription push without a refetch" — and delete the now-empty import/mock scaffolding only for the removed concerns; leave `OrdersScreen.customerCancel.test.tsx` and `OrdersScreen.validation.test.tsx` in place until US3 relocates the latter
- [X] T021 [US1] Repoint the cart entry point in `client/src/features/menu/components/MenuScreen/MenuScreen.tsx`: change the `ViewCartButton` `onPress` from `router.navigate('/orders?role=' + role + '&tab=ongoing')` to `router.push('/checkout?role=' + role)`, leaving the `showCartButton` condition (`!isChef && cart.hasItems`), the `useViewCartButtonAnimation` wiring, the label and the accessibility label untouched (FR-003)
- [X] T022 [US1] Update the navigation assertion in `client/src/features/menu/components/MenuScreen/MenuScreen.test.tsx` (currently `expect(mockNavigate).toHaveBeenCalledWith('/orders?role=user&tab=ongoing')`) to expect a `push` of `/checkout?role=user`, keeping the four existing `view-cart-button` visibility assertions unchanged
- [X] T023 [P] [US1] Remove the Orders tab cart indicators per research D-010: delete the `ordersDot` / `ordersDotWarning` props, defaults, dot render block and `orders-dot` testID from `client/src/features/menu/components/AppHeader/AppHeader.tsx` and `client/src/features/menu/components/BottomTabBar/BottomTabBar.tsx`; delete the `ordersDot` / `ordersDotWarning` entries from `client/src/features/menu/components/AppHeader/AppHeader.styles.ts` and `client/src/features/menu/components/BottomTabBar/BottomTabBar.styles.ts`; delete the dot cases (including the `ordersDot = false` prop default in the `BottomTabBar` render helper) from their test files
- [X] T024 [P] [US1] Update `client/app/(tabs)/_layout.tsx`: drop the `useCart` and `useHasUnavailableInCart` imports and calls, the `ordersDot` / `ordersDotWarning` derivations, both `ordersDot` / `ordersDotWarning` memo-comparator keys on `MemoizedAppHeader` and `MemoizedBottomTabBar`, and both props on the rendered `MemoizedAppHeader` and `MemoizedBottomTabBar`; keep the `isKitchen` guard, the ongoing-order badge path and everything else — **keep** the `useHasUnavailableInCart` hook file itself (research D-010)
- [X] T025 [US1] Run `npm run test:client` and `npm run typecheck` and confirm the cart's relocated cases are green against the new host and the Orders screen's remaining history cases are green

**Checkpoint**: User Story 1 is complete — the cart is on `/checkout`, the Orders tab is history-only, and the cart dots are gone.

---

## Phase 4: User Story 2 - Return to the Menu Screen from Checkout (Priority: P1)

**Goal**: The Checkout screen's back control is always available, always labelled, and always lands on the Menu screen — including on a direct web load with no navigation history and on Android hardware back.

**Independent Test**: Open `/checkout`, activate the back control, land on the Menu screen with the cart intact; then hard-reload `/checkout?role=user` and press back again; then repeat on Android with the hardware back control.

### Tests for User Story 2 ⚠️ (write FIRST, confirm they FAIL)

- [X] T026 [P] [US2] Create `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.backNavigation.test.tsx` (RED) reusing the `CheckoutScreen.test.tsx` provider and `expo-router` mocks with a spyable `useRouter` (`{ back, replace, canGoBack, dismissTo, navigate, push }`): when `canGoBack()` is true, pressing `checkout-back` calls `router.back()` and not `router.replace`; when `canGoBack()` is false, pressing `checkout-back` calls `router.replace('/menu?role=user')`; the back control exposes an accessible name; pressing back never mutates or clears the cart; confirm RED against the T016 `onBack`
- [X] T027 [P] [US2] Create `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.route.test.tsx` (RED) rendering `CheckoutRoute` with a mocked `expo-router` and `useSession`: renders `CheckoutScreen` when `params.role` matches the session role; redirects to `/menu?role=user` when the role param is missing; redirects to `/menu?role=user` when the role param is a chef but the session is a user; redirects to `/menu?role=chef` when the session is a chef; redirects to `/sign-in` when there is no session

### Implementation for User Story 2

- [X] T028 [US2] Harden the back control in `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.tsx`: replace `onBack: () => router.back()` with the two-branch decision `router.canGoBack() ? router.back() : router.replace('/menu?role=' + role)`, and add `useAndroidBackToMenu(session.role)` so Android hardware back and the gesture `dismissTo({ pathname: '/menu', params: { role } })` reach the same destination (FR-006, FR-007, FR-010); make T026 green
- [X] T029 [US2] Make `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.route.test.tsx` green, adjusting the route only if the assertions reveal a gap against contract C-1
- [X] T030 [US2] Confirm `client/src/features/profile/components/ProfileScreen/ProfileScreen.test.tsx` still passes unchanged, proving the extraction from T008 caused no visual or behavioural regression on Profile (FR-006 parity, SC-004)
- [X] T031 [US2] Run `npm run test:client` and `npm run typecheck`

**Checkpoint**: User Stories 1 and 2 are independently complete. This is the shippable MVP.

---

## Phase 5: User Story 3 - See Unavailable Cart Items Where They Matter (Priority: P2)

**Goal**: An unavailable cart line is shown on Checkout with the existing muted / strikethrough / **UNAVAILABLE** treatment, cannot be increased, can be removed, and blocks Place Order; the existing auto-removal and its notice now run from Checkout, unchanged. The Menu screen's unavailable presentation stays exactly as it is.

**Independent Test**: Restore a cart containing a line whose menu item is unavailable, open Checkout, and verify the treatment, the blocked stepper, the blocked Place Order, and that removing the line re-enables it. Separately, have a chef mark a cart item unavailable while Checkout is open and verify the existing removal notice appears.

### Tests for User Story 3 ⚠️ (write FIRST, confirm they FAIL)

- [X] T032 [P] [US3] Relocate `client/src/features/orders/components/OrdersScreen/OrdersScreen.validation.test.tsx` to `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.validation.test.tsx`, re-pointing the import at `./CheckoutScreen` and the `describe` label, with assertions unchanged — "disables Place Order when validation reports quantity violation", "shows InlineWarning when cart qty < minimum", "hides InlineWarning when qty meets minimum", "re-enables Place Order when all items valid" — and confirm RED
- [X] T033 [P] [US3] Relocate `client/src/features/orders/components/OrdersScreen/OrdersScreen.removalToast.test.tsx` to `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.removalToast.test.tsx` per the T010 `active` option: keep "removes a hidden item from cart and shows a toast", "removes a deleted item from cart and shows a toast", "does not show toast when items have not changed", "shows a single merged toast when multiple items are removed across separate updates", "does not carry stale names into a later, separate removal toast" with identical assertions; **replace** the two tab-scoped cases ("does not show the unavailable toast on the delivered tab", "dismisses an already-shown unavailable toast when switching to the delivered tab") with equivalents for the `active` flag — removal stays inert when `active` is false and the episode resets when `active` turns false — and confirm RED
- [X] T034 [P] [US3] Create `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.unavailable.test.tsx` (RED) for the restored-cart case: a line with `isUnavailable: true` renders the `strings.realtimeSync.unavailableBadge` label and the muted / strikethrough styles; its `QuantityStepper` is disabled while its remove control is not; Place Order is disabled while any unavailable line is present; removing every unavailable line re-enables Place Order; a placed order containing a now-unavailable item is **not** badged (assert the existing `client/src/features/orders/components/OrderCard/OrderCard.test.tsx` case "shows placed order items without menu availability styling" still holds, and that the Menu screen's item stays greyed and badged via `client/src/features/menu/components/MenuItemCard/MenuItemCard.tsx`)

### Implementation for User Story 3

- [X] T035 [US3] Wire the removal watcher into `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.tsx`: call `useOrderRemovalToast({ items, active: true })` alongside the existing `useMenuData()` `items`, so `cart.remove()` and the merged "no longer available" / "removed from the menu" notice now run from the focused Checkout screen (FR-016); make T033 green
- [X] T036 [US3] Remove `useOrderRemovalToast` (and its now-unused `items` plumbing) from `client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx` and delete `client/src/features/orders/components/OrdersScreen/OrdersScreen.removalToast.test.tsx`; the watcher must exist in exactly one place so the notice never double-fires (research D-005)
- [X] T037 [US3] Make `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.validation.test.tsx` and `CheckoutScreen.unavailable.test.tsx` green; delete `client/src/features/orders/components/OrdersScreen/OrdersScreen.validation.test.tsx`; do **not** modify `client/src/features/orders/components/CartLineRow/CartLineRow.tsx`, `CartOrderCard.tsx`, `client/src/features/cart/hooks/useCartValidation.ts` or `client/src/features/menu/components/MenuItemCard/MenuItemCard.tsx` — their existing behaviour already satisfies FR-011 to FR-015 and any change there is a regression
- [X] T038 [US3] Run `npm run test:client` and `npm run typecheck`

**Checkpoint**: User Stories 1–3 are independently complete.

---

## Phase 6: User Story 4 - Notification Banner Appears on Checkout (Priority: P2)

**Goal**: The existing "notifications are turned off" banner, with its Enable and dismiss actions, is shown on the Checkout screen under exactly its current conditions, and is no longer shown on the Orders screen.

**Independent Test**: With notifications off, a non-empty cart and no dismissal, open Checkout and verify the banner appears, Enable resolves, and dismissal persists across visits; then open the Orders tab and verify no banner appears there.

### Tests for User Story 4 ⚠️ (write FIRST, confirm they FAIL)

- [X] T039 [P] [US4] Relocate `client/src/features/orders/components/OrdersScreen/OrdersScreen.notificationBanner.test.tsx` to `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.notificationBanner.test.tsx`, re-pointing the import at `./CheckoutScreen` and every `orders-notification-banner` testID at `checkout-notification-banner`, keeping the assertions identical — show with notifications off and a non-empty cart, hide when enabled, hide when opted out, hide when the cart is empty, dismiss persists, Enable runs the existing flow and auto-dismisses after the minimum loader — and confirm RED
- [X] T040 [P] [US4] Relocate `client/src/features/orders/components/OrdersScreen/OrdersScreen.notificationPermissionPopup.test.tsx` to `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.notificationPermissionPopup.test.tsx`, re-pointing the import at `./CheckoutScreen`, keeping the web-only `NotificationPermissionModal` assertions identical, and confirm RED

### Implementation for User Story 4

- [X] T041 [US4] Call `useNotificationBanner({ active: true, cartHasItems: cart.hasItems, ongoingOrderIds })` in `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.tsx`, feeding `ongoingOrderIds` from `useOngoingOrders` via `useOrdersHistory` so dismissal still resets on a new confirmed order (FR-018, FR-019); make T039 and T040 green
- [X] T042 [US4] Remove the `NotificationBanner` and `useNotificationBanner` usage, the `banner`-driven `NotificationPermissionModal` and the now-unused `useNotificationPreference` mock plumbing from `client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx`, then delete `client/src/features/orders/components/OrdersScreen/OrdersScreen.notificationBanner.test.tsx` and `client/src/features/orders/components/OrdersScreen/OrdersScreen.notificationPermissionPopup.test.tsx`; the banner must exist in exactly one place (research D-005)
- [X] T043 [US4] Add a regression assertion to `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.notificationBanner.test.tsx` that the banner is **not** rendered anywhere in the tree when the cart is empty and when notifications are enabled, so FR-020 is pinned at the new host
- [X] T044 [US4] Run `npm run test:client` and `npm run typecheck`

**Checkpoint**: User Stories 1–4 are independently complete.

---

## Phase 7: User Story 5 - Use Checkout Reliably on Web and Mobile (Priority: P3)

**Goal**: The Checkout screen is correct and operable on desktop Web and Android — responsive layout, themed, and ending a successful order on the Orders screen where the new order is visible.

**Independent Test**: Complete add-to-cart → Checkout → paid order on a desktop browser and on an Android device, including the platform back control, and confirm both land on Orders with the order visible and no layout, focus or overflow defects.

### Tests for User Story 5 ⚠️ (write FIRST, confirm they FAIL)

- [X] T045 [P] [US5] Create `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.postOrder.test.tsx` (RED): after a successful order the screen calls `router.replace('/orders?role=user')` and never `router.push`, so Back cannot return to an emptied Checkout (research D-006); the success popup is still shown; the same hold applies on the `resolveCheckoutSession` 'paid' recovery path
- [X] T046 [P] [US5] Create `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.responsive.test.tsx` (RED): the body caps at `dimensions.menuCardMaxWidth` and self-centres at desktop width; `isCompact` still sizes the Place Order button on a narrow viewport; the scroll body renders every cart line without a loading or empty branch when lines exist; light and dark theme colour sets both reach the header, cart card and totals

### Implementation for User Story 5

- [X] T047 [US5] In `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.tsx`, navigate to the Orders screen on a confirmed successful order: call `router.replace('/orders?role=' + role)` on the success path and on the `useCheckout` reconciliation path, without touching `useCheckout` itself; make T045 green (FR-023 acceptance is unchanged — the order is still created by the same hook)
- [X] T048 [US5] Confirm the responsive and theming contract in `CheckoutScreen.styles.ts` and `CheckoutScreen.tsx`: every colour, spacing and typography value comes from `useTheme()`, the body caps at `dimensions.menuCardMaxWidth` and self-centres, no `.ios.tsx` or platform-specific file exists, and the only `Platform.OS === 'web'` branch is the notification permission modal; make T046 green
- [X] T049 [US5] Run `npm run test:client`, `npm run typecheck`, `npm run lint:client`, `npm run format:check:client`

**Checkpoint**: All five user stories are independently complete.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T050 [P] Sweep for dead code left by the move: confirm no `ordersDot`, `ordersDotWarning` or `orders-dot` reference remains under `client/`, that `client/src/features/profile/components/ProfileScreen/ProfileHeaderBar.styles.ts` is gone, and that `client/src/features/orders/components/OrdersScreen/` contains no cart-only import
- [X] T051 [P] Verify the frozen surfaces are untouched with `git diff --stat`: `client/src/features/menu/components/MenuItemCard/`, `client/src/features/menu/components/MenuScreen/ViewCartButton.tsx`, `client/src/features/cart/` (context, hooks, services), `client/src/features/orders/hooks/useCheckout.ts`, `client/src/features/orders/components/CartOrderCard/`, `CartLineRow/`, `CartSalesFooter/`, `PlaceOrderButton/`, `NotificationBanner/`, `PaymentResultPopup/`, `ProcessingOverlay/`, `client/src/features/payments/components/RazorpayWebViewCheckout/`, and all of `server/` show no behavioural diff (FR-015, FR-016, FR-026, FR-027)
- [X] T052 [P] Confirm no new dependency was added: `git diff -- client/package.json package.json` is empty, and no new `client/src/` top-level directory appeared
- [X] T053 Run the full quality gate set: `npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`, `npm run lint:client`, `npm run format:check:client`, `npm run lint:server`, `npm run format:check:server` — all must pass
- [X] T054 Execute the `quickstart.md` validation: Web §4 (W-1 → W-20), Android §5 (A-1 → A-5), unavailable items §6 (U-1 → U-8), regression §7 (R-1 → R-7); record the outcome of each row — outcome of every row recorded in `quickstart-validation.md`; browser/device-only rows (W-3, W-12, W-14, W-15, W-17 visuals, A-1 → A-5, U-2, U-3, R-6) are listed there as manual pending
- [X] T055 Confirm the Definition of Done in `.specify/memory/constitution.md` is met and commit with the project convention: `Implemented separate checkout screen`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies — start immediately
- **Foundational (Phase 2)**: depends on Phase 1 (T003's string keys are consumed by T007 and T009) — **blocks all user stories**
- **User Stories (Phases 3–7)**: all depend on Phase 2
  - US2 depends on US1's screen existing (it hardens US1's `onBack`); it can otherwise be built in parallel with US3/US4
  - US3 and US4 are independent of each other and of US2 once US1 lands
  - US5 depends on US1 and on `useCheckout` behaving as before; it can run last
- **Polish (Phase 8)**: depends on all desired stories being complete

### User Story Dependencies

- **US1 (P1)**: starts after Phase 2 — no story dependencies. Delivers the MVP.
- **US2 (P1)**: starts after US1 lands (it modifies `CheckoutScreen.tsx`); needs `ScreenBackHeader` from Phase 2.
- **US3 (P2)**: starts after US1 lands (it mounts `useOrderRemovalToast` on `CheckoutScreen`); independent of US2 and US4.
- **US4 (P2)**: starts after US1 lands (it mounts `useNotificationBanner` on `CheckoutScreen`); independent of US2 and US3.
- **US5 (P3)**: starts after US1 lands; touches `CheckoutScreen.tsx`, so sequence it after US2 to avoid conflicting edits.

### Within Each User Story

- Test tasks MUST be written and confirmed failing before the matching implementation task
- Relocation tasks precede the behavioural edits that justify them (e.g. T039 before T041)
- Story complete before moving to the next priority
- After every task or logical group, run `npm run test:client` to keep the suite green

### Parallel Opportunities

- T003 (strings) can run in parallel with T002
- T004, T005, T010, T011, T012 are all `[P]` within Phase 2 — five independent files
- T015, T024, T032, T033, T034, T039, T040, T045, T046 are all `[P]`
- After US1 lands, US3 and US4 can be worked in parallel by different people; US2 can also proceed alongside them as long as they avoid `CheckoutScreen.tsx` at the same time
- T050, T051, T052 in the Polish phase are all `[P]`

---

## Parallel Example: Phase 2 (Foundational)

```bash
# Launch the failing test-writing tasks together:
Task: "Write failing tests for ScreenBackHeader in client/src/components/ScreenBackHeader/ScreenBackHeader.test.tsx"
Task: "Write failing tests for the ongoing-order derivation in client/src/features/orders/hooks/useOngoingOrders.test.tsx"

# Launch the three hook widenings together (three different files):
Task: "Widen client/src/features/orders/hooks/useNotificationBanner.ts option to active: boolean"
Task: "Widen client/src/features/orders/hooks/useOrderRemovalToast.ts option to active: boolean"
Task: "Widen client/src/features/orders/hooks/useOrdersHistory.ts option to enableOngoingRefresh: boolean"

# Launch the Orders tab indicator removal across its six files:
Task: "Remove ordersDot/ordersDotWarning from client/src/features/menu/components/AppHeader/*"
Task: "Remove ordersDot/ordersDotWarning from client/src/features/menu/components/BottomTabBar/*"
Task: "Update client/app/(tabs)/_layout.tsx"
```

## Parallel Example: User Story 1

```bash
# Launch together — different files, no shared dependency:
Task: "Create client/app/checkout.tsx as a root Stack route mirroring profile.tsx"
Task: "Create client/src/features/orders/components/CheckoutScreen/CheckoutScreen.styles.ts"
Task: "Remove the Orders tab cart indicators from AppHeader/BottomTabBar and app/(tabs)/_layout.tsx"
```

## Parallel Example: User Stories 3 and 4 (after US1 lands)

```bash
# Developer A — unavailable items:
Task: "Relocate OrdersScreen.validation.test.tsx → CheckoutScreen.validation.test.tsx (RED)"
Task: "Relocate OrdersScreen.removalToast.test.tsx → CheckoutScreen.removalToast.test.tsx (RED)"
Task: "Create CheckoutScreen.unavailable.test.tsx (RED)"

# Developer B — notification banner:
Task: "Relocate OrdersScreen.notificationBanner.test.tsx → CheckoutScreen.notificationBanner.test.tsx (RED)"
Task: "Relocate OrdersScreen.notificationPermissionPopup.test.tsx → CheckoutScreen.notificationPermissionPopup.test.tsx (RED)"
```

---

## Implementation Strategy

### MVP First (User Stories 1 and 2)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (blocks everything)
3. Complete Phase 3: User Story 1
4. Complete Phase 4: User Story 2
5. **STOP and VALIDATE**: walk `quickstart.md` §4 W-1 → W-8 and §5 A-1 → A-2; the customer can open a cart from the Menu, edit it, place a paid order and return to the Menu by any back path
6. Ship / demo

US1 alone is not a safe increment: `/checkout` would be reachable by URL and browser back only, with no in-app way out, so **US1 + US2 is the true MVP**.

### Incremental Delivery

1. Phase 1 + Phase 2 → foundation ready (no user-visible change; Profile and Orders render exactly as before)
2. US1 → cart on `/checkout`, Orders history-only → validate → demo (navigation lands, but no in-app exit yet)
3. US2 → back control guarantees the Menu on every path → validate → **ship (MVP)**
4. US3 → unavailable-item treatment and unchanged auto-removal hosted on Checkout → validate
5. US4 → banner on Checkout, gone from Orders → validate
6. US5 → Web/Android parity and the post-order redirect → validate
7. Polish → gates, quickstart walkthrough, commit

### Parallel Team Strategy

With multiple developers:

1. Team completes Phase 1 + Phase 2 together (T004/T005/T010/T011/T012 split cleanly)
2. After Phase 2:
   - Developer A: US1 (route, screen, Orders strip-down)
   - Developer B: the Orders tab indicator removal (T024/T025) once US1's screen exists
3. After US1:
   - Developer A: US3 (unavailable items)
   - Developer B: US4 (banner)
   - Developer C: US2 (back navigation) — coordinate the `CheckoutScreen.tsx` touchpoints; US2 owns the `ScreenBackHeader` and `useAndroidBackToMenu` wiring, US3 owns the `useOrderRemovalToast` wiring, US4 owns the `useNotificationBanner` wiring, US5 owns the success-path navigation
4. US5, then Polish

---

## Notes

- `[P]` tasks touch different files and have no dependency on incomplete tasks
- `[Story]` labels map every task to its user story for traceability against the spec
- Each user story is independently completable and independently testable
- **The dominant pattern in this feature is relocation, not new behaviour.** T014, T032, T033, T039, T040 carry already-green assertions onto a new host. Do not rewrite them, do not weaken them, and do not delete one without a replacement — that is how "existing cart, quantity, checkout and payment functionality unchanged" (FR-002, SC-002) is actually proven rather than asserted
- Where a relocated test's testID changes (`orders-empty` → `checkout-empty`, `orders-paused-message` → `checkout-paused-message`, `orders-notification-banner` → `checkout-notification-banner`), change **only** the testID; every behavioural assertion stays identical
- Commit after each task or logical group, using the project convention (`Implemented <feature name>` / `Refactored <scope>`)
- Stop at any checkpoint to validate the story independently
- Avoid: vague tasks, same-file conflicts, cross-story dependencies that break independence, adding dependencies, touching `server/`, or "improving" the frozen surfaces listed in T051
