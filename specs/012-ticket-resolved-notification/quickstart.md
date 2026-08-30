# Quickstart: Ticket Resolved Notification

**Feature**: 012-ticket-resolved-notification
**Date**: 2026-08-29

## Overview

This feature sends an FCM push notification to exactly the user who raised a support ticket when a chef resolves it. It is a server-side only extension that reuses the existing FCM notification infrastructure; no client code changes are required.

## Prerequisites

1. Firebase project with Cloud Messaging enabled (already configured).
2. Firebase Admin SDK initialized with service account (already configured).
3. Existing ticket resolve flow `POST /api/v1/tickets/:ticketId/resolve` (already implemented, spec 010).
4. Existing FCM infrastructure `server/src/services/notificationService.ts` and `server/src/services/fcmTokenService.ts` (already implemented, spec 010).

## Implementation Steps

### 1. Server: Notification payload type

**File to modify**: `server/src/types/notification.ts`

**Key actions**: Add `TicketResolvedNotificationData { type: "ticket-resolved"; ticketId: string; title: string; location: string; category: string }`.

### 2. Server: Notification Service

**File to modify**: `server/src/services/notificationService.ts`

**Key actions**:
- Add `buildTicketResolvedNotificationPayload(ticket)` — title "Ticket Resolved", body referencing the ticket, `data` per the new type.
- Add `sendTicketResolvedNotification(ticket)` that looks up the reporter's tokens via `getTokensByUid(ticket.uid)`, builds user payloads, and sends via `sendWithRetry`. No chef branch; no-op when no tokens.

### 3. Server: Integrate with ticket resolution

**File to modify**: `server/src/services/ticketService.ts`

**Key actions**:
- In `resolveTicketAsChef`, when `resolveOpenTicketAtomically` returns `'applied'`, call `notificationService.sendTicketResolvedNotification(ticketDocument)` using the resolved document (which has `uid`).
- Do NOT call it on `'missing'` or `'wrong-status'` (prevents duplicates).
- Wrap the call in try/catch so notification failures don't affect ticket status, and await it before returning (Cloud Functions terminate on response).

### 4. Tests (TDD)

**Files to create/modify**:
- `server/src/services/notificationService.test.ts` — new: test ticket-resolved payload shape and that messages are sent only to the reporter's tokens.
- `server/src/services/ticketService.test.ts` — extend `resolveTicketAsChef` suite: notifies on first `'applied'`, not on `'missing'`/`'wrong-status'`, swallows notification errors so the ticket remains resolved.

## Testing

### Unit Tests
- `server/src/services/notificationService.test.ts` — test the ticket-resolved payload and delivery to reporter tokens only.

### Service Tests
- `server/src/services/ticketService.test.ts` — test that `resolveTicketAsChef` triggers the notification only on the first successful transition and never on conflict/missing, and that notification failure does not fail the resolution.

## Environment Variables

No new environment variables are required. Existing `FIREBASE_SERVICE_ACCOUNT` (server) is used.

## Success Criteria Verification

- [ ] SC-001: Resolve ticket → reporter receives exactly one notification
- [ ] SC-002: Only the reporter is notified (no leakage to other users)
- [ ] SC-003: Failed resolution → no notification sent
- [ ] SC-004: Notification delivery failure → ticket remains `Resolved`
- [ ] SC-005: Repeated/concurrent resolve → one notification per ticket
