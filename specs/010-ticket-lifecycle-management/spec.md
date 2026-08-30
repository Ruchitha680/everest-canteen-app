# Spec 010 — Maintenance Ticket Lifecycle Management

## Summary

Wire real functionality into the existing static Ticket UI: users edit their own
tickets, both roles inspect full ticket details, chefs resolve tickets through a
confirmation step, and a server-side scheduled job purges resolved tickets daily
at 10:00 PM. The existing Raise-Ticket form, Ticket Card, shared modal, dropdown
and theme are reused unchanged in design; only behaviour is added.

## Background

Spec 007 shipped the Tickets screen as **local state only** (no backend, no
persistence). Cross-role visibility was therefore limited to one browser
session. This feature introduces the first persisted `tickets` collection and
replaces session-local mutations with authorized API calls plus realtime sync,
while keeping the offline/local behaviour intact when remote sync is disabled.

## User Stories

### US1 — Edit Ticket (owner only)

**As a** signed-in member (User or Chef) **I want** to edit my own open ticket's
Title, Location and Category **so that** I can correct mistakes without raising
a duplicate.

- Editing is offered only on the editor's own tickets (`ticket.uid === session uid`).
- The edit form reuses the Raise-Ticket modal, pre-filled with current values.
- Save validates required fields, persists via the API and the change propagates
  to every viewer in near-real-time.
- Cancel discards; the stored ticket is untouched.
- API/network failure keeps the modal open with an error message and the original
  data intact.

### US2 — View Ticket Details (User + Chef)

**As a** signed-in member **I want** full ticket details (Title, Location,
Category, Description, Created time, Status, Raised by) **so that** I understand
the issue before acting on it.

- Users may view details of their own tickets only; chefs may view any ticket.
- The "Raised by" row is rendered only for chefs.
- Not-found, load failure and unauthorized access each show a clear message with
  no ticket data leaked. Enforcement is server-side (404 / 403 envelopes).

### US3 — Mark Ticket as Resolved (Chef only)

**As a** chef **I want** to resolve an Open ticket through an explicit
confirmation **so that** resolution is deliberate and visible to the reporter.

- Confirmation reuses the existing ConfirmDialog component.
- Confirm transitions Open → Resolved and reflects to all viewers in
  near-real-time; cancel leaves the ticket Open.
- Resolving an already-Resolved ticket is rejected by the API (409) — no
  duplicate action.
- Only two statuses exist: `Open` and `Resolved`. No Closed state anywhere.

### US4 — Scheduled Auto-Cleanup of Resolved Tickets

Resolved tickets are deleted automatically every day at 10:00 PM (IST) by a
server-side scheduled Cloud Function — no manual trigger, no UI.

- Only `status === 'Resolved'` documents are deleted.
- Each deletion re-checks the status inside a Firestore transaction so a ticket
  that flips back/changes concurrently is never wrongly removed.
- Zero resolved tickets ⇒ no-op. Failures never partially corrupt data.

## Functional Requirements

- FR-1 Ticket creation persists to the `tickets` Firestore collection through
  `POST /api/v1/tickets`; the document records `uid`, display name, title,
  location, category, optional description, status, createdAt, updatedAt.
- FR-2 A new optional Description field is added to the Raise form (multiline,
  not required). Description is captured at creation and displayed in details;
  it is not part of the edit form.
- FR-3 `PATCH /api/v1/tickets/:ticketId` updates Title/Location/Category for the
  owner of an Open ticket only; others get 403, missing gets 404, Resolved gets 409.
- FR-4 `GET /api/v1/tickets/:ticketId` returns the ticket to its owner or to a
  chef; non-owners get 403, unknown ids get 404.
- FR-5 `POST /api/v1/tickets/:ticketId/resolve` (chef authority required)
  atomically flips Open → Resolved; already-resolved → 409.
- FR-6 List sync: web subscribes to Firestore snapshots (users listen to their
  own uid-scoped query, chefs to the whole collection); Android polls the list
  endpoint every 5 s until @react-native-firebase lands (menu precedent).
- FR-7 With `EXPO_PUBLIC_MENU_REMOTE_SYNC != 'on'` the feature degrades to the
  previous local-only behaviour (offline demo mode).
- FR-8 All new copy lives in `strings.json` under `tickets`; no hardcoded UI text.
- FR-9 Light/Dark theming uses existing tokens only; no new dependencies.

## Success Criteria

- SC-1 Owner edits persist and appear on other sessions' screens within the
  sync interval without manual refresh.
- SC-2 A user cannot fetch another user's ticket via the API (403) and never
  sees foreign tickets in their list or details modal.
- SC-3 Resolve requires confirmation; double resolve returns 409 and the UI
  offers no second resolve action on a Resolved card.
- SC-4 The scheduled function deletes exactly the documents whose stored status
  is `Resolved`, verified per-ticket inside a transaction.
- SC-5 Existing menu/orders/cart/profile flows and tests are unaffected.

## Assumptions & Deviations

- Chef identity has no custom claims in this system; chef-scoped calls reuse the
  existing shared-secret guard (`hasChefAuthority`, `x-menu-write-token`),
  matching canteen-status/menu writes.
- Editing is restricted to Open tickets: resolving finalizes the report.
- firestore.rules gain authenticated read access to `tickets` solely to power
  client snapshots; writes remain admin-only (API-enforced authorization).
  This mirrors the existing public-read precedent for `menuItems`.
- Display name resolves from `users/{uid}.fullName`, else "Unknown member".
