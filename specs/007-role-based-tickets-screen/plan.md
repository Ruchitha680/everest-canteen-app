# Implementation Plan: Role-Based Tickets Screen with Issue Reporting

**Branch**: `007-role-based-tickets-screen` | **Date**: 2026-08-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/007-role-based-tickets-screen/spec.md`

## Summary

Replace the stub Tickets route (renders `StubScreen` "Tickets are on the way." —
the plain screen users see) with a fully themed, role-aware Tickets screen.
Users view tickets by category and report issues via a form dialog (Title,
Location, Category); chefs view reported tickets with status badges and mark
Open tickets Resolved. State is session-local: one shared ticket collection in
a new `TicketsDataContext` (mirrors `MenuDataProvider`), mounted in root
layout. No backend. All visuals come from the existing theme
(`client/src/theme/`) and existing components (`AppHeader`, `BottomTabBar`,
`CategoryFilterBar`, `BottomSheet`, card/badge/fab patterns) — zero new design
tokens or dependencies.

## Technical Context

**Language/Version**: TypeScript 5.x strict; React 19 / React Native 0.86; Node >= 22

**Primary Dependencies**: Expo SDK 57 + expo-router, react-native-web, @expo-google-fonts/poppins + playfair-display (loaded in root layout), @expo/vector-icons (Feather/MaterialIcons already used), react-native-safe-area-context. **No new dependencies.**

**Storage**: N/A — session-local in-memory state (`TicketsDataContext` in root layout, same lifetime as `MenuDataProvider`). No Firebase/API calls for this feature.

**Testing**: Jest (`npm run test:client`); behavior tests colocated as `*.test.tsx`; TDD mandatory (constitution X).

**Target Platform**: Android + Web only (constitution II). Responsive compact/desktop split via existing `isCompact = width <= dimensions.mobileMaxWidth` pattern.

**Project Type**: Expo mobile+web app (workspace `client/`); server untouched.

**Performance Goals**: Local-data rendering only; category filtering via memoized pure helper (`ticketsForCategory`), same shape as `itemsForCategory`.

**Constraints**: Reuse-only styling (spec FR-003/FR-014): every color/font/spacing/radius value from `theme.colors|fonts|typography|spacing|radius|dimensions`; no new token files; no hardcoded hex; no third-party modal/dropdown/form/icon packages. Menu/auth behavior unchanged (FR-017).

**Scale/Scope**: One route rewrite (`app/tickets.tsx`), one new feature module tree under `client/src/features/tickets/` (~3 components + context/service/types/data), additions to `strings.json`.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Principle | Status | Evidence |
|---|-----------|--------|----------|
| I | Client/Server separation | PASS | No server changes; local state only |
| II | Android + Web only | PASS | No `.ios.tsx`; responsive via existing `isCompact` pattern |
| III | Expo Router thin routes | PASS | `app/tickets.tsx` = role-gate + delegation (mirrors `app/menu.tsx`) |
| IV | Feature-based architecture | PASS | New capability folder `features/tickets/`; shared shell components imported, not duplicated |
| V | Component structure & reuse | PASS* | New components follow `Name.tsx + Name.styles.ts + Name.test.tsx`; no barrels. *Deviation tracked below re: cross-feature import vs promotion to `src/components/` |
| VI | TypeScript strictness | PASS | Types in `features/tickets/types.ts`; reuse `Role`; no `any` |
| VII | Centralized strings | PASS | New copy centralized in `strings.json` under `tickets` key |
| VIII | Styling/theming | PASS | `createStyles(theme)` factories; theme values only; light/dark free via `ThemeProvider` |
| IX | Backend architecture | N/A | Server untouched |
| X–XI | TDD & testing standards | PASS | Tests first; behavior-focused; colocated |
| XII | Code quality | PASS | No new deps; small focused components |
| XIII | Security | PASS | No credentials |

**Gate result**: PASS — one deviation tracked in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/007-role-based-tickets-screen/
├── plan.md              # This file
├── research.md          # Phase 0 output — decisions & rationale
├── data-model.md        # Phase 1 output — Ticket entity, categories, transitions
├── quickstart.md        # Phase 1 output — runnable validation scenarios
├── contracts/
│   └── ui-contracts.md  # Phase 1 output — component/context/route contracts
└── tasks.md             # Phase 2 output (/speckit.tasks — NOT created here)
```

### Source Code (repository root)

```text
client/
├── app/
│   └── tickets.tsx                      # REWRITE: role-gated thin route → TicketsScreen
└── src/
    ├── constants/
    │   └── strings.json                 # ADD "tickets" section
    └── features/
        ├── tickets/                     # NEW FEATURE
        │   ├── types.ts                 # Ticket, TicketStatus, TicketCategory, TICKET_CATEGORIES
        │   ├── data/
        │   │   └── ticketData.ts        # INITIAL_TICKETS seed data
        │   ├── services/
        │   │   ├── ticketService.ts     # ticketsForCategory/createTicket/resolveTicket (+ tests)
        │   │   └── reportIssueValidation.ts  # validateReportIssue (+ tests)
        │   ├── context/
        │   │   └── TicketsDataContext.tsx     # shared collection: reportTicket/resolveTicket (+ tests)
        │   └── components/
        │       ├── TicketsScreen/       # .tsx + .styles.ts + .test.tsx — screen assembly
        │       ├── TicketCard/          # .tsx + .styles.ts + .test.tsx — card + status badge + resolve pill
        │       └── ReportIssueModal/    # .tsx + .styles.ts + .test.tsx — form dialog on BottomSheet
        └── menu/components/             # REUSED UNCHANGED (imported by tickets):
            ├── AppHeader/               # greeting + desktop nav pills (activeTab="tickets")
            ├── BottomTabBar/            # compact nav (activeTab="tickets")
            ├── CategoryFilterBar/       # category pills (accepts {id,label,emoji}[])
            ├── BottomSheet/             # the project's modal container (scrim + sheet)
            └── EmptyCategoryState/      # empty-list presentation
```

**Structure Decision**: New business capability folder `client/src/features/tickets/`
per constitution IV; genuinely-shared shell components stay in `features/menu/`
and are imported cross-feature (no file moves — constitution XII). Route stays
thin per constitution III. Root layout gains `<TicketsDataProvider>` alongside
`MenuDataProvider`.

## Complexity Tracking

> Fill ONLY if Constitution Check has violations that must be justified.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Cross-feature imports of `AppHeader`, `BottomTabBar`, `BottomSheet`, `CategoryFilterBar` from `features/menu` into `features/tickets` (constitution V prefers promotion to global when reused across features) | These components are now genuinely reused by two features; promoting them means moving files, which constitution XII/scope rules prohibit as unnecessary refactoring inside a feature branch | Moving them to `client/src/components/` touches menu imports/tests with zero user-visible value now; promotion can be a dedicated refactor later. Duplicating components instead of importing would violate V directly |
