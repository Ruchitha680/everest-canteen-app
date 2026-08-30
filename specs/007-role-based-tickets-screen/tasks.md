---

description: "Task list for Role-Based Tickets Screen with Issue Reporting"
---

# Tasks: Role-Based Tickets Screen with Issue Reporting

**Input**: Design documents from `/specs/007-role-based-tickets-screen/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | contracts/ui-contracts.md ✅ | quickstart.md ✅

**Tests**: REQUIRED — constitution X (TDD, non-negotiable) and spec FR-018 mandate behavior tests written BEFORE implementation (RED → GREEN → REFACTOR).

**Organization**: Grouped by user story (spec US1 P1 / US2 P2 / US3 P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label ([US1]/[US2]/[US3]) for story-phase tasks
- Exact file paths included in every description

## Path Conventions

Client-only feature (Expo workspace): `client/app/` (thin routes),
`client/src/features/tickets/` (new capability folder),
`client/src/constants/strings.json` (copy), theme/components reused from
existing code. Server: untouched.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Centralized copy every later task consumes

- [X] T001 Add top-level `"tickets"` string section to client/src/constants/strings.json with ALL keys from specs/007-role-based-tickets-screen/contracts/ui-contracts.md (section heading labels, reportTitle "Report an Issue", titleLabel/locationLabel/categoryLabel, placeholders "Describe the issue briefly" / "Building / Room / Floor", submit "Submit", cancel "Cancel", statusOpen "Open", statusResolved "Resolved", markResolved "Mark as Resolved", emptyMessage, titleRequired, locationRequired) — flat-key style matching existing `"menu"` section; components must never hardcode copy

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Types, seed data, shared collection — required by ALL user stories

**⚠️ CRITICAL**: No user story work until this phase is complete

- [X] T002 Define ticket domain types in client/src/features/tickets/types.ts per specs/007-role-based-tickets-screen/data-model.md: `TicketStatus = 'Open' | 'Resolved'`, `TicketCategoryId = 'electrician' | 'plumber' | 'cleaner' | 'other'`, `Ticket { id: string; title: string; location: string; category: TicketCategoryId; time: string; status: TicketStatus }`, `TICKET_CATEGORIES: { id: TicketCategoryId; label: string; emoji: string }[]` (shape structurally compatible with menu's `MenuCategory` so `CategoryFilterBar` consumes it unchanged)
- [X] T003 Write FAILING behavior tests for pure ticket helpers in client/src/features/tickets/services/ticketService.test.ts: `ticketsForCategory` filters by category id preserving order; `createTicket(draft)` returns Ticket with unique timestamp-based id, trimmed title/location, status "Open", time "Just now"; `resolveTicket(tickets, id)` maps ONLY matching id to "Resolved" and no-ops unknown ids (RED — run `npm run test:client` and confirm failures)
- [X] T004 [P] Create seed data INITIAL_TICKETS in client/src/features/tickets/data/ticketData.ts: static `Ticket[]` covering multiple categories and both statuses (e.g., 4–6 entries across electrician/plumber/cleaner/other with realistic canteen issues and relative time labels) (depends on T002)
- [X] T005 Implement pure helpers in client/src/features/tickets/services/ticketService.ts to make T003 pass: `ticketsForCategory(tickets, categoryId)`, `createTicket({title, location, category}, id?)`, `resolveTicket(tickets, ticketId)` — no React imports, no side effects (GREEN)
- [X] T006 Write FAILING behavior tests for the shared collection in client/src/features/tickets/context/TicketsDataContext.test.tsx: provider exposes seeded `tickets`; `reportTicket` prepends a validated Open ticket ("Just now"); `resolveTicket(id)` flips only that ticket's status; `useTicketsData()` throws outside provider (mirrors MenuDataContext test approach) (RED)
- [X] T007 Implement TicketsDataContext in client/src/features/tickets/context/TicketsDataContext.tsx following the existing MenuDataContext precedent (createContext/useMemo/useState over INITIAL_TICKETS, `reportTicket` uses `createTicket` from services, `resolveTicket` uses helper) AND mount `<TicketsDataProvider>` in client/app/_layout.tsx beside `MenuDataProvider` inside `SessionProvider`; make T006 pass (GREEN)

**Checkpoint**: Foundation ready — single shared collection lives at app root; all stories can proceed

---

## Phase 3: User Story 1 — Themed Tickets Screen Replaces Stub (Priority: P1) 🎯 MVP

**Goal**: Signed-in users/chefs see a fully rendered, theme-consistent Tickets screen instead of the StubScreen placeholder

**Independent Test**: Sign in with either role → open Tickets tab → header greeting, Menu/Orders/Tickets navigation (Tickets active), category pills, seeded ticket cards with status badges render using existing theme components; user sees floating "+", chef does not; Menu/Orders unaffected

### Tests for User Story 1 ⚠️ (write FIRST, confirm RED)

- [X] T008 [P] [US1] Write FAILING tests in client/src/features/tickets/components/TicketCard/TicketCard.test.tsx: renders title, location, time label, and status badge text ("Open"/"Resolved") from strings; badge styling differs by status (assert style tokens: green family vs muted family from theme); NO resolve affordance rendered regardless of role in this story scope; testID `ticket-card-${id}`
- [X] T009 [P] [US1] Write FAILING tests in client/src/features/tickets/components/TicketsScreen/TicketsScreen.test.tsx: renders AppHeader with active tickets nav; renders one pill per TICKET_CATEGORIES with first selected by default; lists only tickets of selected category (seeded via mocked/wrapped TicketsDataProvider); empty category shows existing empty-state presentation; floating "+" visible for `role="user"` and absent for `role="chef"`; BottomTabBar shown when `isCompact`

### Implementation for User Story 1

- [X] T010 [US1] Create client/src/features/tickets/components/TicketCard/TicketCard.styles.ts + TicketCard/TicketCard.tsx (make T008 pass): card styled like MenuItemCard (theme.colors.card surface, radius.card, spacing paddings, shadow tokens); status badge pill reusing green family (colors.green/lightGreen/greenBorder) for Open and muted family (colors.muted/border) for Resolved — light/dark handled automatically via ThemeProvider; typography.textStyles for title, muted secondary styles for location/time; props `{ ticket: Ticket; role: Role; onResolve?: (id: string) => void }` (onResolve consumed in US3); createStyles(theme) factory convention
- [X] T011 [US1] Create client/src/features/tickets/components/TicketsScreen/TicketsScreen.styles.ts + TicketsScreen/TicketsScreen.tsx (make T009 pass): compose existing AppHeader (`activeTab="tickets"`, onSelectTab → router.push '/menu' | '/orders'), sticky CategoryFilterBar over TICKET_CATEGORIES, ScrollView content with category heading section (emoji + label like MenuScreen), memoized `ticketsForCategory` list of TicketCard, EmptyCategoryState reuse when a category has no tickets, BottomTabBar when isCompact, Pressable floating "+" (fab styling pattern copied from MenuScreen.styles — accent background, radius.button) rendered ONLY when role === 'user'; props `{ role: Role; isCompact: boolean }`
- [X] T012 [US1] Rewrite client/app/tickets.tsx as a thin role-gated route rendering TicketsScreen, mirroring client/app/menu.tsx exactly: session guard (`isRole(session.role)` else Redirect "/sign-in"), `isCompact={width <= dimensions.mobileMaxWidth}`, `?role=` param self-correction redirect; remove StubScreen usage; route contains zero business logic

**Checkpoint**: User Story 1 independently functional — themed screen live for both roles; validate before continuing

---

## Phase 4: User Story 2 — User Reports an Issue via Modal (Priority: P2)

**Goal**: Users open "+" → form dialog (Title/Location/Category) with validation; valid submit creates an Open "Just now" ticket under the selected category

**Independent Test**: As user tap "+" → dialog over dimmed backdrop; Submit with empty/whitespace fields keeps dialog open with errors and creates nothing; valid submit closes dialog, resets form, prepends Open ticket visible under its category tab

### Tests for User Story 2 ⚠️ (write FIRST, confirm RED)

- [X] T013 [P] [US2] Write FAILING tests in client/src/features/tickets/services/reportIssueValidation.test.ts: `validateReportIssue({title, location})` returns error keyed map — blank title → titleRequired message key; whitespace-only location ("   ") → locationRequired; both blank → both errors; valid trimmed input → empty error map; mirrors itemFormValidation error-map shape
- [X] T014 [P] [US2] Write FAILING tests in client/src/features/tickets/components/ReportIssueModal/ReportIssueModal.test.tsx: renders inside dimmed sheet (BottomSheet present) with heading strings.tickets.reportTitle; Title/Location inputs show exact placeholders; category select defaults to Electrician and lists all four options; Submit with invalid fields keeps modal open, shows error texts at testIDs `report-error-title`/`report-error-location`, and never calls onSubmit; typing clears that field's error; valid submit calls `onSubmit({title: trimmed, location: trimmed, category})`; Cancel and scrim press call onClose; fields reset to defaults when reopened; testIDs per specs/007-role-based-tickets-screen/contracts/ui-contracts.md

### Implementation for User Story 2

- [X] T015 [US2] Implement client/src/features/tickets/services/reportIssueValidation.ts (make T013 pass): pure function returning `{ title?: string; location?: string }` with messages read from strings.tickets; trim-based emptiness checks; category always valid (fixed default)
- [X] T016 [US2] Create client/src/features/tickets/components/ReportIssueModal/ReportIssueModal.styles.ts + ReportIssueModal/ReportIssueModal.tsx (make T014 pass): wrap existing BottomSheet; inner ScrollView keyboardShouldPersistTaps="handled"; replicate ItemFormModal FormField row pattern (label, TextInput with placeholderTextColor=theme.colors.muted, inputError border) and its select-trigger/options markup (Pressable trigger + Feather chevron-up/down + check icon in theme.colors.accent); actions row with Cancel (secondary/neutral styling) + Submit (primary accent styling) mirroring ItemFormModal buttons; local state `{title, location, category='electrician'}`, reset-on-open effect, submitting latch against double-taps; props `{ visible: boolean; onClose: () => void; onSubmit: (draft: {title: string; location: string; category: TicketCategoryId}) => void }`
- [X] T017 [US2] Wire reporting into client/src/features/tickets/components/TicketsScreen/TicketsScreen.tsx: fab press opens ReportIssueModal; onSubmit calls context `reportTicket` (which prepends the Open ticket) then closes modal; extend TicketsScreen.test.tsx with the end-to-end flow (tap + → fill → submit → new card at top of its category tab; cancel flow leaves list unchanged) — keep modal state local to the screen

**Checkpoint**: Stories 1 AND 2 work independently — full report flow live for users

---

## Phase 5: User Story 3 — Chef Reviews and Resolves Reported Tickets (Priority: P3)

**Goal**: Chefs see status per ticket and flip Open → Resolved via "Mark as Resolved"; users never see resolve actions

**Independent Test**: As chef filter categories, verify badges; tap Mark as Resolved on an Open card → status becomes Resolved with muted styling and the action disappears; resolved cards offer no further action; user sessions show no resolve affordance

### Tests for User Story 3 ⚠️ (write FIRST, confirm RED)

- [X] T018 [US3] Extend client/src/features/tickets/components/TicketCard/TicketCard.test.tsx (RED): chef + Open ticket → resolve pill visible with accessibilityLabel from strings.tickets.markResolved and testID `resolve-${id}`; pressing calls `onResolve(ticket.id)` exactly once; chef + Resolved ticket → no resolve pill; user + Open ticket → no resolve pill
- [X] T019 [P] [US3] Extend client/src/features/tickets/components/TicketsScreen/TicketsScreen.test.tsx (RED): chef tapping a card's resolve control removes Open badge styling and shows Resolved badge for that ticket only (shared collection updated via wrapped provider); other cards untouched

### Implementation for User Story 3

- [X] T020 [US3] Add chef-only resolve action to client/src/features/tickets/components/TicketCard/TicketCard.tsx + .styles.ts (make T018 pass): footer action pill copying MenuItemCard chef actionPill pattern (Feather check-circle icon + label strings.tickets.markResolved, theme.colors.accent/green family), rendered iff `role === 'chef' && ticket.status === 'Open'`
- [X] T021 [US3] Connect resolution in client/src/features/tickets/components/TicketsScreen/TicketsScreen.tsx: pass `onResolve={(id) => resolveTicket(id)}` from TicketsDataContext into each TicketCard (make T019 pass)

**Checkpoint**: All three user stories independently functional — full lifecycle works

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Gates, reuse audit, manual validation

- [X] T022 [P] Reuse-only styling audit: grep all files under client/src/features/tickets/ plus client/app/tickets.tsx for hex literals (#…), new font family strings, and numeric spacing/radius constants not sourced from theme exports; fix any violation by importing theme values; confirm package.json files gained zero new dependencies (spec FR-003/FR-015)
- [X] T023 Run full quality gates from repo root and fix any failure caused by this feature: `npm run test:client` && `npm run typecheck` && `npm run typecheck:server` && `npm run lint:client` && `npm run format:check:client`
- [ ] T024 ⏳ REMAINING (manual, on-device): Execute manual validation per specs/007-role-based-tickets-screen/quickstart.md: all 4 scenario groups on Web desktop (>900px) + compact viewport + Android emulator, including dark-mode re-theme, keyboard-not-covering-modal check, and regression sweep (Menu cart/chef flows, Orders, sign-out → /tickets redirect to sign-in)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: T001 blocks nothing structurally but all UI reads its keys — do first
- **Foundational (Phase 2)**: T002 → (T003, T004 in parallel) → T005 → T006 → T007; BLOCKS all stories
- **US1 (Phase 3)**: requires Phase 2; T008 ∥ T009 (tests) → T010 → T011 → T012
- **US2 (Phase 4)**: requires Phase 3 screen (fab/modal host); T013 ∥ T014 → T015 → T016 → T017
- **US3 (Phase 5)**: requires Phase 3 card/screen; T018 → T020; T019 → T021 (T018/T019 pair may proceed in parallel)
- **Polish (Phase 6)**: after all stories

### User Story Dependencies

- **US1**: standalone after foundation (renders seeded data only)
- **US2**: builds on US1's screen/fab; independent of US3
- **US3**: builds on US1's card/screen; independent of US2 (resolves seeded tickets)

### Parallel Opportunities

- T008 ∥ T009 (different test files, same story contract)
- T013 ∥ T014; T018 ∥ T019
- T004 ∥ T003 within Phase 2 (both only need T002 types)
- With multiple implementers after Phase 2: A → US2, B → US3 while C finishes US1 polish (US2/US3 touch separate files except TicketsScreen wiring tasks T017/T021 — coordinate those)

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. T001 → Phase 2 foundation (T002–T007)
2. Phase 3 (T008–T012) → **STOP: themed screen live for both roles** — already eliminates the plain-stub complaint
3. Validate with quickstart Scenario 1

### Incremental Delivery

- +US2 (Phase 4): users can report → demo value complete for requesters
- +US3 (Phase 5): full lifecycle report → resolve
- Phase 6 gates → done

### Notes

- Every test task: run `npm run test:client -- <path>` and CONFIRM failure reason before implementing (constitution X)
- Commit per logical group using project convention, e.g., "Implemented tickets data layer", "Implemented themed tickets screen"
- Never modify files under client/src/features/menu/** (import-only reuse), server/**, or auth/**
