# Quickstart: Separate Checkout Screen with Back Navigation

**Feature**: `016-checkout-screen` | **Date**: 2026-09-30

Reference for validating the delivered Checkout screen on **Android** and **Web**. Read `spec.md` for the requirements and `contracts/checkout-screen.md` for the interfaces being validated.

---

## 1. Prerequisites

```bash
node -v            # >= 22 (repo engines)
npm install
```

Nothing new to install — this feature adds **no dependency**.

## 2. Quality gates (run before and after implementation)

```bash
npm run test:client          # jest-expo project 'client'
npm run test:server          # must stay green — no server code is touched
npm run typecheck            # tsc --noEmit across the workspace
npm run typecheck:server
npm run lint:client
npm run format:check:client
npm run lint:server
npm run format:check:server
```

All seven must pass. `npm run test:server`, `typecheck:server`, `lint:server` and `format:check:server` are expected to be unaffected — a change there signals an accidental edit outside the client.

## 3. Run the app

```bash
npm run dev            # client + server together (uses infisical for dev secrets)
```

Platform-specific:

```bash
cd client && npx expo start --web     # Web (React Native Web via Expo)
cd client && npx expo start --android # Android (Expo Go or dev build)
```

Sign in as a **user** (a chef account is needed only for the negative tests in §6).

## 4. Web validation

| # | Step | Expected |
|---|---|---|
| W-1 | Sign in, add 2 different items to the cart from the Menu screen | Floating **View Cart** button appears |
| W-2 | Press **View Cart** | URL becomes `/checkout?role=user`; header shows a back chevron and the title **Checkout** |
| W-3 | Compare the back control with Profile's | Identical circle, icon, size and spacing; accessible name "Go back" on both |
| W-4 | Change a quantity, remove a line | Line, item count and total update immediately |
| W-5 | Set a quantity below an item's minimum | The existing minimum-quantity warning appears; Place Order is blocked |
| W-6 | Press the back control | Menu screen, same role, cart intact |
| W-7 | **Hard-reload** `/checkout?role=user` directly (no history) | Checkout renders; back control still present |
| W-8 | Press back after that hard reload | Menu screen — no dead end, no blank route |
| W-9 | Open `/checkout?role=chef` while signed in as a user | Redirects to `/menu?role=user` |
| W-10 | Sign out, then open `/checkout?role=user` | Redirects to `/sign-in` |
| W-11 | Sign in as a chef, open `/checkout?role=chef` | Redirects to the chef Menu; no cart shown |
| W-12 | Place a real order (test payment) | Success popup shows; you land on **Orders** with the new order at the top of *On going*; cart is empty |
| W-13 | After W-12, press Back | You do **not** return to an empty Checkout |
| W-14 | Widen the window past the mobile breakpoint, and narrow it back | Content stays within the app's content width; header and Place Order stay reachable |
| W-15 | Tab through the page | Back control → quantity steppers → remove controls → banner actions → Place Order, all reachable and operable |
| W-16 | Light theme, then dark theme | Header, banner, cart lines, warnings and totals all re-theme; no hard-coded colors |
| W-17 | Disable notifications in the browser, clear the dismissed-banner state, open Checkout with a non-empty cart | The "Notifications are turned off" banner appears; **Enable** opens the browser permission modal |
| W-18 | Dismiss the banner, leave Checkout, return | Banner stays dismissed |
| W-19 | Visit the **Orders** tab | Order history only — no cart lines, no totals, no Place Order, **no notification banner** |
| W-20 | Look at the Orders tab indicator with items in the cart | No cart dot and no warning dot; the ongoing-order badge is unchanged |

## 5. Android validation

Repeat §4 steps W-1 → W-19 on a device or emulator, plus:

| # | Step | Expected |
|---|---|---|
| A-1 | Open Checkout, press the **hardware back** button / back gesture | Menu screen, cart intact (FR-010) |
| A-2 | Repeat A-1 several times in a row | Always Menu; never a crash or blank screen |
| A-3 | Go to a wide viewport equivalent (tablet / landscape) | Layout adapts; back control remains visible above the content |
| A-4 | Long cart (10+ lines) | List scrolls; Place Order reachable; back control stays put |
| A-5 | Complete a real order | Payment flow, success popup and redirect to Orders behave exactly as before the move |

## 6. Unavailable-item validation (the tricky part — read the spec note first)

Per the clarification decision, **auto-removal is unchanged**. `CartMenuSync` *records* the removal; the actual `cart.remove()` + notice happen on the focused Checkout screen. So the unavailable treatment is observable in a short window, and the auto-removal is the final outcome. Test both halves.

| # | Step | Expected |
|---|---|---|
| U-1 | Sign in as a **chef** on a second browser profile/device. Add item A to the cart as a user, open Checkout | A appears as a normal line |
| U-2 | As the chef, mark item A unavailable **while the user's Checkout screen is open** | The user's line is removed from the cart and the existing "no longer available and was removed from your cart" notice appears (FR-016) |
| U-3 | Repeat U-2 with a chef who instead **deletes** item A | Line removed; the existing "removed from the menu and your cart" notice appears |
| U-4 | Remove several unavailable items in one episode | The notices merge into one, exactly as today |
| U-5 | Restore a cart whose line is **already** unavailable before Checkout opens (restore persisted cart state, or disable network long enough to seed it) | The line renders muted with strikethrough text and the **UNAVAILABLE** badge; its quantity cannot be increased; remove still works; Place Order is blocked (FR-011, FR-012) |
| U-6 | Remove every unavailable line | Place Order becomes available again |
| U-7 | Visit the **Menu** screen with an unavailable item present | The item is still listed, greyed, badged "Unavailable", stepper disabled, sorted last — **unchanged** (FR-015) |
| U-8 | View an order you already placed that contains a now-unavailable item | Its items are **not** badged as unavailable (FR-014) |

## 7. Regression checks on untouched behaviour

| # | Step | Expected |
|---|---|---|
| R-1 | Orders tab: switch On going ↔ Delivered | Toggle, badges, order lists, cancel-order dialog and cancel notice all behave as before |
| R-2 | Chef: open the Orders tab | Kitchen screen unchanged; chef's cart dot still suppressed |
| R-3 | Place an order, kill the app, reopen, open Checkout | Restored cart shown with no empty-cart flash (FR-022) |
| R-4 | Pause the canteen (chef), then open Checkout | Paused message shown; Place Order blocked |
| R-5 | Tickets tab, Profile screen, legal pages, Edit Profile, Sign Out, Delete Account | Unchanged |
| R-6 | Disconnect the network | Existing Offline screen still blocks every screen, Checkout included |
| R-7 | Place an order, interrupt at the payment redirect, return | Existing pending-payment recovery and payment-result popups behave as before |

## 8. Test-file map

| File | Covers |
|---|---|
| `client/src/components/ScreenBackHeader/ScreenBackHeader.test.tsx` | title rendering, accessible name, `onBack`, emitted testIDs, touch target |
| `client/src/features/profile/components/ProfileScreen/ProfileScreen.test.tsx` | existing Profile back-button assertions must pass **unchanged** |
| `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.test.tsx` | cart lines, quantities, removal, totals, empty state, paused, processing overlay, min-quantity warning |
| `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.notificationBanner.test.tsx` | banner conditions, enable, dismiss persistence |
| `client/src/features/orders/components/CheckoutScreen/CheckoutScreen.notificationPermissionPopup.test.tsx` | web-only permission modal |
| `client/src/features/orders/components/OrdersScreen/OrdersScreen.test.tsx` | history-only screen after the strip-down |
| `client/src/features/menu/components/AppHeader/AppHeader.test.tsx`, `BottomTabBar/BottomTabBar.test.tsx` | dot cases removed; tab switching unchanged |
| `client/src/features/menu/components/MenuScreen/MenuScreen.test.tsx` | View Cart navigates to `/checkout?role=…` |
| route test for `client/app/checkout.tsx` | chef redirect, role-mismatch redirect, signed-out redirect, successful render |

## 9. Common failures and where to look

| Symptom | Look at |
|---|---|
| Back button dead-ends on web | `ScreenBackHeader`'s `onBack` — is the `canGoBack()` fallback present? |
| Checkout renders but the Orders tab is blank | `OrdersScreen.tsx` — did the `ScrollView` lose its `flex: 1` / `list` style when the cart block was removed? |
| Cart shows an empty flash on entry | `CartProvider` hydration vs. render order; do **not** add a loading flag to `CartValue` |
| Banner never appears on Checkout | `useNotificationBanner({ active: true, … })` — is `cartHasItems` wired to `cart.hasItems`? |
| Banner never resets after a new order | `useOngoingOrders` — must include the `refundFeature` gate, or the ids will not match |
| Place Order always disabled | `canPlaceOrder` from `useCartValidation`, plus `canteenStatus === 'paused'` |
| Dots still appear on the Orders tab | `client/app/(tabs)/_layout.tsx` memo comparators and `AppHeader` / `BottomTabBar` render blocks |
| Profile back button test fails | `ScreenBackHeader` must emit `profile-*` testIDs from `testIDPrefix` |
| Payment popup never appears | `useOrdersHistory({ enableOngoingRefresh: true })` on Checkout — the post-payment resolution depends on it |
