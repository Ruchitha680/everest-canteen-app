# Research: Role-Based Tickets Screen with Issue Reporting

**Feature**: specs/007-role-based-tickets-screen | **Date**: 2026-08-23

All questions were resolvable by direct codebase inspection; no open
NEEDS CLARIFICATION items remain.

## R1. Why the screen appears "plain white" / blank-styled today

- **Decision**: The Tickets route renders `StubScreen`
  (`client/app/tickets.tsx` → `features/menu/components/StubScreen/`), which
  shows only "Tickets are on the way." on a bare themed background with no
  header, tabs, cards, or fab. It is not a styling bug — the content was
  intentionally deferred in spec 006.
- **Rationale**: Confirmed by reading `app/tickets.tsx`, `StubScreen.tsx`, and
  spec 006 comments. Fix = implement real content, keep the role-guard
  (`isRole(session.role)` → redirect `/sign-in`) that StubScreen provides.
- **Alternatives considered**: Debugging styles/theme wiring — rejected, no
  defect exists.

## R2. Where ticket state lives (shared collection across roles)

- **Decision**: New `TicketsDataContext` under
  `client/src/features/tickets/context/`, mounted in `client/app/_layout.tsx`
  beside `MenuDataProvider`. Holds one `tickets` array + `reportTicket(draft)`
  and `resolveTicket(id)`.
- **Rationale**: Plain `useState` inside the screen would reset when the user
  navigates Menu ⇄ Tickets or signs out/in as chef within one app session,
  breaking spec FR-012 (user report → chef sees). A root-level provider keeps
  the single collection alive for the app lifetime and exactly follows the
  existing `MenuDataContext` precedent (static seed data, pure setState
  mutations, `useMemo` value).
- **Alternatives considered**: Local screen state (loses state across tab
  navigation); global state library (constitution forbids new
  state-management libraries); module-level mutable store (untestable,
  non-idiomatic here).

## R3. Modal container for Report an Issue

- **Decision**: Reuse `BottomSheet`
  (`features/menu/components/BottomSheet/`) — React Native `Modal`,
  transparent, dimmed scrim (`rgba(0,0,0,0.4)` from its own styles), blocks
  background taps via overlay Pressable, sheet uses `colors.card`,
  `radius.card`, safe-area padding, max-width 420 centered horizontally on
  wide screens. Form content pattern copied from `ItemFormModal`: inner
  `ScrollView` with `keyboardShouldPersistTaps="handled"` so the keyboard never
  traps inputs.
- **Rationale**: It is the project's only modal idiom (used by ItemFormModal +
  ConfirmDialog); building a second centered-dialog container would duplicate
  a component (constitution V) and introduce new layout values (spec FR-003).
  On desktop it already centers at fixed width; on mobile it is the app's
  established presentation. This consciously adapts the screenshot reference
  ("centered") to the app's existing design language, per the overriding rule
  that the existing theme/components are the single source of truth.
- **Alternatives considered**: New centered `Modal` wrapper (duplication, new
  styles); third-party modal lib (forbidden — FR-015).

## R4. Category tabs & dropdown reuse

- **Decision**: Filter tabs reuse `CategoryFilterBar`/`CategoryPill`; the
  category picker inside the modal reuses the exact select-trigger/options
  markup pattern from `ItemFormModal` (Pressable trigger + Feather
  chevron-up/down + check mark, option list below trigger). Ticket categories
  are defined in `features/tickets/types.ts` as `{id,label,emoji}[]`
  (structurally compatible with `MenuCategory`), with ids
  `electrician|plumber|cleaner|other`.
- **Rationale**: Both components accept `{id,label,emoji}` shapes; zero new UI
  primitives needed; icons come from the already-installed @expo/vector-icons.
- **Alternatives considered**: New dropdown package (FR-015 forbids);
  restyling CategoryPill (unnecessary).

## R5. Status badge & resolved styling

- **Decision**: Use existing theme color families only: Open → green family
  (`theme.colors.green` text/border on `theme.colors.lightGreen` tint), same
  semantic family `StatusToggle` uses for service-open; Resolved → muted
  family (`theme.colors.muted` text on `theme.colors.border`/
  `theme.colors.disabledSurface`-style neutral tint). Resolve action pill
  mirrors `MenuItemCard`'s chef `actionPill` footer pattern.
- **Rationale**: All values already exist in both light and dark palettes;
  no new tokens (spec FR-003). Exact pairing is finalized in component tests.
- **Alternatives considered**: Introducing blue/purple "resolved" colors —
  forbidden.

## R6. Screen shell, navigation & responsiveness

- **Decision**: `TicketsScreen({role, isCompact})` composes `AppHeader`
  (`activeTab="tickets"`, `onSelectTab` → `router.push('/orders'|'/menu')`),
  `ScrollView` content with category heading section like MenuScreen,
  `BottomTabBar` when compact, chef-style floating "+" (Pressable + fab
  styles from `MenuScreen.styles` pattern) shown **only for user role**
  (inverted vs menu where fab is chef-only — matches spec FR-002/FR-005).
  Route `app/tickets.tsx` gates via session and passes
  `isCompact={width <= dimensions.mobileMaxWidth}`, mirroring `app/menu.tsx`
  including the `?role=` param self-correction redirect.
- **Rationale**: Identical chrome across tabs is what makes the screen feel
  native to the app (spec US1).
- **Alternatives considered**: Duplicating header markup (violates V).

## R7. Strings & validation messages

- **Decision**: Add a top-level `"tickets"` key to
  `client/src/constants/strings.json` covering greeting-independent copy:
  section headings, report dialog title/labels/placeholders/buttons, status
  labels ("Open"/"Resolved"), resolve action label, empty-state message, and
  validation errors (titleRequired, locationRequired). Components read
  `strings.tickets.*`.
- **Rationale**: Constitution VII mandates centralization; auth/menu sections
  establish the flat-key style.

## R8. Validation approach

- **Decision**: Pure function `validateReportIssue({title, location})` in
  `services/reportIssueValidation.ts` returns
  `{title?: string; location?: string}` message keys; whitespace-only input is
  rejected via trim. Mirrors `itemFormValidation.ts` shape (error map keyed by
  field, cleared per-field on edit, errors block submit but keep dialog open).
  Category always valid (fixed default `electrician`).
- **Rationale**: Consistent with existing form validation UX and testable
  without rendering.

## R9. Testing strategy

- **Decision**: Jest + existing client test setup; colocated behavior tests:
  services/context first (RED), then components (render, role differences,
  filter, modal open/close, validation, submit creates+prepends ticket, chef
  resolve flips status). Regression: existing suite must stay green;
  MenuScreen/AppHeader untouched.
- **Rationale**: Constitution X–XI; matches every existing feature folder.

## R10. Dependencies / packages

- **Decision**: None added. Required capabilities already present: Modal &
  Pressable (RN), Feather icons (@expo/vector-icons), Poppins fonts (root
  layout), safe-area context.
- **Rationale**: FR-015; verified against `client/package.json`.
