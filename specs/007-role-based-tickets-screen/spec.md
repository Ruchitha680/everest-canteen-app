# Feature Specification: Role-Based Tickets Screen with Issue Reporting

**Feature Branch**: `007-role-based-tickets-screen`

**Created**: 2026-08-23

**Status**: Draft

**Input**: User description: "Tickets Screen — Reuse Existing Project Theme Only. Replace the current plain/stub Tickets screen with a fully themed, role-aware Tickets experience: Users view tickets and report issues through a modal (Title, Location, Category); Chefs view reported tickets by category and mark Open tickets Resolved. All visuals must come exclusively from the application's existing theme, fonts, colors, typography, spacing, radii, and shared components — no new design tokens. Local state only; no backend."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Themed Tickets Screen Replaces Stub (Priority: P1)

Any signed-in user (chef or user role) who opens the Tickets tab sees a fully
rendered Tickets screen instead of the current placeholder message. The screen
uses the same visual language as the rest of the application — identical fonts,
colors, spacing, header treatment, navigation, and component styling as the Menu
and Orders screens — so it feels like a native part of the app rather than a new
design.

The screen preserves the established app chrome: greeting header ("Hi, Chef" /
role-appropriate), subtitle, navigation between Menu / Orders / Tickets, open
status indicator, category tabs, ticket cards with status, and the floating "+"
action where applicable.

**Why this priority**: The screen currently shows only a stub message; nothing
in this feature is visible or testable until the screen renders properly with
the application's existing theme. This is the foundation every other story
builds on.

**Independent Test**: Can be fully tested by signing in with either role,
opening the Tickets tab, and verifying a complete themed screen renders (no
blank/default surface, no placeholder-only content) that visually matches the
Menu/Orders screens' typography and colors.

**Acceptance Scenarios**:

1. **Given** a signed-in user of either role, **When** they navigate to the
   Tickets tab, **Then** a fully rendered Tickets screen appears using the
   application's existing fonts, colors, and components — not a blank or
   default-styled surface.
2. **Given** the Tickets screen is displayed, **When** comparing its header,
   navigation, tabs, and cards against the Menu and Orders screens, **Then**
   the visual language (typography, colors, spacing, radii) is consistent with
   those existing screens.
3. **Given** an unauthenticated visitor, **When** they attempt to reach the
   Tickets route, **Then** existing authentication guarding behavior continues
   unchanged.
4. **Given** the Menu and Orders tabs, **When** the user navigates among all
   three tabs, **Then** both previously working screens continue to function
   exactly as before.

---

### User Story 2 - User Reports an Issue via Modal (Priority: P2)

A signed-in user-role member taps the floating "+" button on the Tickets screen.
A centered report-issue dialog opens over a dimmed, non-interactive background.
The dialog contains a heading ("Report an Issue") and three fields:

- **Title** — free text, placeholder "Describe the issue briefly"
- **Location** — free text, placeholder "Building / Room / Floor"
- **Category** — selection defaulting to "Electrician", offering Electrician,
  Plumber, Cleaner, Other

Tapping Cancel closes the dialog without creating anything. Tapping Submit with
valid input creates an Open ticket ("Just now") that immediately appears in the
ticket list under its selected category, then closes the dialog and clears the
form. Tapping Submit with an empty Title or Location keeps the dialog open and
shows a validation error using the application's existing error styling.

**Why this priority**: Reporting is the core value-creating action — without it
no tickets exist for chefs to resolve, so it must precede the chef workflow.

**Independent Test**: Can be fully tested by signing in as a user, tapping "+",
submitting empty (expect validation errors), then submitting valid values and
verifying the new Open ticket appears under the chosen category.

**Acceptance Scenarios**:

1. **Given** a user on the Tickets screen, **When** they tap the floating "+",
   **Then** a centered dialog titled "Report an Issue" appears over a dimmed
   background and background content cannot be interacted with.
2. **Given** the dialog is open, **When** the user taps Submit while Title or
   Location is empty (or whitespace-only), **Then** the dialog stays open, no
   ticket is created, and an appropriate validation error is shown in the
   application's existing error style.
3. **Given** the dialog is open with valid Title and Location entered, **When**
   the user taps Submit, **Then** the dialog closes, the form resets to its
   defaults, and a new ticket marked Open ("Just now") appears at the top of the
   list under its selected category.
4. **Given** the dialog is open with text entered, **When** the user taps
   Cancel, **Then** the dialog closes without creating any ticket.
5. **Given** the dialog is open on a small screen, **When** the user focuses a
   field and the keyboard appears, **Then** all form fields and buttons remain
   visible and reachable.
6. **Given** the dialog is open, **When** the user selects each available
   category option, **Then** the choice is reflected and defaults to
   Electrician when first opened.

---

### User Story 3 - Chef Reviews and Resolves Reported Tickets (Priority: P3)

A signed-in chef sees the reported tickets organized under the same category
tabs, each card showing its current status. For any ticket still Open, the chef
can trigger "Mark as Resolved"; the ticket's status changes to Resolved using
the application's existing resolved-status styling and remains in the list.
Chefs do not see the report-issue entry point; users do not see resolve
actions.

**Why this priority**: Completes the lifecycle started by User Story 2, but the
feature already delivers user value once reporting works.

**Independent Test**: Can be fully tested by signing in as a chef, filtering by
category, verifying statuses display, and confirming an Open ticket flips to
Resolved after one action.

**Acceptance Scenarios**:

1. **Given** a signed-in chef on the Tickets screen, **When** viewing tickets
   under any category tab, **Then** each ticket card displays its status
   (Open/Resolved) using existing status styling.
2. **Given** a chef viewing an Open ticket, **When** they activate "Mark as
   Resolved", **Then** that ticket's status becomes Resolved and is styled with
   the existing resolved-status presentation.
3. **Given** a chef viewing a Resolved ticket, **When** examining the card,
   **Then** no resolve action is offered for it.
4. **Given** a chef on the Tickets screen, **When** they select different
   category tabs, **Then** only tickets belonging to the selected category are
   shown.
5. **Given** a user-role session, **When** viewing their Tickets screen,
   **Then** resolve actions are absent from ticket cards.

---

### Edge Cases

- What happens when Title or Location contains only spaces? Treated as empty;
  validation blocks submission.
- What happens when the category selector is untouched? The default
  (Electrician) applies, so submission always carries a category.
- What happens when a newly submitted ticket's category differs from the
  currently selected tab? The ticket is stored in the shared list; it becomes
  visible whenever its category tab is selected (the flow guarantees it appears
  under the selected category when reporting from that tab).
- What happens when the keyboard opens over the dialog on mobile-sized
  viewports? The form stays accessible; fields and action buttons remain
  visible.
- What happens when a signed-out visitor hits the Tickets route? The existing
  authentication redirect behavior applies, unchanged.
- What happens when there are no tickets in a category? The list area shows an
  appropriately styled empty state consistent with existing empty-state
  patterns.
- What happens when a role other than user/chef somehow exists? The screen
  treats only the two known roles; anything else follows the existing
  unauthenticated/unknown handling rather than rendering a broken state.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The Tickets route MUST render a complete Tickets screen for
  signed-in users of both roles, replacing the current stub placeholder.
- **FR-002**: The Tickets screen MUST preserve the established app structure:
  greeting header with subtitle, Menu/Orders/Tickets navigation with active-tab
  indicator, category filter tabs, ticket cards showing title, location,
  relative time, and status badge, and the floating "+" affordance (user role).
- **FR-003**: All visual presentation MUST derive exclusively from the
  application's existing theme definitions (colors, fonts, typography, spacing,
  radii) and existing shared UI components; the feature MUST NOT introduce new
  design tokens, font/color/spacing constants, or duplicate theme values.
- **FR-004**: The screen MUST adapt via conditional presentation based solely on
  the authenticated user's existing role value (`chef` or `user`), within one
  screen implementation — separate duplicate screens are prohibited. Existing
  authentication mechanisms MUST NOT be modified.
- **FR-005**: User role MUST be able to: view tickets, filter them by category,
  tap "+" to open the Report-an-Issue dialog, fill Title/Location/Category,
  Submit, and Cancel.
- **FR-006**: Chef role MUST be able to: view reported tickets, filter them by
  category, see each ticket's status, and mark Open tickets as Resolved.
- **FR-007**: The Report-an-Issue dialog MUST present: heading "Report an
  Issue"; a Title field (placeholder "Describe the issue briefly"); a Location
  field (placeholder "Building / Room / Floor"); a Category selection defaulting
  to Electrician with options Electrician, Plumber, Cleaner, Other.
- **FR-008**: The dialog MUST render as a centered overlay covering the screen
  with a dimmed backdrop that blocks interaction with the underlying screen,
  using the project's existing surface color, radius, and typography, and MUST
  remain usable across mobile and desktop/web viewport sizes (reasonable maximum
  width on large screens; full accessibility within margins on small screens;
  the on-device keyboard MUST NOT obscure fields or action buttons).
- **FR-009**: Submission MUST validate that Title and Location are non-empty
  after trimming surrounding whitespace. On failure the dialog MUST remain open,
  create no ticket, and show a validation error using the application's existing
  error styling.
- **FR-010**: On valid submission the system MUST create a local ticket
  identified uniquely, carrying trimmed Title, Location, chosen Category, time
  label "Just now", and status Open; the ticket MUST be added to the top of a
  single shared ticket collection shared by both role views; the dialog MUST
  close and its form MUST reset to defaults. No backend, network, or persistent
  storage calls are involved in this iteration.
- **FR-011**: Activating "Mark as Resolved" on an Open ticket MUST change only
  that ticket's status to Resolved within the same shared collection, using the
  existing resolved-status styling; Resolved tickets MUST offer no further
  resolve action.
- **FR-012**: Both roles MUST read from the same single ticket collection —
  tickets created by the user view appear in the chef view under their category
  with status Open, and resolutions performed in the chef view are reflected in
  that shared collection during the session.
- **FR-013**: Category filtering MUST show only tickets matching the selected
  category tab, for both roles.
- **FR-014**: Existing shared components (buttons, text inputs, dialogs/modals,
  cards, badges, headers, floating-action patterns) MUST be reused wherever they
  satisfy the need; new components MAY be created only for Tickets-specific
  pieces that do not exist, following the project's component conventions, and
  referencing existing theme values for all styling.
- **FR-015**: No new third-party packages may be introduced for fonts, icons,
  dropdowns, modals, styling, or forms where an existing project capability can
  serve; existing dependencies only.
- **FR-016**: All repeated user-facing strings introduced by this feature (headings, labels, placeholders, button labels, status labels, validation messages)
  MUST be centralized in the existing strings source used by the app.
- **FR-017**: Menu, Orders, authentication flows, and all existing screens MUST
  remain functionally and visually unaffected.
- **FR-018**: New behavior MUST be covered by tests written before
  implementation per the project's TDD requirement, focusing on behavior
  (validation, creation, filtering, resolution, role differences).

### Key Entities *(include if feature involves data)*

- **Ticket**: A reported maintenance issue. Attributes: unique identifier;
  title (short description); location (building/room/floor); category
  (Electrician | Plumber | Cleaner | Other); relative time label (e.g., "Just
  now"); status (Open | Resolved). Lives only for the current session; created
  by users, resolved by chefs.
- **TicketCategory**: Fixed set of issue types used both for reporting
  classification and list filtering: Electrician, Plumber, Cleaner, Other.
- **TicketStatus**: Lifecycle state of a ticket: Open (newly reported, awaiting
  resolution) or Resolved (handled by a chef). Transitions: Open → Resolved
  only.
- **Session Role**: The authenticated user's role (user or chef) sourced from
  the existing session/auth context; determines which capabilities and actions
  the Tickets screen exposes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Opening the Tickets tab renders a complete themed screen within
  normal screen-load expectations (no blank/plain surface, no lingering stub
  message) for 100% of sessions with either role.
- **SC-002**: A signed-in user can complete an issue report — open dialog, fill
  three fields, submit — in under 1 minute, with the resulting Open ticket
  visible under its category immediately (100% of valid submissions).
- **SC-003**: 100% of invalid submissions (empty/whitespace Title or Location)
  are blocked with a visible validation error and create zero tickets.
- **SC-004**: A chef can locate an Open ticket via category filtering and mark
  it Resolved in under 30 seconds, with the status change reflected instantly.
- **SC-005**: Visual consistency check: the Tickets screen uses the same
  typography, color palette, and shared components as the Menu/Orders screens,
  with zero new standalone style/token values introduced by the feature.
- **SC-006**: The full flow (user reports → ticket Open → chef resolves →
  ticket Resolved) succeeds end-to-end within one session on Android and Web,
  across mobile-size and desktop-size viewports.
- **SC-007**: Zero regressions: Menu, Orders, sign-in/sign-out, and existing
  screens pass their existing checks unchanged after the feature lands.

## Assumptions

- Only two roles exist in the system (`user`, `chef`), exposed by the existing
  session context; no new role logic is introduced.
- Ticket data is intentionally local/session-scoped for this iteration: no
  persistence across restarts, no server sync, no multi-device sharing. A future
  iteration may add backend persistence.
- The application's existing theme system and shared components already provide
  every visual value needed; the feature adds none.
- iOS is explicitly out of scope per the project constitution (Android + Web
  only); verification covers Android and Web (mobile and desktop viewport sizes).
- The category set is fixed at launch: Electrician, Plumber, Cleaner, Other.
- New tickets always carry the relative label "Just now"; existing timestamps
  are static labels in this iteration.
- The Tickets route already exists and is reachable from existing navigation;
  only its content changes.
- Empty categories may reuse the app's existing empty-state presentation pattern
  rather than introducing bespoke artwork.
