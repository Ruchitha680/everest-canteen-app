# Data Model: Role-Based Tickets Screen

**Feature**: specs/007-role-based-tickets-screen | **Date**: 2026-08-23

Session-local only — nothing persists to any store. Types live in
`client/src/features/tickets/types.ts`; seed data in `data/ticketData.ts`.

## Entities

### Ticket

A reported maintenance issue shown as a card in the Tickets list.

| Field      | Type            | Rules                                                                 |
| ---------- | --------------- | --------------------------------------------------------------------- |
| `id`       | `string`        | Unique. Generated at creation (timestamp-based, like menu's `custom-${Date.now()}`) |
| `title`    | `string`        | Trimmed, non-empty; short issue summary                               |
| `location` | `string`        | Trimmed, non-empty; building / room / floor                           |
| `category` | `TicketCategory`| One of the fixed ids below                                            |
| `time`     | `string`        | Display label; `"Just now"` for newly created tickets                 |
| `status`   | `TicketStatus`  | `Open` on creation                                                    |

Validation rules (from spec FR-009): `title.trim().length > 0`,
`location.trim().length > 0`. No length caps specified → none enforced.

### TicketCategory

Fixed set — both the report-dialog options and the filter tabs:

| id            | label         |
| ------------- | ------------- |
| `electrician` | Electrician   |
| `plumber`     | Plumber       |
| `cleaner`     | Cleaner       |
| `other`       | Other         |

Shape `{ id, label, emoji }` so `CategoryFilterBar`/`CategoryPill` consume it
unchanged (structural compatibility with menu's `MenuCategory`). Default
selection when reporting: `electrician`.

### TicketStatus

```text
Open ──resolveTicket(id)──▶ Resolved   (terminal; no reverse transition)
```

- Only chefs can trigger the transition.
- Resolved tickets remain visible in their category and render no resolve
  action.

## Relationships

- `Ticket.category` ∈ fixed `TICKET_CATEGORIES` set.
- One shared `tickets: Ticket[]` collection owned by `TicketsDataContext`;
  both role views derive filtered views from it (`ticketsForCategory`).
  New tickets prepend (newest first); seed order preserved otherwise.

## Context API (`TicketsDataContextValue`)

| Member           | Signature                          | Notes                                        |
| ---------------- | ---------------------------------- | -------------------------------------------- |
| `tickets`        | `Ticket[]`                         | Single source of truth                       |
| `reportTicket`   | `(draft) => void`                  | Creates Open ticket, prepends                |
| `resolveTicket`  | `(ticketId: string) => void`       | Maps matching id → status Resolved           |

## State transitions of a session

```text
initial seed tickets
  → user reports (validate ok)  ⇒ +1 Open ticket (top of list)
  → chef resolves               ⇒ that ticket status = Resolved
  → app restarts                ⇒ state resets to seed (by design)
```
