# Quickstart: Validate Role-Based Tickets Screen

**Feature**: specs/007-role-based-tickets-screen

## Prerequisites

- Node >= 22, dependencies installed (`npm install` at repo root).
- Sign-in roles follow existing behavior (spec 006): user email
  `user@example.com` → role `user`; other valid organizational email → `chef`
  (see `features/auth/services/authService.ts`).

## Commands

```bash
# From repo root — quality gates for this feature:
npm run test:client        # Jest suite (new tickets tests + all existing)
npm run typecheck          # client TypeScript strict check
npm run typecheck:server   # server untouched, must still pass
npm run lint:client        # ESLint
npm run format:check:client # Prettier

# Run the app:
npm run dev:client         # Expo; press w for web, a for Android
```

## Validation scenarios

### 1. Screen renders themed for both roles (US1)

1. Sign in as chef → Tickets tab (desktop pill or bottom tab).
   **Expect**: greeting header ("Hi, Chef"), subtitle, Menu/Orders/Tickets nav
   with Tickets active, category pills, seeded ticket cards with status badges.
2. Sign out, sign in as user → Tickets tab.
   **Expect**: same shell with user greeting; floating "+" visible;
   no resolve actions on cards.

### 2. Report an issue (US2)

1. As user on Tickets, tap "+".
   **Expect**: sheet slides up over dimmed screen; tapping the dim area does
   not interact with the list behind.
2. Tap Submit with Title/Location empty.
   **Expect**: dialog stays open; error text appears under empty fields.
3. Type `"  "` (spaces only) in Title → Submit.
   **Expect**: still blocked (whitespace treated as empty).
4. Fill Title "Projector broken", Location "Block A / Room 204", pick
   category "Plumber", tap Submit.
   **Expect**: dialog closes; new card "Open · Just now" at top of the Plumber
   tab; switching to Electrician shows it is not there.
5. Tap "+" again → fields are back to defaults (empty, Electrician).

### 3. Chef resolves (US3)

1. Sign in as chef → Tickets → "Plumber" category.
   **Expect**: ticket from scenario 2 visible, status Open,
   "Mark as Resolved" present.
2. Tap "Mark as Resolved".
   **Expect**: badge flips to Resolved styling; resolve action disappears;
   ticket remains listed.
3. Switch tabs/categories → filtering correct for every category.

### 4. Regression sweep

- Menu tab renders and functions exactly as before (cart, chef add/edit/delete
  item flows untouched).
- Orders tab unchanged.
- Signed-out visit to `/tickets` redirects to sign-in.
- Web desktop (>900px) shows header nav pills and centered max-width sheet;
  compact viewport shows bottom tab bar; keyboard never hides modal inputs
  (resize/soft-keyboard check on Android emulator or web device mode).
- Dark mode toggle (OS level): screen re-themes using existing dark palette.

## Expected test coverage map

| Scenario | Test home |
| -------- | --------- |
| Validation rules | `services/reportIssueValidation.test.ts` |
| Create/resolve/filter | `services/ticketService.test.ts`, `context/TicketsDataContext.test.tsx` |
| Role UI differences, modal flow | `components/*/*.test.tsx` |
