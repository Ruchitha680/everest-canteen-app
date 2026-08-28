# Tasks 012 — Notify Chef when a User raises a support ticket

## 1. Spec docs
- [x] T1 `spec.md`, `plan.md` under `specs/012-notify-chef-ticket-raised/`

## 2. Types
- [x] T2 `server/src/types/ticket.ts` — add optional `notificationSent?: boolean`, `notifiedAt?: string`
- [x] T3 `client/src/features/tickets/types.ts` — mirror optional fields (additive)

## 3. Backend — notification service
- [x] T4 Refactor chef-token lookup into reusable `getChefTokens()` in `notificationService.ts`
- [x] T5 Add `buildTicketRaisedPayload(ticket)` + `sendTicketRaisedNotification(ticket)` reusing `sendWithRetry`

## 4. Backend — Cloud Function trigger
- [x] T6 `functions.ts` export `onTicketCreated = onDocumentCreated('tickets/{ticketId}')`:
  user-only scope, transactional idempotency guard, try/catch failure isolation

## 5. Client — in-app Chef indicator (Web + Android)
- [x] T6b Wire `ticketsDot` on the Tickets nav item (AppHeader + BottomTabBar) from `chefHasUnseenTickets`
- [x] T6c Render the `NewTicketNotification` banner on the Tickets screen and clear the dot on view
- [x] T6d Add `strings.tickets.notificationTitle` / `notificationDismiss`

## 6. Tests & gates
- [x] T7 Server tests: `functions.test.ts` (trigger) + `notificationService.test.ts` (payload/chef tokens)
- [x] T8 Client tests: `toTicket` unaffected (existing suites pass) + context/screen coverage for
  the Chef dot/banner, duplicate-snapshot no-op, and User exclusion
- [x] T9 Quality gates: test:client, test:server, typecheck, typecheck:server, lint ×2, format ×2
