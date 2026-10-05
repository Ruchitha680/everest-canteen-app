# Phase 0 Research: Separate Checkout Screen with Back Navigation

**Feature**: `016-checkout-screen` | **Date**: 2026-09-30

All `NEEDS CLARIFICATION` markers were resolved in `/speckit.clarify` before this phase; none remain. The decisions below are design-level questions the spec deliberately left to planning.

---

## D-001: Where the Checkout screen lives in the file tree

**Question**: Should the new screen be a new `features/checkout/` capability, or a component inside the existing `features/orders/`?

**Decision**: `client/src/features/orders/components/CheckoutScreen/`, with the route at `client/app/checkout.tsx`.

**Rationale**: `features/orders/` already owns the *entire* checkout flow this screen must host — `useCheckout` (payment session, pending-payment recovery, order creation), `RazorpayWebViewCheckout`, `PaymentResultPopup`, `ProcessingOverlay`, `CartOrderCard`, `CartLineRow`, `CartSalesFooter`, `PlaceOrderButton`, and `NotificationBanner`. A new `features/checkout/` would have to import from `features/orders` on nearly every line, producing a feature whose components are all cross-feature imports while the capability it duplicates still exists. Keeping it in `features/orders/` means the Checkout screen's imports are the same ones `OrdersScreen` already makes today.

**Alternatives considered**:
- `features/checkout/` — rejected: duplicates the orders capability boundary and produces pervasive cross-feature imports. Also forces either moving `useCheckout` (an unnecessary file move, prohibited by the constitution's out-of-scope list) or importing it from the new feature.
- Relocating the cart components (`CartOrderCard`, `CartLineRow`, `CartSalesFooter`, `PlaceOrderButton`) from `features/orders/components/` into `features/cart/components/` — rejected: the constitution explicitly lists "moving files unnecessarily" as out of scope, and `features/cart/` currently holds the cart *state* layer (context, validation, storage, sync), not presentation. The move adds diff noise and regression risk with no capability benefit.

---

## D-002: How to get a Profile-identical back button without duplicating it

**Question**: `ProfileHeaderBar` renders a 36×36 circular `Pressable` with `Feather chevron-left` and a `canGoBack() ? back() : replace('/menu?role=…')` handler. Copying that into a Checkout header violates Principle V ("duplicating similar components is prohibited"); generalising `ProfileHeaderBar` itself would violate Principle IV (a Profile-local component must not become a cross-feature dependency).

**Decision**: Extract the shared markup into `client/src/components/ScreenBackHeader/` (`.tsx` / `.styles.ts` / `.test.tsx`), and turn `ProfileHeaderBar` into a thin adapter that passes the Profile strings, role and testID prefix. `CheckoutScreen` renders `ScreenBackHeader` directly.

**Rationale**: `ScreenBackHeader` is consumed by two features (`profile`, `orders`), which is exactly the promotion test Principle V sets for moving a component into `client/src/components/`. The styles file is a token-for-token copy of `ProfileHeaderBar.styles.ts`, so the two headers are identical by construction and SC-004 (parity of position, appearance, touch-target size, accessible name) holds structurally rather than needing a manual side-by-side check.

**Interface**:
```
ScreenBackHeader({ title, backAccessibilityLabel, topInset, onBack, testIDPrefix })
```
`onBack` is supplied by the caller because the navigation decision differs per screen: Profile pushes `/profile` and pops back; Checkout must guarantee the Menu screen as its destination. A `testIDPrefix` prop preserves the existing `profile-header`, `profile-header-group`, `profile-back`, `profile-back-circle` testIDs and mints `checkout-*` equivalents, so existing Profile tests keep passing unchanged.

**Alternatives considered**:
- Copy `ProfileHeaderBar` into `features/orders/components/CheckoutHeaderBar/` — rejected: ~50 lines of duplicated markup and styles that must be kept in sync forever; directly prohibited.
- Promote `ProfileHeaderBar` itself to `client/src/components/` — rejected: Principle V says a feature-specific component is promoted only when reused, and promoting the *Profile-named* component would leave an orders screen importing a component named after another feature.
- Reuse the native stack header with `headerBackVisible` — rejected: it would not match the Profile design (custom circle chip, section-heading title, themed card background with bottom border), violating FR-006's "visually consistent with the Profile screen's back button". The root `Stack` also sets `headerShown: false` globally.

---

## D-003: The three hooks that are shaped around `StatusTab`

**Question**: `useNotificationBanner`, `useOrderRemovalToast` and `useOrdersHistory` all take `statusTab: StatusTab` and branch on `statusTab === 'ongoing'`. The Checkout screen has no status tab, so each hook cannot be reused as-is.

**Decision**: Widen each option to a screen-agnostic boolean that means "this is the live cart / ongoing surface", keeping every other condition byte-identical.

| Hook | Before | After | Caller (Orders) | Caller (Checkout) |
|---|---|---|---|---|
| `useNotificationBanner` | `statusTab: StatusTab` | `active: boolean` | `statusTab === 'ongoing'` | `true` |
| `useOrderRemovalToast` | `statusTab: StatusTab` | `active: boolean` | *(hook no longer used here)* | `true` |
| `useOrdersHistory` | `statusTab: StatusTab` | `enableOngoingRefresh: boolean` | `statusTab === 'ongoing'` | `true` |

**Rationale**: `StatusTab` is Orders-screen vocabulary leaking into reusable hooks. `statusTab === 'ongoing'` is only ever a proxy for "the surface where the cart lives and ongoing orders are actionable", which is precisely the Checkout screen after this change. Renaming the parameter to describe that meaning — rather than passing a hard-coded `'ongoing'` from Checkout — keeps the hooks honest, keeps the diff to one line per hook, and preserves every behavioural condition (FR-018: "The banner's display conditions … MUST be unchanged; only the screen on which it is evaluated and displayed changes").

`useOrdersHistory` needs the rename specifically because Checkout must always run the ongoing network refresh: `useCheckout` depends on `orders` + `refreshOrders` to resolve a pending payment after a redirect (the `resolveCheckoutSession` path), so Checkout cannot run with the refresh gated off.

**Alternatives considered**:
- Pass a literal `'ongoing'` from Checkout — rejected: leaves `StatusTab` coupling in place and makes the Checkout screen claim to be an Orders tab.
- Duplicate the hooks into checkout-specific variants — rejected: three copies of the same state machine (FR-018 explicitly forbids changing banner behaviour).
- Delete `useOrdersStatusTab` — rejected: the Orders screen still needs the On going/Delivered toggle. Only its interaction with the three hooks above changes.

---

## D-004: The ongoing-order derivation is needed in two places

**Question**: `OrdersScreen` computes `ongoingOrders` inline (filtering by status, gated on the `refundFeature` flag) and then `ongoingOrderIds`. Checkout needs `ongoingOrderIds` too, because `useNotificationBanner` uses it to decide when a dismissal should be reset by a new confirmed order. Copying the filter would duplicate the refund-flag rule — a correctness hazard, since the two copies could disagree about which orders count as ongoing.

**Decision**: Extract `client/src/features/orders/hooks/useOngoingOrders.ts` returning `{ ongoingOrders, ongoingOrderIds }`, consumed by both screens.

**Rationale**: One definition of "ongoing", one place that reads the `refundFeature` flag, and one place to update when the status set changes. Keeps FR-019 ("dismissal persistence and its reset-on-new-order behaviour MUST be unchanged") verifiable by construction.

**Alternatives considered**:
- Checkout deriving ids from `useOrdersHistory().orders` without the refund-flag filter — rejected: would reset the banner's dismissal for order statuses the banner does not currently treat as ongoing, changing FR-019 behaviour.
- Reading the flag directly inside `useNotificationBanner` — rejected: the banner would need its own copy of the ongoing rule.

---

## D-005: Where the notification banner lives after the move

**Question**: FR-017/FR-018 relocate the banner to Checkout, but the Orders screen's "On going" tab satisfies the banner's `cartHasItems` condition just as well, so the spec text can be read as leaving it on both screens.

**Decision**: The banner is **relocated exclusively** to the Checkout screen. It is removed from `OrdersScreen`.

**Rationale**: FR-001/FR-004 make Checkout the only surface that presents the cart, and FR-017 says "only the screen on which it is evaluated and displayed **changes**" — singular. Keeping a second copy on the Orders tab would put a "notifications are turned off" prompt above a screen that no longer shows a cart, in a place where the customer has no order to be notified about yet. Criterion #5's intent ("Display the existing notification banner on the Checkout screen") is served by relocation, not duplication.

**Consequence to verify**: `useOrderRemovalToast` is likewise removed from `OrdersScreen` and mounted on Checkout only. Today, a cart line that becomes unavailable while the user is on the Orders "On going" tab is removed there and toasted there. After the move, `CartMenuSync` still *records* the removal (it does not remove unavailable items itself — see `client/src/features/cart/context/CartMenuSync.tsx`, which calls `recordRemoval` and `continue`s), and the actual `cart.remove()` + notice now happen on Checkout. The end state of the cart is identical; only the surface that performs the removal and shows the notice changes, which is what FR-016 intends by "unchanged … operate from the Checkout screen".

**Alternatives considered**:
- Keep the banner on both screens — rejected: duplicate prompt, ambiguous dismissal semantics, and contradicts FR-017's "only the screen … changes".
- Keep the removal toast on both screens — rejected: two mounted watchers would both call `cart.remove()` and both fire the merged notice, double-toasting.

---

## D-006: Destination after a successful order

**Question**: Today the customer places an order from the Orders screen and the new order appears inline in `PlacedOrdersList` beneath the cart, with the success popup over it. Checkout has no order list, so success would otherwise leave the customer on an empty-cart screen.

**Decision**: On a confirmed successful order, Checkout `router.replace`s to `/orders?role=<role>` so the new order is visible in the On going list, exactly as today. The success popup still shows.

**Rationale**: US5 scenario 4 requires the customer to end up at "the existing post-order destination" with the existing order visible. Navigating to Orders reproduces today's end state — new order at the top of On going plus the success popup — rather than stranding them on an empty Checkout. `useCheckout` already calls `cart.reset()` and `refreshOrders()` on every success path (including the `resolveCheckoutSession` 'paid' recovery path), so the Orders screen renders the new order without extra work.

**Alternatives considered**:
- Stay on Checkout and show the empty state plus popup — rejected: the customer cannot see or track the order they just paid for, and it diverges from current behaviour for no benefit.
- Push (rather than replace) `/orders` — rejected: `replace` prevents Back from returning to a Checkout that is now empty; the back button's contract is "return to the Menu screen", and an empty Checkout in history is a dead end.
- `router.push('/orders?role=…&tab=ongoing')` from the Menu screen's cart button — rejected: the `tab` param is not read by any route (`orders.tsx` ignores it; `useOrdersStatusTab` defaults to `'ongoing'` on focus), and carrying a dead param invites confusion. The existing `?tab=ongoing` in `MenuScreen.tsx` is dropped when its navigation target changes.

---

## D-007: Route shape, role gating, and the Chef

**Question**: The route must be a stack destination with a web-resolvable URL, must reject unauthenticated and Chef visitors, and must survive a direct load with no navigation history.

**Decision**: `client/app/checkout.tsx` as a root `Stack` sibling of `(tabs)`, `profile.tsx` and the legal pages, URL `/checkout?role=<role>`, with a `CheckoutGate` mirroring `ProfileGate`:

```
<AuthGuard> → if (!isRole(session.role)) <Redirect href="/sign-in" />
            → if (session.role === 'chef')        <Redirect href={`/menu?role=chef`} />
            → if (params.role !== session.role)   <Redirect href={`/menu?role=${sessionRole}`} />
            → else <CheckoutScreen role={sessionRole} />
```

**Rationale**: Copying `ProfileGate`'s shape (rather than inventing a new gate) is what makes the two screens behave identically on a role mismatch, which FR-025 requires. Role is read from `useSession()`; the `?role=` param is validated but never trusted, so the URL cannot grant access (Principle XIII). `?role=` is still carried because every tab and pushed screen in this app carries it and the tab-shell comment in `client/app/(tabs)/_layout.tsx` documents that omitting it remounts tab content.

`useAndroidBackToMenu(session.role)` is mounted on Checkout. It is already the app's single Android hardware-back policy (used by Orders, Tickets and Kitchen) and `router.dismissTo({ pathname: '/menu', params: { role } })` lands on the Menu screen, matching the in-app button's `canGoBack() ? back() : replace('/menu?role=…')` outcome. Reusing it satisfies FR-010 without a new back handler (FR-007's `canGoBack()` fallback covers the web cold-start case, where the header button is the only control).

**Alternatives considered**:
- A `/(checkout)/` route group — rejected: adds a group for a single route; the app's pushed screens (`profile`, `contact-support`, `privacy-policy`, `terms-of-service`, `refund-cancellation`) are all flat files at the root.
- A new tab — rejected: the spec's explicit requirement is a back button returning to the Menu screen, which a tab cannot provide.
- Letting a Chef see an empty Checkout — rejected: FR-025 forbids it, and a Chef has no cart to check out.

---

## D-008: Empty cart reached by direct URL

**Question**: `ViewCartButton` is hidden when the cart is empty, so `/checkout?role=user` can be reached with an empty cart by typing the URL or resuming a session.

**Decision**: Render the existing empty-cart card (`shopping-cart` icon + "Your Cart is empty") on Checkout. No redirect.

**Rationale**: FR-021 mandates the Checkout screen's own empty state, and a redirect would fight the back button (the customer would be bounced before they could press it). The empty card is the same `bigCard` + `emptyCard` visual already in use, relocated with its styles.

**Alternatives considered**:
- Redirect an empty cart to the Menu screen — rejected: breaks the back button's determinism and makes a bookmarked/refreshed URL non-deterministic.
- Hiding the Checkout screen behind a loading gate until cart hydration completes — rejected: FR-022 requires the restored cart to be shown before first paint, and `CartValue` deliberately has no loading flag (spec 011, FR-004). The root font gate plus `CartProvider` hydration already cover this.

---

## D-009: Strings — which keys move, which are added, which are shared

**Question**: The screen needs a title, an empty-cart message, and a back-button accessible name. Two screens now need the last one.

**Decision**:
- Add a `checkout` group: `checkout.title = "Checkout"`, `checkout.empty = "Your Cart is empty"` (verbatim, unchanged wording).
- **Move** `orders.title` and `orders.empty` into `checkout` (they were only used by the cart section) rather than duplicating them — Principle VII.
- Add `common.backAccessibilityLabel = "Go back"` and **remove** `profile.backAccessibilityLabel`; `ProfileHeaderBar` reads the shared key. Two screens consuming one literal is precisely the case Principle VII covers, and two keys with the same value is the duplication it forbids.

**Rationale**: The title becomes "Checkout" because the user named the screen that way and every acceptance criterion calls it the Checkout screen. The empty-cart copy stays verbatim because criterion #6 asks for unchanged cart behaviour and the wording is not part of the requested change.

**Alternatives considered**:
- Title "Cart" (reuse `orders.title` verbatim) — rejected: the route, the spec and the acceptance criteria all say "Checkout"; a screen titled "Cart" reachable from a "View Cart" button also leaves "checkout" as internal-only vocabulary.
- Keep `profile.backAccessibilityLabel` and add `checkout.backAccessibilityLabel` with the same value — rejected: duplicated literal in `strings.json`.
- Move the cart component strings (`orders.removeItem`, `orders.placeOrder`, `orders.feeDisclaimer`, `orders.totalLabel`, `orders.itemsCount*`) into the `checkout` group — rejected: those components are not moving, so relocating their keys would be gratuitous churn; the strings stay where their consumers are.

---

## D-010: Removing the Orders tab cart indicators

**Question**: `client/app/(tabs)/_layout.tsx` derives `ordersDot = !isKitchen && cart.hasItems` and `ordersDotWarning = !isKitchen && hasUnavailable` and threads them into `AppHeader` and `BottomTabBar` (plus their memo comparators and styles). FR-005 removes both.

**Decision**: Delete the two props, the dot render blocks, the two style entries, the two memo-comparator keys, and the `useHasUnavailableInCart()` call in the tab layout. `AppHeader`, `BottomTabBar`, their styles and their tests are edited to match. The `useHasUnavailableInCart` hook itself is **kept** — it is feature API, still meaningful, and Principle XII forbids deleting code this feature does not need to touch.

**Rationale**: A dot on a history-only tab would send the customer to a screen with no cart, which is the exact confusion the clarification session rejected. The ongoing-order badge is a separate prop path and is untouched.

**Alternatives considered**:
- Pass `ordersDot={false}` / `ordersDotWarning={false}` — rejected: leaves dead props, dead styles and dead branches behind, which Principle XII prohibits ("no unused code").
- Remove only the warning dot — rejected: rejected in clarification (Q4, Option A).

---

## D-011: Where the cart components and their tests end up

**Question**: `OrdersScreen.test.tsx` (1553 lines), `OrdersScreen.notificationBanner.test.tsx` and `OrdersScreen.notificationPermissionPopup.test.tsx` cover cart, banner, checkout and payment behaviour that is moving to a new host component. Deleting them loses coverage; leaving them names a host that no longer owns the behaviour.

**Decision**: Move the cart/banner/checkout cases to `CheckoutScreen.test.tsx`, `CheckoutScreen.notificationBanner.test.tsx` and `CheckoutScreen.notificationPermissionPopup.test.tsx` **before** stripping `OrdersScreen.tsx`, then delete the two specialised Orders files and prune `OrdersScreen.test.tsx` down to history-only cases.

**Rationale**: TDD in the RED → GREEN sense for a move: the tests that pin the cart's behaviour already exist and are green against the old host, so relocating them keeps them green against the new host without ever weakening an assertion. The existing provider scaffolding in those files (`SessionProvider`, `CartProvider`, `MenuDataProvider`, `PaymentLockProvider`, the `expo-router` mock, the cart/payments API mocks) is reusable verbatim, which is what makes the relocation cheap.

**Alternatives considered**:
- Keep the tests against `OrdersScreen` — rejected: the host no longer renders a cart, so the tests would fail and would have to be deleted anyway.
- Rewrite the suite from scratch on the new host — rejected: discards working, already-green behavioural coverage and violates "Existing functionality is not unintentionally affected".

---

## Deferred to `/speckit.tasks`

- Exact task split and ordering (which moves precede which edits so the suite stays green at every commit).
- Whether `CheckoutScreen` renders `ScreenBackHeader` inline or through a one-line `CheckoutHeaderBar` wrapper; the plan assumes inline (fewer components, identical result).
- Test-case-by-test-case mapping for the relocated files.
