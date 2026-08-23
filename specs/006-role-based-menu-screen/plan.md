# Implementation Plan: Role-Based Menu Screen (Chef / User)

**Feature Branch**: `feature/role-based-menu-screen`
**Spec**: `specs/006-role-based-menu-screen/spec.md`
**Data Model**: `specs/006-role-based-menu-screen/data-model.md`

## Summary

Two role-gated views of one Menu screen driven by a single static dataset. Chef view
adds management controls (status toggle, Edit/Hide/Delete, add-item form); user view
adds cart-feeding quantity steppers. Fully responsive via the existing
`useWindowDimensions` + `MOBILE_MAX_WIDTH` pattern used by LoginScreen.

## Repository Map (existing → reused)

| Existing asset | Location | Reuse |
| --- | --- | --- |
| Theme tokens | `client/src/theme/{colors,fonts,spacing,radius,dimensions,typography,shadow}.ts` | All styling values |
| ThemeProvider / useTheme | `client/src/theme/ThemeProvider.tsx` | Every component |
| Auth service (env chef creds, org-domain users) | `client/src/features/auth/services/authService.ts` | Extended for generic error + blank user password |
| Role types & guard | `client/src/features/auth/types.ts` | Session typing |
| AuthField | `client/src/features/auth/components/AuthField/` | Reused inside item Edit/Create form |
| Route guard pattern | `client/app/menu.tsx`, `client/app/sign-in.tsx` | Same Redirect style |
| Test conventions | jest-expo + react-test-renderer (`*.test.tsx`) | All new tests |
| Strings centralization | `client/src/constants/strings.json` | All copy |

**Note**: No cart state exists in the repo yet. This feature introduces a minimal
`CartContext`; replacing it with a future "real" cart is out of scope and recorded in
the spec's open questions.

## New Components & Files

```
client/src/features/menu/
  data/menuData.ts                     # static seed data (user-provided) + types re-export
  services/menuService.ts              # pure helpers: filterByCategory, clampQuantity…
  context/CartContext.tsx              # quantities: Record<itemId, number>
  components/
    AppHeader/AppHeader.tsx|styles     # greeting + nav pills + status slot + avatar
    StatusToggle/…                     # Open/Paused pill (chef only)
    CategoryFilterBar/…                # emoji pills, horizontal scroll
    MenuItemCard/…                     # skeleton image + role variant actions
    QuantityStepper/…                  # − count + (min 0, disabled when unavailable)
    SkeletonImage/…                    # static skeleton thumbnail placeholder
    EmptyCategoryState/…               # icon + message for zero-item categories
    BottomTabBar/…                     # Menu/Orders/Tickets (mobile only)
  screens (components/)
    MenuScreen/…                       # role-gated responsive screen (rewritten)
    ItemFormModal/…                    # create/edit form (chef)
client/src/features/orders/            # OrdersScreen stub (nav target only)
client/src/features/tickets/           # TicketsScreen stub (nav target only)
client/src/features/auth/context/SessionContext.tsx   # resolved session role
client/app/orders.tsx client/app/tickets.tsx          # stub routes
```

## Routing & Gating

- `/sign-in` — unchanged route; on success stores `{ role }` in SessionContext then
  `router.replace('/menu?role=<role>')`.
- `/menu` — reads `role` param AND session; mismatch or missing session redirects to
  the session's correct view (or `/sign-in` when unauthenticated). UI additionally
  renders strictly from session role, never from the URL param alone.
- `/orders`, `/tickets` — stubs guarded by session existence.

## Auth Changes (authService)

1. Remove the blanket empty-password rejection: password emptiness no longer blocks a
   User sign-in (any password accepted — temporary stub comment).
2. Unknown email + any password → `invalidCredentials` (generic); drop
   `organizationOnly` distinction so nothing reveals which part failed.
3. Keep email-shape validation and case-insensitive email matching; chef password stays
   case-sensitive exact match.
4. `ValidationError` shrinks to `'emailRequired' | 'emailInvalid' | 'invalidCredentials'`.

## Responsiveness

- Breakpoint: reuse `MOBILE_MAX_WIDTH` constant (LoginScreen pattern) with
  `useWindowDimensions`; desktop = `width > MOBILE_MAX_WIDTH`.
- Desktop: header row (greeting block left, nav pills center-right, status + avatar
  right); cards in a single centered column capped by `dimensions.maxContentWidth`.
- Mobile: condensed header (greeting + status + avatar), full-width stacked cards,
  fixed bottom tab bar, chef FAB above it.

## Testing Strategy

- Pure logic (menuService, authService, CartContext reducer): plain Jest.
- Components (stepper clamping, card variants, pills, empty state): react-test-renderer
  per existing suite style.
- Screens: role rendering matrix (chef sees controls, user does not), empty category,
  unavailable item, long-text truncation props.
- Verification gates: `npm run typecheck`, `lint:client`, `test:client`, then manual
  web + Android emulator/device runs.

## Risks / Notes

- Deleting items mutates local state seeded once per session (refresh resets) —
  acceptable for static scope.
- Hide implemented as visibility flag with the same button acting as Show toggle
  (simplest recoverable UX; toast/undo deferred — see spec open questions).
