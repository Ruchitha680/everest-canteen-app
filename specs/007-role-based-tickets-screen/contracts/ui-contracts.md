# UI Contracts: Role-Based Tickets Screen

**Feature**: specs/007-role-based-tickets-screen | **Date**: 2026-08-23

This feature exposes no network APIs. Contracts below are the internal UI
interfaces implementation and tests must honor. All styling comes from the
theme; all copy from `strings.tickets.*`.

## Route contract — `client/app/tickets.tsx`

```text
GET /tickets (Expo Router)
  - session.role invalid/absent → Redirect /sign-in   (unchanged behavior)
  - renders <TicketsScreen role={session.role} isCompact={width <= dimensions.mobileMaxWidth} />
  - route file contains no business logic
```

## Component contracts

### `TicketsScreen({ role, isCompact })`

| Aspect            | Contract                                                                 |
| ----------------- | ------------------------------------------------------------------------ |
| Header            | `AppHeader activeTab="tickets"`; greeting/subtitle per existing role strings |
| Navigation        | Desktop pills + compact `BottomTabBar`; Menu/Orders still navigate       |
| Filter tabs       | One pill per `TICKET_CATEGORIES`; default first category                 |
| List              | `ticketsForCategory(tickets, selectedId)` in id order; empty → existing empty-state pattern |
| Card              | `TicketCard` per ticket                                                  |
| Floating "+"      | Rendered only when `role === 'user'`; opens ReportIssueModal             |
| Chef actions      | None on screen level; resolve lives on cards                             |

### `TicketCard({ ticket, role, onResolve? })`

| Aspect         | Contract                                                                    |
| -------------- | --------------------------------------------------------------------------- |
| Content        | Title, location, time label, status badge ("Open"/"Resolved")               |
| Status badge   | Open → green family tokens; Resolved → muted family tokens                  |
| Resolve action | Visible iff `role === 'chef' && ticket.status === 'Open'`; label "Mark as Resolved"; calls `onResolve(ticket.id)` exactly once per press |
| testIDs        | `ticket-card-${id}`, `ticket-status-${id}`, `resolve-${id}`                 |

### `ReportIssueModal({ visible, onClose, onSubmit })`

| Aspect          | Contract                                                                   |
| --------------- | -------------------------------------------------------------------------- |
| Container       | Existing `BottomSheet` (scrim blocks background taps)                      |
| Fields          | Title input (placeholder "Describe the issue briefly"), Location input (placeholder "Building / Room / Floor"), category select (default electrician; options fixed set) |
| Reset           | Fields reset to defaults each open                                         |
| Validation      | Submit with blank/whitespace title or location → dialog stays open, error text under offending field(s), no `onSubmit` call |
| Submit          | Valid → `onSubmit({title: trimmed, location: trimmed, category})`, parent closes modal |
| Cancel/scrim    | `onClose()`, discards draft                                                |
| Keyboard        | Inner ScrollView `keyboardShouldPersistTaps="handled"`; fields/buttons reachable on small viewports |
| testIDs         | `report-modal`, `report-title`, `report-location`, `report-category`, `report-category-option-${id}`, `report-submit`, `report-cancel`, `report-error-title`, `report-error-location` |

## Context contract — `TicketsDataContext`

```ts
interface TicketsDataContextValue {
  tickets: Ticket[];
  reportTicket(draft: { title: string; location: string; category: TicketCategoryId }): void;
  resolveTicket(ticketId: string): void;
}
// throws when used outside provider (same as useMenuData)
```

Guarantees: new tickets get unique ids, status Open, time "Just now", and are
prepended; resolve affects only the matching id; unknown ids are no-ops.

## Strings contract — additions to `strings.json`

New top-level `"tickets"` object; components MUST NOT hardcode any user-facing
copy. Required keys (final wording at implementation): heading labels,
`reportTitle`, `titleLabel/locationLabel/categoryLabel`,
placeholders, `submit`, `cancel`, `statusOpen`, `statusResolved`,
`markResolved`, `emptyMessage`, `titleRequired`, `locationRequired`.

## Theme contract

Only these existing exports may style the feature:
`theme.colors.*`, `theme.fonts.*`, `theme.typography.textStyles/*size/family*`,
`theme.spacing.*`, `theme.radius.*`, `theme.dimensions.*`. New hex values,
font families, spacing/radius numbers, or token files are contract violations.
