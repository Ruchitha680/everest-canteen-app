# Implementation Plan: Separate Checkout Screen with Back Navigation

**Branch**: `feature/016-checkout-screen` | **Date**: 2026-09-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/016-checkout-screen/spec.md`

## Summary

The customer's editable cart currently lives as the "On going" section of the Orders tab (`client/src/features/orders/components/OrdersScreen/OrdersScreen.tsx`). This feature moves it onto a new, dedicated `/checkout` stack route — a sibling of `/profile`, with a `ProfileHeaderBar`-style back button that returns to the Menu screen — and reduces the Orders screen to order history only.

The move is presentation and navigation only. `useCart`, `useCartLines`, `useCartValidation`, `CartOrderCard`/`CartLineRow`/`CartSalesFooter`/`PlaceOrderButton`, `useCheckout`, the Razorpay WebView/native checkout, the pending-payment recovery path, cart persistence, and cart sync are all reused unmodified. The Orders tab's cart dot and unavailable warning dot are removed, since the cart no longer lives on that screen.

Implementation shape: a new `client/app/checkout.tsx` route (routing-only, per Principle III) delegating to a new `CheckoutScreen` under `features/orders/components/`; a new shared `ScreenBackHeader` component in `client/src/components/` that both `ProfileHeaderBar` and the Checkout header consume, so the back affordance is written once; three existing order hooks have their `statusTab`-shaped options widened to a screen-agnostic boolean so they can be driven by the Checkout surface as well as the Orders "On going" tab; and one small derived-data hook (`useOngoingOrders`) is extracted from `OrdersScreen` so the banner's dismissal bookkeeping has a single definition. No new dependencies, no server changes, no changes to the cart data model or the payment flow.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict); React Native 0.86; Expo SDK 57; React 19.2; expo-router 57 (client only — no server changes)

**Primary Dependencies**: `expo-router` ^57 (existing — `Stack`/`Tabs`/`Redirect`/`useRouter`/`useFocusEffect`); `@expo/vector-icons` (existing — `Feather chevron-left`, `MaterialIcons shopping-cart`); `react-native-safe-area-context` (existing — `useSafeAreaInsets`); `@expo/vector-icons`+`lucide-react-native` unchanged. **No new dependencies.**

**Storage**: Unchanged — `@react-native-async-storage/async-storage` for cart and order caches (`features/cart/services/cartStorage.ts`, `features/orders/services/userOrdersStorage.ts`) and Firestore realtime listeners for menu items. No new storage keys, no schema change, no new persisted data.

**Testing**: `jest-expo` + `react-test-renderer` (monorepo root `jest.config.js`, project `client`, `setupFiles: jest.client.setup.js`); run via `npm run test:client`; quality gates `npm run typecheck`, `npm run lint:client`, `npm run format:check:client`

**Target Platform**: Android + Web (single Expo app via React Native Web); iOS explicitly out of scope; no `.ios.tsx` files

**Project Type**: Mobile + Web application (single Expo client, `client/` only)

**Performance Goals**:
- Checkout paints cart content on the first frame for a returning customer — no empty-cart flash. Satisfied by the existing root font gate plus `CartProvider` hydration; the new route adds no loading state of its own.
- Opening Checkout issues **zero** new network requests. The screen reuses hydrated contexts; the only request it drives is the existing order-history fetch already performed for payment recovery.
- Quantity changes, totals, and the Place Order → payment → order flow keep their current latency; no new work is added to those paths.

**Constraints**:
- No new state-management, UI, or navigation libraries.
- No changes to `useCart`, `useCartValidation`, `useCheckout`, `CartOrderCard`, `CartLineRow`, `CartSalesFooter`, `PlaceOrderButton`, `NotificationBanner`, `RazorpayWebViewCheckout`, `PaymentResultPopup`, `ProcessingOverlay`, or any payments/cart/orders service.
- No changes to the cart data model, persistence contract, server sync, order records, or payment integration.
- Colors, spacing, typography, and radii come from `useTheme()` / `client/src/theme/`; no new palette entries and no hard-coded colors.
- All new user-facing copy in `client/src/constants/strings.json`.
- `client/app/` stays routing/layout only.
- `MenuScreen`'s unavailable-item presentation, the auto-removal of unavailable cart lines, and the removal notice are all behaviourally frozen (FR-015, FR-016).
- `OrderCard` must keep never restyling placed-order items as unavailable (FR-014).

**Scale/Scope**: 1 new route, 1 new screen component, 1 new shared header component, 1 new derived-data hook, 3 hook signature widenings, 2 component prop removals, 1 new strings group, 1 string key move. ~20 files touched, 9 created; 0 dependencies added; 0 server files changed.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I (Client/Server Separation)**: PASS — the entire feature is client-side navigation and presentation. No endpoint, payload, or server behaviour is added or altered.
- **II (Platform Scope)**: PASS — one Expo route renders through React Native Web on Web and through Expo on Android. No `.ios.tsx` files, no platform-specific forks; `Platform.OS === 'web'` is used only where the existing banner/payment code already branches (notification permission modal).
- **III (Expo Router / `app/` routing-only)**: PASS — the only new `app/` file is `client/app/checkout.tsx`, which contains `AuthGuard` + a role gate and renders `<CheckoutScreen>`, exactly mirroring `client/app/profile.tsx`. No logic, hooks, services, types, or components land in `app/`. The route is a root `Stack` sibling of `(tabs)`, `profile`, and the legal pages.
- **IV (Feature-Based Frontend)**: PASS — the screen and the widened hooks live in the existing `features/orders/` capability that already owns `useCheckout`, `CartOrderCard`, and the banner. `ScreenBackHeader` is promoted to `client/src/components/` only because it is genuinely shared by two features (Profile, Checkout) — the promotion test in Principle V is met. No API calls are added to UI components; the screen consumes the same hooks the Orders screen does today.
- **V (Component Structure)**: PASS — new components follow `ComponentName.tsx` / `.styles.ts` / `.test.tsx` beside each other. No `index.ts` barrels. The single most important compliance point: the Profile back-button markup is **not** copied. It is extracted once into `ScreenBackHeader` and `ProfileHeaderBar` becomes a thin adapter, which is what "existing components MUST be reused before creating new ones; duplicating similar components is prohibited" requires.
- **VI (TypeScript Strictness)**: PASS — no new domain types. `CartLine`, `CartTotals`, `OrderSummary`, `StatusTab`, `MenuTab`, and `Role` are reused. The three widened hooks swap a `StatusTab` parameter for a `boolean`; no `any`, no assertions beyond the existing `isRole` narrowing already used in `orders.tsx`/`profile.tsx`.
- **VII (Centralized Strings)**: PASS — a new `checkout` group is added for the screen title and empty-cart copy. `orders.title` / `orders.empty` move to it rather than being duplicated. The back button's accessible name is single-sourced into a new `common` group and `profile.backAccessibilityLabel` is removed, because two screens now consume that literal — leaving two keys with the same value would be exactly the duplication Principle VII prohibits.
- **VIII (Styling/Theming/Responsive)**: PASS — `ScreenBackHeader` reuses the Profile header's existing token set (`colors.card`, `colors.actionBg`, `colors.border`, `spacing.*`, `dimensions.menuCardMaxWidth`) so the two headers are pixel-identical by construction. The screen body reuses the Orders screen's `maxWidth: dimensions.menuCardMaxWidth` + `useResponsive().scale` pattern, so it adapts to narrow and wide viewports through existing tokens. No new palette entries, no changed branding.
- **IX (Backend Layered Architecture)**: N/A — no backend changes.
- **X (TDD)**: PASS — the route gate, `ScreenBackHeader`, the Checkout screen's empty/banner/processing/paused branches, the back-navigation fallback, and each of the three widened hooks are written test-first (RED → GREEN → REFACTOR). Existing Orders screen cart tests are moved to the new screen's test file **before** the strip-down, so the cart's behaviour is pinned by tests that exist prior to the move.
- **XI (Testing Standards)**: PASS — behaviour-focused tests covering happy path, error/edge paths (deep link with no history, empty cart, chef role, mid-payment back), accessibility naming, and the unchanged-behaviour guarantees in FR-015/FR-016. Tests sit beside their components per Principle XI.
- **XII (Code Quality)**: PASS — reuses every existing cart, checkout, banner, overlay, and popup component; the shared header prevents duplication; `useOngoingOrders` prevents a second copy of the ongoing-order derivation; `ordersDot`/`ordersDotWarning` are removed rather than left dead. No unrelated refactoring: the legal pages, tickets, kitchen, auth, and payments internals are untouched.
- **XIII (Security)**: PASS — no secrets, no new storage of credentials, no new network surface. The route sits behind the existing `AuthGuard` and resolves role from `useSession()`, never from the URL alone, so the `?role=` param cannot grant access.

**Out-of-scope guard**: No server work; no new dependencies; no changes to cart persistence, cart sync, cart validation, order placement, or payment integration; no changes to `MenuScreen`'s unavailable-item treatment; no change to the Orders tab's On going/Delivered toggle, order lists, or cancel-order flow; no change to `OrderCard`; no change to Profile's visual output.

## Project Structure

### Documentation (this feature)

```text
specs/016-checkout-screen/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output — decisions & alternatives
├── data-model.md        # Phase 1 output — screen/navigation/derived-state model
├── quickstart.md        # Phase 1 output — setup + platform validation steps
├── contracts/           # Phase 1 output — Checkout screen interface contract
│   └── checkout-screen.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
# Client — new route (routing only, Principle III)
client/app/
└── checkout.tsx                        # NEW: /checkout?role= — AuthGuard + role gate → <CheckoutScreen>

# Client — new shared component (2 features consume it → promotion justified)
client/src/components/
└── ScreenBackHeader/
    ├── ScreenBackHeader.tsx            # NEW: header bar + back circle (chevron-left) + title; onBack
    ├── ScreenBackHeader.styles.ts      # NEW: token-for-token copy of ProfileHeaderBar.styles.ts
    └── ScreenBackHeader.test.tsx       # NEW: renders title, exposes a11y label, calls onBack

# Client — new screen (orders/checkout capability already owns useCheckout + cart card)
client/src/features/orders/
├── components/
│   └── CheckoutScreen/
│       ├── CheckoutScreen.tsx          # NEW: header + banner + empty/cart card + paused msg + overlays
│       ├── CheckoutScreen.styles.ts    # NEW: body/pageBg/bigCard/empty card styles
│       ├── CheckoutScreen.test.tsx     # NEW: cart lines, quantities, empty state, paused, processing
│       ├── CheckoutScreen.notificationBanner.test.tsx        # MOVED from OrdersScreen.*
│       └── CheckoutScreen.notificationPermissionPopup.test.tsx # MOVED from OrdersScreen.*
├── hooks/
│   ├── useOngoingOrders.ts             # NEW: extract ongoingOrders + ongoingOrderIds (refund-flag aware)
│   ├── useNotificationBanner.ts        # EDIT: option statusTab: StatusTab → active: boolean
│   ├── useOrderRemovalToast.ts         # EDIT: option statusTab: StatusTab → active: boolean
│   └── useOrdersHistory.ts             # EDIT: option statusTab: StatusTab → enableOngoingRefresh: boolean
└── components/OrdersScreen/
        ├── OrdersScreen.tsx            # EDIT: strip cart, banner, checkout, removal toast → history only
        ├── OrdersScreen.styles.ts      # EDIT: drop bigCard/emptyCard/emptyText/emptyCartIcon/heading
        ├── OrdersScreen.test.tsx       # EDIT: cart/banner/checkout cases → CheckoutScreen tests
        ├── OrdersScreen.notificationBanner.test.tsx        # DELETED (moved)
        └── OrdersScreen.notificationPermissionPopup.test.tsx # DELETED (moved)

# Client — existing screen delegates to the shared header (visual output unchanged)
client/src/features/profile/components/ProfileScreen/
├── ProfileHeaderBar.tsx                # EDIT: thin adapter over ScreenBackHeader (same testIDs)
├── ProfileHeaderBar.styles.ts          # DELETED (styles live in ScreenBackHeader.styles.ts)
└── ProfileScreen.test.tsx              # EDIT only if a testID/label assertion moves

# Client — tab shell loses the cart indicators (FR-005)
client/app/(tabs)/
└── _layout.tsx                         # EDIT: drop ordersDot/ordersDotWarning + useHasUnavailableInCart

client/src/features/menu/components/
├── AppHeader/
│   ├── AppHeader.tsx                   # EDIT: remove ordersDot/ordersDotWarning props + dot render
│   ├── AppHeader.styles.ts             # EDIT: remove ordersDot / ordersDotWarning styles
│   └── AppHeader.test.tsx              # EDIT: remove dot cases
├── BottomTabBar/
│   ├── BottomTabBar.tsx                # EDIT: remove ordersDot/ordersDotWarning props + dot render
│   ├── BottomTabBar.styles.ts          # EDIT: remove ordersDot / ordersDotWarning styles
│   └── BottomTabBar.test.tsx           # EDIT: remove dot cases
└── MenuScreen/
    └── MenuScreen.tsx                  # EDIT: ViewCartButton pushes /checkout?role= (was /orders?tab=ongoing)

# Client — shared strings (Principle VII single-sourcing)
client/src/constants/strings.json        # EDIT: add "checkout" group; add "common.backAccessibilityLabel";
                                        #       remove "profile.backAccessibilityLabel", "orders.title", "orders.empty"

# Unchanged, but load-bearing (documented so implementers do not "fix" them)
client/src/features/cart/context/CartContext.tsx        # cart state, persistence, sync, reset
client/src/features/cart/hooks/useCartValidation.ts     # hasUnavailableItems / canPlaceOrder
client/src/features/orders/hooks/useCartLines.ts        # CartLine[] + CartTotals
client/src/features/orders/hooks/useCheckout.ts         # payment + order creation (FR-026)
client/src/features/orders/components/CartOrderCard/    # cart lines, warnings, footer, Place Order
client/src/features/orders/components/CartLineRow/      # unavailable treatment (FR-011, FR-012)
client/src/features/orders/components/NotificationBanner/
client/src/features/menu/hooks/useAndroidBackToMenu.ts  # reused for platform back (FR-010)
client/src/features/menu/components/MenuItemCard/       # unavailable treatment frozen (FR-015)
server/**                                                # untouched
```

**Structure Decision**: Feature-based architecture under the existing `client/src/features/` layout (Principle IV). The Checkout screen lives in `features/orders/components/CheckoutScreen/` because that capability already owns the entire checkout flow — `useCheckout`, the Razorpay handoff, `CartOrderCard`, `PlaceOrderButton`, `PaymentResultPopup`, `ProcessingOverlay` and `NotificationBanner`. The cart *components* are deliberately **not** relocated to `features/cart/` (which holds the cart context/validation/storage): Principle XII forbids unnecessary file moves and the "Out of Scope" list forbids moving files unnecessarily, so the existing layout is preserved. `ScreenBackHeader` is the one promotion to `client/src/components/`, and it qualifies because both `features/profile` and `features/orders` consume it. `client/app/checkout.tsx` holds only the guard and the render, mirroring `client/app/profile.tsx`. No server files are touched.

## Complexity Tracking

> None. No constitution violations. The feature adds no dependency, changes no server code, changes no data model, and duplicates no existing component — the Profile back-button markup is extracted into a shared component precisely so that Principle V's no-duplication rule holds.

## Re-checked After Phase 1 Design

- **III**: Confirmed — `client/app/checkout.tsx` contains only `AuthGuard`, a role gate, and `<CheckoutScreen role={...} />`; the Chef redirect and the `?role=` mismatch redirect mirror `ProfileGate`.
- **V**: Confirmed — `ScreenBackHeader` is the single implementation of the back affordance; `ProfileHeaderBar` retains only its strings, role and testID prefix, and its styles file is deleted rather than left orphaned. `CheckoutScreen` renders `ScreenBackHeader` directly with no Checkout-specific header wrapper, so there is exactly one header component in the app.
- **VII**: Confirmed — `checkout.title`, `checkout.empty` and `common.backAccessibilityLabel` are the only new keys; `orders.title`, `orders.empty` and `profile.backAccessibilityLabel` are moved, not copied, so no literal appears twice in `strings.json`.
- **VIII**: Confirmed — `ScreenBackHeader.styles.ts` reuses the Profile tokens verbatim, which makes SC-004 (pixel/size/label parity with the Profile back button) true by construction rather than by inspection.
- **XII**: Confirmed — no dead props left behind: `ordersDot`/`ordersDotWarning` are removed from `AppHeader`, `BottomTabBar`, their styles, their memo comparators in `client/app/(tabs)/_layout.tsx`, and their tests.
- **X**: Confirmed — the cart's existing Orders screen tests are relocated to `CheckoutScreen.*.test.tsx` before `OrdersScreen.tsx` is stripped, so every cart behaviour claim in FR-002 has a test that was already green against the old host.
