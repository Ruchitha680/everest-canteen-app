# Research: Ticket Resolved Notification

**Feature**: 012-ticket-resolved-notification
**Date**: 2026-08-29

## Overview

This feature sends an FCM push notification to the ticket reporter when a chef successfully resolves their ticket. It reuses the existing push notification infrastructure already built for order notifications (specs 010/011) and adds no new external dependencies.

## Resolved Decisions

### Decision 1: Delivery mechanism — reuse existing FCM notification infrastructure

- **Decision**: Reuse the existing `server/src/services/notificationService.ts` (FCM via Firebase Admin `messaging().sendEach()`) and `server/src/services/fcmTokenService.ts` (device tokens on `users/{uid}.fcmTokens`). Do NOT build any new delivery channel.
- **Rationale**: The spec clarification (Session 2026-08-29) explicitly requires reusing the existing notification code. The infrastructure already exists and is proven for the order-placed (010) and order-completed (011) notifications, including retry, token cleanup, and failure-swallowing semantics that exactly match this feature's requirements.
- **Alternatives considered**:
  - Separate `notifications` Firestore collection / in-app inbox: rejected — no such collection exists and the requirement is satisfied by a push; adds storage and read work with no user-facing benefit here.
  - Email delivery: rejected by clarification (FCM chosen) and would add a new delivery dependency with a different failure model.

### Decision 2: Notification tap-through point (integration) — inside the resolve service, only on first successful transition

- **Decision**: Add the notification trigger inside `ticketService.resolveTicketAsChef` (the existing `POST /api/v1/tickets/:ticketId/resolve` flow), calling the new `sendTicketResolvedNotification` only when the atomic resolve outcome is `'applied'` (i.e., the ticket actually transitioned `Open → Resolved`).
- **Rationale**: This mirrors the proven `markOrderDone` → `sendOrderCompletedNotification` pattern (spec 011). The transactional `resolveOpenTicketAtomically` returns `{ kind: 'applied' }` exactly once, giving duplicate notification prevention for free (FR-007). It only fires after success (FR-005/FR-006). Notification failures are caught and swallowed so they never roll back the resolution (FR-008).
- **Alternatives considered**:
  - Notify from the controller on any 200 response: rejected — would fire on the internal side-effect after resolution but is less clean; the service-level hook keeps the "only on applied" guard with the ticket document in hand.
  - Notify in the model inside the transaction: rejected — side effects (network calls / FCM) must never run inside a Firestore transaction.

### Decision 3: Sending pattern — awaited-and-swallowed, fire before response

- **Decision**: Await `sendTicketResolvedNotification(ticket)` inside the service, wrapped in try/catch so failures are logged and never propagated.
- **Rationale**: The existing comment in `orderService.ts:222-226` documents that Cloud Functions terminates the request when the response is sent, so fire-and-forget notifications may never complete. Awaiting before returning guarantees the notification is dispatched, while swallowing errors preserves the primary action (FR-008). Retry is handled by `sendWithRetry` (existing: 3 retries, exponential backoff 1s/2s/4s on retryable codes).
- **Alternatives considered**: Fire-and-forget without await — rejected for the above reason (would violate SC-001 delivery reliability).

### Decision 4: Recipient targeting — reporter (`ticket.uid`) only

- **Decision**: Target only the reporter identified by `ticket.uid` via `getTokensByUid(ticket.uid)`. No chef branch and no broadcast to other users.
- **Rationale**: FR-003 requires that only the user associated with the ticket is notified. `uid` on the ticket doc is the reporter's Firebase Auth UID (set at creation from `requireAuth`). This mirrors the user-only `sendOrderCompletedNotification` pattern.
- **Alternatives considered**: Including a chef branch like the order-placed notification — rejected because FR-003 explicitly forbids notifying anyone other than the reporter.

### Decision 5: Relevant ticket information in the payload

- **Decision**: Include the ticket's identifying and relevant details in the push payload: `ticketId`, `title`, `location`, `category`.
- **Rationale**: FR-004 requires relevant ticket info so the reporter can identify which ticket was resolved; the title/location/category are the natural, human-relevant identifiers held on the ticket document.
- **Alternatives considered**: Including full description — rejected as unnecessary and potentially long for a push payload; `description` is not needed to identify the ticket.

## Key Findings (from codebase exploration)

- `server/src/services/notificationService.ts` already exposes `sendOrderCompletedNotification(order)` (line 204) — the closest template: user-only targeting, `getTokensByUid(entity.uid)`, payload builder, `sendWithRetry`. A `sendTicketResolvedNotification(ticket)` will follow the same shape.
- `sendWithRetry` (notificationService.ts:65) uses `messaging().sendEach(...)`, `MAX_RETRIES = 3`, `RETRY_DELAYS = [1000, 2000, 4000]`, and removes stale tokens on `registration-token-not-registered`.
- `server/src/services/ticketService.ts:243 resolveTicketAsChef` is the resolve orchestration point; `server/src/services/ticketModel.ts:70 resolveOpenTicketAtomically` returns `AtomicTicketOutcome` (`'missing' | 'wrong-status' | 'applied'`).
- Ticket doc has `uid` (reporter), `ticketId`, `title`, `location`, `category`, `status`; status values are `'Open' | 'Resolved'` only.
- FCM tokens live on `users/{uid}.fcmTokens` (max 5); no separate tokens collection; no `notifications` collection.

## Not Needed

- New Firestore collections / schema: none required (FR-007 dedupe via transactional outcome, not stored records).
- New environment variables: none (`FIREBASE_SERVICE_ACCOUNT` already configured).
- New client-side notification handling: existing web/Android background & foreground handlers already display incoming FCM pushes generically.
- New external services: none.
