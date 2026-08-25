# Plan 010 — Maintenance Ticket Lifecycle Management

## Architecture

Reuse the established layered stack end to end; no new infrastructure.

```
client (RN Web/Android, Expo Router)
  features/tickets
    services/ticketApi.ts        REST calls (apiClient + Firebase ID token + chef header)
    services/ticketsRealtime.ts  web onSnapshot / interval poll aggregator
    context/TicketsDataContext   state + mutations (async, offline fallback)
    components/…                 ReportIssueModal(edit mode), TicketCard(actions),
                                 TicketDetailsModal(new), ConfirmDialog(reused)
        │ HTTPS (Bearer ID token; chef calls add x-menu-write-token)
server (Express on Firebase Functions v2)
  routes → controllers/ticketsController → services/ticketService → models/ticketModel
  functions.ts: cleanupResolvedTickets = onSchedule('0 22 * * *', Asia/Kolkata)
        │ Admin SDK (bypasses rules)
Firestore (named db `canteen`)
  tickets/{ticketId}   users/{uid} (read-only lookup for display name)
```

## Key decisions

1. **Writes go through the API, never direct Firestore from the client.** The
   Express layer already owns authorization (`requireAuth` uid +
   `hasChefAuthority`); keeping writes there preserves one enforcement point and
   the existing rules posture.
2. **Read-path realtime** mirrors menu (spec 007): `ticketsRealtime.ts` returns a
   single unsubscribe that wraps either a web `onSnapshot`
   (users: `where('uid','==',myUid)`; chefs: whole collection) or — on Android /
   snapshot failure — a 5 s list poll. Context merges snapshots idempotently by
   `ticketId`.
3. **Atomicity**: resolve and cleanup use Firestore transactions
   (`runTransaction`) so status is re-checked inside the same unit of work as the
   write/delete — no partial or duplicate effects.
4. **Offline demo mode**: when `EXPO_PUBLIC_MENU_REMOTE_SYNC !== 'on'`, the
   context keeps spec-007 local semantics (seed data, in-memory create/resolve)
   so dev runs and existing tests stay meaningful without a server.
5. **Component reuse**: edit mode is the same `ReportIssueModal` (prefilled,
   different heading/submit label); details live in `AppModal`; resolve uses
   menu's `ConfirmDialog`; time labels reuse orders'
   `formatOrderTimestamp`. Cross-feature imports are an accepted convention in
   this repo (documented since spec 007).

## Error model

| Class | HTTP | When |
|---|---|---|
| `TicketValidationError` | 400 VALIDATION | missing title/location, unknown category |
| `TicketNotFoundError` | 404 NOT_FOUND | unknown ticketId |
| `TicketAccessDeniedError` | 403 FORBIDDEN | non-owner read/update |
| `TicketStateConflictError` | 409 CONFLICT | resolve/update on Resolved ticket |

Mapped centrally in `handleDomainError`; client maps codes to strings.json copy.

## Test strategy

- Server: service unit tests (validation, scoping, conflicts, purge) with mocked
  models; controller supertest suite with mocked service (orders pattern);
  model tests mocking `firebase-admin/firestore` incl. `runTransaction`.
- Client: api parse/failure tests; context mutation + sync tests (mocked api);
  screen flows for edit/details/confirm-resolve; modal validation reuse;
  formatter unit tests. All via existing jest-expo + react-test-renderer setup.

## Constraints

- No new dependencies, design tokens, screens or routes.
- Strings/theme only from central config; TDD per constitution; Android + Web.
