# Feature Specification: Role-Based Menu Screen (Chef / User)

**Feature Branch**: `feature/role-based-menu-screen`

**Created**: 2026-08-23

**Status**: Draft

**Input**: User description: "Build a ROLE-BASED Menu screen (two views: CHEF and
USER) using static/mock data with a skeleton image for each menu item, matching the
reference screenshots — different capabilities per role, fully responsive across web
and mobile. Implement role-gating logic, static data layer, and UI states end-to-end:
happy path, unhappy paths, and edge cases. Static canteen data provided (Everest
Engineering, categories BREAKFAST/LUNCH/SNACKS/VEG CURRIES/DRINKS with items and INR
prices). Reuse existing components and theme tokens."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chef signs in and manages the live menu (Priority: P1)

Ramesh (the chef) signs in with his chef credentials and lands on the **Chef Menu**
view: a greeting header ("Hi, Chef"), a service status pill he can toggle between
**Open** and **Paused**, a horizontally scrollable category filter bar, and item cards
for the selected category. Each card shows a skeleton thumbnail, name, description,
and amber price, plus three chef-only actions — **Edit**, **Hide**, **Delete** — that
really mutate the local mock list (Edit opens a pre-filled form; Hide greys the item
out of service; Delete removes it after confirmation). On mobile he additionally gets
a floating "+" button to create new items and a bottom tab bar (Menu / Orders /
Tickets).

**Why this priority**: The chef view is the management core of the feature; without it
there is nothing for users to order from.

**Independent Test**: Sign in as chef → toggle Open/Paused → switch categories → edit,
hide, and delete items → delete the last item of a category and see the empty state.

**Acceptance Scenarios**:

1. **Given** a signed-in chef, **When** the Menu screen renders on desktop, **Then**
   the header shows "Hi, Chef" + subtitle, nav pills (Menu active), an Open/Paused
   status pill, and an amber avatar with initial "C".
2. **Given** the chef taps the status pill showing "Open", **When** they tap it again
   (or the pill), **Then** it switches to "Paused" (coral dot, red text) immediately
   via local state only.
3. **Given** any category selected, **When** the chef presses Delete on its last
   remaining item and confirms, **Then** the category area shows the empty state
   ("No items in this category yet") without crashing or reloading.
4. **Given** the chef presses Hide on an available item, **Then** the item is visually
   removed from the served list (and recoverable per implementation choice recorded in
   plan.md).
5. **Given** the chef presses Edit, **Then** a form pre-filled with current values
   opens; saving updates the local list immediately.
6. **Given** mobile width, **Then** a floating amber "+" button sits above the bottom
   tab bar (chef only) and opens the same form in "create" mode.

---

### User Story 2 - User browses the menu and adds items to the cart (Priority: P1)

An employee signs in with an organizational email (`@everest.engineering`) — any
password, including blank — and lands on the **User Menu** view: "Hi, User" + "What are
you craving?", the same category filter bar (filter-only), and item cards with a
quantity stepper (− / count / +) starting at 0. Unavailable items show a desaturated
image, an "Unavailable" badge, and a disabled stepper. Quantities feed the shared cart
state (no negative values ever).

**Why this priority**: This is the ordering side of the feature and validates that both
roles read the same static data source.

**Independent Test**: Sign in as user → step quantities up/down → confirm counts never
go negative and unavailable items cannot be stepped.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **Then** no Edit/Hide/Delete buttons and no Open/Paused
   pill render anywhere in the view.
2. **Given** an available item, **When** the user taps "−" at quantity 0, **Then** the
   count stays 0 (never negative) with no layout jitter.
3. **Given** an unavailable item, **Then** the stepper is disabled/greyed and the image
   is desaturated with an "Unavailable" badge.
4. **Given** rapid tapping of "+", **Then** the counter increments correctly and stays
   a valid integer.

---

### User Story 3 - Auth gating and error handling (Priority: P1)

Sign-in resolves exactly two static roles: chef credentials come from env vars
(`EXPO_PUBLIC_CHEF_EMAIL` / `EXPO_PUBLIC_CHEF_PASSWORD`, never hardcoded literals);
any `@everest.engineering` email is a User whose password is accepted even when empty
(temporary product decision). Wrong email or wrong chef password produces one generic
error that does not reveal which part was wrong. Empty email is stopped by inline
validation before any auth check. Role gates the UI: landing on the wrong role's route
redirects to the correct view.

**Why this priority**: Role resolution is the gate every other story depends on.

**Independent Test**: Try wrong email, right chef email + wrong password, user email +
blank password, and deep-linking across roles; verify outcomes.

**Acceptance Scenarios**:

1. **Given** an unknown email (not chef, not org domain) with any password, **Then** a
   generic "Invalid email or password" error appears.
2. **Given** the correct chef email with a wrong password, **Then** the same generic
   error appears (case-sensitive password comparison).
3. **Given** the correct chef email with the correct password in different letter
   casing for the email, **Then** sign-in succeeds (emails match case-insensitively).
4. **Given** a user-domain email with a blank password, **Then** sign-in succeeds into
   the USER view; the password field still *looks* required.
5. **Given** an empty email field on submit, **Then** an inline validation error shows
   and no auth check runs.
6. **Given** a session resolved as chef, **When** the app renders a user-menu route
   (or vice versa), **Then** the router redirects to the session role's correct view.

---

### User Story 4 - Responsive parity across web desktop and mobile (Priority: P2)

Both views adapt between desktop (wide header row, comfortable cards) and mobile
(condensed header, stacked full-width cards, bottom tab bar) using existing breakpoints
and theme tokens only. At very narrow widths (320px) category pills scroll horizontally
without breaking layout.

**Independent Test**: Render each role's screen at ≥1024px and 320px widths; verify
layout integrity and horizontal scrolling pills.

## Edge Cases

- Category with zero seeded items (or emptied by deletion) → dedicated empty state,
  never a blank gap.
- Item with `isAvailable: false` → non-interactive stepper, desaturated skeleton image,
  "Unavailable" badge.
- Very long item names/descriptions → truncate/wrap gracefully inside the card.
- Rapid stepper taps → integer-safe, clamped at 0 minimum.
- Deleted-all category → empty state appears reactively.
- Unknown role param in URL → redirect to sign-in.

## Requirements & Constraints

- **FR-1**: Both roles read ONE static data source (categories + items); chef gets
  mutation controls layered on top.
- **FR-2**: Every item card renders a skeleton placeholder image (no real assets).
- **FR-3**: All colors/fonts/spacing/radius come from existing theme tokens
  (`client/src/theme/*`); no new hardcoded visual values when an equivalent token
  exists.
- **FR-4**: Reuse existing components/patterns (AuthField-style structure,
  ThemeProvider, fonts, dimensions) rather than duplicating.
- **FR-5**: Chef credentials read from env vars only; the "user accepts any password"
  rule must carry a clear temporary-stub comment.
- **FR-6**: Quantity steppers feed a single cart state mechanism (new minimal
  CartContext — no pre-existing cart exists in the repo; flagged in plan).
- **FR-7**: Orders/Tickets destinations exist as navigation stubs (content out of
  scope — flagged as open question).

## Open Questions

1. Should "Paused" disable ordering elsewhere (cart checkout, etc.)? Out of scope for
   this feature; recorded as a follow-up rather than guessed.
2. Should hidden items be restorable via an undo affordance? Initial implementation
   toggles visibility back through the same Hide action label change if trivially
   possible; a full toast/undo system is deferred.
3. The provided dataset has no empty category; spec adds one intentionally-empty
   category (SPECIALS) purely to exercise the empty state — confirm desired.

## Review & Acceptance Checklist

- [ ] Chef and User views both reachable via their static accounts
- [ ] All acceptance scenarios above demonstrable on web + Android
- [ ] No hardcoded chef literals in source
- [ ] Theme-token audit passes (no stray hex values)
