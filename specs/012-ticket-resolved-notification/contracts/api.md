# API Contracts: Ticket Resolved Notification

**Feature**: 012-ticket-resolved-notification
**Date**: 2026-08-29

## New Endpoints

None. This feature is a side effect of the existing ticket-resolve endpoint.

## Modified Endpoints

### POST `/api/v1/tickets/:ticketId/resolve` (existing, spec 010)

No change to the request/response contract. After a successful atomic `Open → Resolved` transition, the server triggers a "ticket resolved" notification to the reporting user only, as a side effect.

**Side Effect**:
- Server sends an FCM push notification to the reporting user only (`ticket.uid` via `users/{uid}.fcmTokens`).
- Notification is triggered only on the first successful `'applied'` transition; repeated attempts (`'missing'` → 404, `'wrong-status'` → 409) send no notification.
- Notification failures are logged but do not affect the response or the resolved ticket state.
- Response remains unchanged: `{ ticket: TicketDocument }` (or `404` / `403` / `409` per existing contract).

## Internal Service Contracts

### NotificationService

```typescript
interface NotificationService {
  sendTicketResolvedNotification(ticket: TicketDocument): Promise<void>;
}
```

**Behavior**:
- Retrieves the reporting user's FCM tokens from `users/{ticket.uid}.fcmTokens` via `getTokensByUid(ticket.uid)` — reporter only, no chef branch.
- Builds the ticket-resolved payload (`title: "Ticket Resolved"`, body referencing the ticket, `data: { type: "ticket-resolved", ticketId, title, location, category }`).
- Sends via Firebase Admin SDK `messaging().sendEach()`.
- Retries failed deliveries up to 3 times with exponential backoff (existing `sendWithRetry`: 1s, 2s, 4s).
- Removes invalid tokens from the user profile on `registration-token-not-registered` error.
- Never throws to the caller (failures are logged and swallowed).
- Sends no message when the reporter has no registered tokens (no-op).

### TicketService

```typescript
resolveTicketAsChef(ticketId: string): Promise<TicketResponse>;
```

**Behavior** (extended):
- After `resolveOpenTicketAtomically` resolves to `'applied'`, triggers `sendTicketResolvedNotification(ticketDocument)`.
- Does NOT notify on `'missing'` (not-found → 404) or `'wrong-status'` (already resolved → 409) — prevents duplicate notifications.
- Wraps the notification call in try/catch so a notification failure never fails the request or rolls back the resolution.
- Awaits the notification before returning (Cloud Functions terminate on response), consistent with `orderService.ts` precedent.
