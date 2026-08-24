# HTTP Contracts 010 — Tickets

Base: `/api/v1`. Auth: `Authorization: Bearer <Firebase ID token>` via
`requireAuth`. Chef-scoped calls additionally send `x-menu-write-token`
(existing shared-secret guard). Errors use the standard envelope
`{ error: { code, message } }`.

## POST /api/v1/tickets — create (any authenticated member)

Request:
```json
{ "title": "AC leaking", "location": "Block B / Room 204",
  "category": "electrician", "description": "dripping near the socket" }
```
Validation: title & location non-empty after trim; category ∈ fixed four;
description optional (trimmed, ≤ 500 chars).
Response `201`: `{ "ticket": TicketDocument }`

## GET /api/v1/tickets — list

- With chef-authority header → all tickets; without → caller's own tickets.
- Sorted newest first.
Response `200`: `{ "tickets": TicketDocument[] }`

## GET /api/v1/tickets/:ticketId — details

Owner or chef → `200 { "ticket": TicketDocument }`;
other authenticated user → `403 FORBIDDEN`; unknown id → `404 NOT_FOUND`.

## PATCH /api/v1/tickets/:ticketId — edit (owner, Open ticket)

Request body: `{ "title", "location", "category" }` (same validation as create;
description/status intentionally not editable).
Responses: `200 {"ticket"}` · `400 VALIDATION` · `403 FORBIDDEN` (not owner) ·
`404 NOT_FOUND` · `409 CONFLICT` (already Resolved).

## POST /api/v1/tickets/:ticketId/resolve — chef only

Responses: `200 {"ticket"}` (status now `Resolved`) · `404 NOT_FOUND` ·
`409 CONFLICT` (already Resolved) · `401 UNAUTHORIZED` (missing chef authority).

## Scheduled (no HTTP): cleanupResolvedTickets

Daily `0 22 * * *` Asia/Kolkata; deletes only documents whose transaction-read
status is `Resolved`; logs deleted count; no-op when none.
