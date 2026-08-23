# Tasks: Role-Based Menu Screen

**Feature Branch**: `feature/role-based-menu-screen`

## Phase 1 — Data & Auth Foundations

- [ ] T1 Static data layer: `menuData.ts` (categories + items per data-model.md,
      slugs, emoji, minQuantity parsing, 2 unavailable items, 1 empty category) and
      `menu/types.ts`.
- [ ] T2 Pure helpers: `services/menuService.ts` (`itemsForCategory`,
      `clampQuantity`, `formatPrice`, `slugify`).
- [ ] T3 Auth: rework `signIn` (generic `invalidCredentials` for unknown email/wrong
      chef password; user-domain email accepts ANY password incl. empty with
      temporary-stub comment; keep email validation + case rules). Update
      `auth/types.ts` ValidationError union.
- [ ] T4 `SessionContext` (role | null, setRole, clear) mounted in `app/_layout.tsx`.

## Phase 2 — Shared UI Building Blocks

- [ ] T5 `SkeletonImage` component (static skeleton block sized by props).
- [ ] T6 `QuantityStepper` (− / count / +; clamp ≥0; disabled prop; amber tokens).
- [ ] T7 `StatusToggle` Open/Paused pill (green/coral token mapping).
- [ ] T8 `CategoryFilterBar` horizontal scroll pills w/ active fill.
- [ ] T9 `EmptyCategoryState` (emoji icon + message).
- [ ] T10 `BottomTabBar` Menu/Orders/Tickets (mobile only, active pill styling).

## Phase 3 — Cart & Item Card

- [ ] T11 `CartContext` provider (increment/decrement/reset, integer-safe) +
      `_layout` mounting.
- [ ] T12 `MenuItemCard`: skeleton image, name/desc/price layout, unavailable
      treatment (desaturate + badge + disabled stepper), long-text numberOfLines;
      variant `role=chef` → Edit/Hide/Delete action pills; variant `role=user` →
      QuantityStepper bound to cart.

## Phase 4 — Screens & Routing

- [ ] T13 Rewrite `MenuScreen`: session-role gate, selected-category state, working
      item-list reducer (delete/hide/toggle/edit/add), status state, responsive
      desktop/mobile layouts, chef FAB, empty-state wiring, header via AppHeader.
- [ ] T14 `AppHeader` (greeting block, nav pills desktop-only, status slot, avatar).
- [ ] T15 `ItemFormModal` create/edit using AuthField-style inputs + price field;
      save updates local list.
- [ ] T16 Orders/Tickets stub screens + routes; `/orders`, `/tickets` guarded by
      session; `sign-in.tsx` stores session before redirect.
- [ ] T17 strings.json additions (greetings, statuses, actions, empty text, form
      labels, generic auth error copy).

## Phase 5 — Tests

- [ ] T18 authService tests: new credential matrix (unknown email, wrong chef pw,
      blank user pw, casing rules).
- [ ] T19 menuService tests (filter/clamp/format/slug).
- [ ] T20 CartContext tests (never negative, rapid increments, reset).
- [ ] T21 Component tests: stepper clamping/disabled, status toggle, filter bar
      selection callback, card variants (chef actions present / user stepper),
      empty state render.
- [ ] T22 MenuScreen tests: role matrix renders correct controls; deleting last item
      shows empty state; unavailable item non-interactive.

## Phase 6 — Verification & Delivery

- [ ] T23 `npm run typecheck && npm run lint:client && npm run test:client` green.
- [ ] T24 Run web (`localhost:8081`) + Android device/emulator; walk all acceptance
      scenarios from spec.md.
- [ ] T25 Delivery summary: files changed + open questions list.
