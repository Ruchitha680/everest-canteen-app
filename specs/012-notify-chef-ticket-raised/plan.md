# Plan 012 — Notify Chef when a User raises a support ticket

## Architecture

Reuse established layers and existing push infrastructure; no new services.

```
client (RN Web/Android, Expo Router)
  features/tickets/types.ts        + optional notificationSent / notifiedAt
  features/notifications/*         existing FCM token registration + handlers (unchanged)
        │            ticket created via API (spec 010) → writes tickets/{id}
server (Express on Firebase Functions v2)
  functions.ts:  onTicketCreated = onDocumentCreated('tickets/{ticketId}')
                     ├─ skip when raisedByRole !== 'user'
                     ├─ transactional idempotency claim (notificationSent/notifiedAt)
                     └─ sendTicketRaisedNotification()  [try/catch, never throws]
  services/notificationService.ts  + buildTicketRaisedPayload / sendTicketRaisedNotification
                                   + refactored getChefTokens() (reused by order + ticket paths)
        │ Admin SDK
Firestore (named db `canteen`)
  tickets/{ticketId}  (+ notificationSent / notifiedAt)   users/{uid}.fcmTokens
```

## Key decisions

1. **Server-side `onCreate` trigger over client-side "notify after create".**
   Firestore `onDocumentCreated` on `tickets/{ticketId}` fires exactly once per
   document write and cannot be skipped by a client crash/navigation-away after a
   successful write, nor double-fired on a client retry.
2. **Reuse FCM push** (existing `notificationService` + chef-token lookup +
   `sendWithRetry`). No new badge, no new push service.
3. **Idempotency guard**: the trigger claims delivery via a Firestore
   transaction that compare-and-sets `notificationSent`/`notifiedAt`; only the
   winning invocation sends. Duplicate at-least-once invocations are no-ops.
4. **Failure isolation**: the send is wrapped so failures are logged but never
   throw — the ticket document is never rolled back and the function does not
   retrigger unnecessarily.
5. **User-only scope**: `raisedByRole !== 'user'` short-circuits so Chef-raised
   tickets never self-notify.
6. **No client UI change**: push is delivered by existing web/Android message
   handlers; the additive ticket fields are ignored by `toTicket`.

## Error model

No new HTTP errors — this feature is entirely server-side. Notification failures
are logged at `[Notification]` and swallowed (FR-6 / US3).

## Test strategy

- Server: unit-test the trigger in `functions.test.ts` (mock
  `firebase-functions/v2/firestore` `onDocumentCreated`; assert user-only scope,
  exact-once guard, idempotent duplicate invocation, delivery-failure no-throw).
- Server: extend `notificationService` tests for the ticket payload builder and
  chef-token reuse.
- Client: no behaviour change; existing `toTicket` tests still pass (additive
  field).

## Constraints

- No new dependencies, routes, screens or design tokens.
- Reuse `TicketDocument`/ticket types (server source of truth, client kept in
  sync).
- Android + Web scope; strings for notification copy live in server code
  (no new UI text required).
