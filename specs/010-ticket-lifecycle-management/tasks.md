# Tasks 010 — Maintenance Ticket Lifecycle Management

## 1. Server foundation
- [x] T1 `types/ticket.ts` — TicketDocument + response shapes
- [x] T2 `models/ticketModel.ts` — CRUD, uid-scoped/full lists, transactional resolve + cleanup deletes, user display-name lookup
- [x] T3 `services/ticketService.ts` — validation, domain errors, id minting, list/get/update/resolve scoping, purge orchestration
- [x] T4 `controllers/ticketsController.ts` + route registration (`requireAuth`, chef authority on resolve/list-all)
- [x] T5 `handleDomainError` mappings for ticket errors

## 2. Server scheduled job
- [x] T6 `functions.ts` export `cleanupResolvedTickets` (`0 22 * * *`, Asia/Kolkata) calling purge service

## 3. Client data layer
- [x] T7 Extend tickets types (description/createdAt/raisedBy), update seed fixtures
- [x] T8 `ticketApi.ts` — fetch/create/update/resolve with auth token + chef header, payload validation
- [x] T9 `ticketsRealtime.ts` — snapshot subscription (uid-scoped vs full) with poll fallback + combined unsubscribe
- [x] T10 `TicketsDataContext` — async mutations returning success booleans, merge-from-server, offline mode preserved
- [x] T11 firestore.rules: authenticated read for `tickets`; writes denied

## 4. Client UI
- [x] T12 strings.json `tickets.*` additions (edit/details/confirm/errors)
- [x] T13 ReportIssueModal: edit mode (prefill, heading/submit label), optional multiline description, submit-failure error line
- [x] T14 TicketCard: pressable details trigger, owner Edit pill, existing resolve pill untouched
- [x] T15 TicketDetailsModal (loading/not-found/unauthorized/error states; Raised-by row chef-only)
- [x] T16 TicketsScreen wiring: edit flow, details modal, ConfirmDialog resolve flow, action-error banner

## 5. Tests & gates
- [x] T17 Server tests: model/service/controller suites
- [x] T18 Client tests: api/context/screen/modal/card updates + new suites
- [x] T19 Quality gates: test:client, test:server, typecheck ×2, lint ×2, format ×2
