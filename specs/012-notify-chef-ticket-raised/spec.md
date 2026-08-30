# Spec 012 — Notify Chef when a User raises a support ticket

## Summary

When a signed-in User successfully raises a maintenance/support ticket, the Chef
is notified so they can act on it. The notification fires only after the ticket
document is persisted, is sent exactly once per ticket, and its delivery never
blocks or rolls back the ticket creation.

## Background

Ticket creation already persists a `tickets/{ticketId}` document through
`POST /api/v1/tickets` (spec 010). The app already ships FCM push notification
infrastructure (`notificationService`, FCM token registration, chef-token
lookup) that powers the Order Placed notification (spec 010-order-placed). This
feature reuses that infrastructure to notify the Chef of a newly raised ticket.

## User Stories

### US1 — Chef notified when a User raises a ticket

**As a** Chef **I want** to be notified the moment a User successfully raises a
maintenance ticket **so that** I can act on it promptly.

- Notification fires only after the ticket document is successfully written to
  Firestore.
- Payload includes: ticket ID, title, category, location, raised by (name),
  and created timestamp.
- Only tickets raised by a User (`raisedByRole === 'user'`) notify the Chef;
  Chef-raised tickets do not self-notify.

### US2 — Exactly-once notification

**As a** Chef **I want** to receive exactly one notification per ticket
**so that** I am not spammed by retries or duplicate trigger invocations.

- A Cloud Function `onCreate` trigger on the `tickets` collection is the single
  firing point (one document create = one trigger).
- An idempotency guard (`notificationSent` / `notifiedAt`) ensures duplicate
  at-least-once trigger invocations for the same ticket are no-ops.

### US3 — Notification failure never hurts the ticket

**As a** User **I want** my ticket to be created successfully even if the
notification delivery fails **so that** a notification hiccup never blocks or
deletes my report.

- Notification-send failures are caught and logged; the function never throws in
  a way that rolls back the ticket or triggers spurious retries.

## Functional Requirements

- FR-1 A Cloud Function trigger `onDocumentCreated('tickets/{ticketId}')` is
  added in the existing `server/src/functions.ts` module, alongside the
  `cleanupResolvedTickets` scheduled job.
- FR-2 The trigger skips notification when `raisedByRole !== 'user'`.
- FR-3 The trigger reuses the existing FCM push path (chef-token lookup +
  `sendWithRetry`) via a new `sendTicketRaisedNotification` in
  `notificationService.ts`.
- FR-4 Notification payload title "New ticket raised"; body and `data` carry
  `ticketId`, `title`, `category`, `location`, `raisedByName`, `createdAt`.
- FR-5 An idempotency guard sets `notificationSent`/`notifiedAt` on the ticket
  document atomically (transaction), so only the invocation that claims the
  notification sends it.
- FR-6 Notification-send failures are caught and logged; the function resolves
  without throwing.
- FR-7 `TicketDocument` (server + client) gains optional `notificationSent` /
  `notifiedAt` fields; client `toTicket` mapping is unaffected.

## Success Criteria

- SC-1 Raising a ticket as a User produces exactly one Chef notification with
  correct details.
- SC-2 A Chef-raised ticket produces no notification.
- SC-3 A ticket-creation failure produces no notification.
- SC-4 A notification-delivery failure leaves the ticket created and visible to
  the Chef, with only a logged error.
- SC-5 Duplicate trigger invocations for the same ticket produce a single
  notification.

## Assumptions & Deviations

- Push is the chosen mechanism because FCM infrastructure already exists; no new
  notification system or in-app badge is introduced.
- Real push delivery cannot be end-to-end verified in the development
  environment (no device/browser FCM runtime); it is verified via unit tests.
