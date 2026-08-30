# Data Model: Ticket Resolved Notification

**Feature**: 012-ticket-resolved-notification
**Date**: 2026-08-29

## Overview

No new Firestore collections, fields, or schema changes are introduced. This feature consumes the existing `tickets` collection (spec 010) and existing `users/{uid}.fcmTokens` device-token storage (spec 010), and adds one new notification *payload* data type for the ticket-resolved push.

## Existing Entities Consumed

### Ticket — `tickets/{ticketId}` (unchanged, spec 010)

The reporter (notification recipient) is identified by the replicated `uid` field.

| Field | Type | Notes |
|-------|------|-------|
| `ticketId` | string | Document ID (e.g., `TKT-123456`) |
| `uid` | string | Reporter's Firebase Auth UID — the notification recipient (FR-003) |
| `raisedByRole` | `'user' \| 'chef'` | Reporter's role at raise time |
| `raisedByName` | string | Denormalized display name |
| `title` | string | Included in notification payload (FR-004) |
| `location` | string | Included in notification payload (FR-004) |
| `category` | `'electrician' \| 'plumber' \| 'cleaner' \| 'other'` | Included in notification payload (FR-004) |
| `description` | string | Optional; NOT included in the push payload |
| `status` | `'Open' \| 'Resolved'` | Transition `Open → Resolved` triggers the notification (FR-005) |
| `createdAt` / `updatedAt` | string | ISO timestamps |

### User — `users/{uid}` (unchanged, spec 010)

| Field | Type | Notes |
|-------|------|-------|
| `fcmTokens` | string[] | Device registration tokens (max 5); read via `getTokensByUid(uid)` to target the reporter |
| `email` | string | Not used here (no chef branch) |

## New Type: Notification Payload Data

### `TicketResolvedNotificationData` (added to `server/src/types/notification.ts`)

Represents the `data` map attached to the FCM message sent to the reporter.

| Field | Type | Values / Notes |
|-------|------|----------------|
| `type` | string | `"ticket-resolved"` — lets the client distinguish this push |
| `ticketId` | string | The resolved ticket's ID |
| `title` | string | The ticket's title |
| `location` | string | The ticket's location |
| `category` | string | The ticket's category |

## State / Notification Semantics

- **Trigger**: Notification fires only when the ticket transitions `Open → Resolved` (atomic outcome `'applied'`) — i.e., success only (FR-005, FR-006).
- **Deduplication**: The transactional `resolveOpenTicketAtomically` returns `'applied'` exactly once; repeat/concurrent resolves yield `'missing'`/`'wrong-status'` and send no notification (FR-007).
- **Durability**: Notification failure is logged and swallowed; the ticket remains `Resolved` (FR-008). No notification record is persisted — dedupe is derived from the single atomic status transition.
- **Identity & uniqueness**: Reporter uniqueness derives from `ticket.uid`; recipient targeting uses `users/{uid}.fcmTokens` exactly (FR-003).
- **Lifecycle note**: The nightly cleanup job (spec 010) may delete resolved tickets; the notification is sent synchronously at resolve time, before any cleanup, so no interaction with cleanup is needed.
