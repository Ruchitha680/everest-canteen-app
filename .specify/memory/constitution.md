<!--
Sync Impact Report
==================
Version change: (unratified template) → 1.0.0
Modified principles: none (initial ratification; all placeholders replaced)
Added sections:
  - Core Principles I–XIII (Client/Server Separation; Platform Scope; Expo Router;
    Feature-Based Architecture; Component Structure; TypeScript & Types;
    Centralized Strings; Styling & Responsive Web; Backend Layered Architecture;
    TDD; Testing Standards; Code Quality; Security)
  - Development Workflow & Quality Gates (Spec Kit workflow, commit standard,
    Definition of Done)
  - Scope Boundaries & Acceptance Criteria
  - Governance
Removed sections: none (template comment placeholders consumed)
Follow-up TODOs: none
-->

# E-Canteen Constitution

This constitution establishes the permanent engineering principles for the E-Canteen
application. It applies to all feature work, bug fixes, refactoring, and reviews.

**Current repository state**: the codebase currently contains only Spec Kit
scaffolding. The `client/` and `server/` applications described below are the
canonical target architecture; when they are created, they MUST conform to this
document from the first commit.

Target stack:

- **Frontend (`client/`)**: React Native + Expo + React Native Web + TypeScript.
  Supported platforms: **Android and Web only**.
- **Backend (`server/`)**: Node.js + TypeScript + Express.

## Core Principles

### I. Client/Server Separation

The client and server have strictly disjoint responsibilities.

The client MUST NOT contain: server secrets, database credentials, Firebase
service-account credentials, payment secrets, webhook secrets, or server-only
business logic.

The server MUST NOT contain: React Native UI, Expo UI components, client
navigation, or client-only presentation logic.

Expected communication flow:

```
Client → API request → Express Server → Controller → Service → Database / External Service
```

Rationale: separation keeps secrets server-side, enables independent testing of
each side, and prevents UI concerns from leaking into business logic.

### II. Platform Scope: Android + Web Only

Supported platforms are Android and Web. iOS is explicitly out of scope.

Rules:

- MUST NOT add `.ios.tsx` files, iOS-specific styles, configuration, deployment
  settings, tests, or documentation.
- The Web experience MUST be delivered through React Native Web via Expo.
- MUST NOT create a separate web application (`client-web/`, `react-web/`,
  `web-app/`, or similar).
- MUST NOT use React Native WebView as the primary Web application architecture.
  WebView is permitted only for embedding a specific external webpage or
  third-party integration that genuinely requires it.
- Platform-specific files (e.g., `Component.android.tsx`, `Component.web.tsx`)
  MUST be created only when Android and Web genuinely require different behavior.

### III. Expo Router and the client/app/ Directory

Navigation uses Expo Router (already part of the approved architecture). The
`client/app/` directory exists exclusively for route definitions, layouts, route
groups, navigation composition, and deep-link route structure.

`client/app/` MUST NOT contain: business logic, API services, Firebase services,
reusable components, feature-specific hooks, feature-specific utilities, shared
types, or database logic. Route files MUST stay lightweight and delegate to
features:

```
app/(user)/orders.tsx → features/orders/ → OrdersScreen → components/hooks/services
```

Mental model: `app/` answers "where does the user go?"; `src/features/` answers
"what does the application do?"

### IV. Feature-Based Frontend Architecture

Business capability code lives in features under `client/src/features/`
(e.g., `auth`, `menu`, `cart`, `orders`, `payments`, `profile`,
`notifications`, `admin`). Each feature owns its components, hooks, services,
utils, types, and constants specific to that capability.

Placement rules:

- Feature-specific components, hooks, services, and types stay inside their
  feature. They move to global locations only when genuinely shared by multiple
  features.
- Global reusable components live in `client/src/components/`.
- Global hooks live in `client/src/hooks/` (e.g., `useResponsive.ts`,
  `useDebounce.ts`).
- Global infrastructure services live in `client/src/services/` (e.g., `api/`,
  `firebase/`). Features MUST NOT duplicate Firebase/API initialization.
- Data access follows the preferred flow:
  Component → Hook → Feature Service → API Service → Server. API calls MUST NOT
  appear directly inside UI components.
- Feature folders MUST be created only when actually required. Empty `hooks/`,
  `services/`, or `utils/` folders MUST NOT be created for consistency alone.

### V. Component Structure and Reuse

Reusable components follow this exact layout:

```
ComponentName/
├── ComponentName.tsx        # UI implementation
├── ComponentName.styles.ts  # component-specific styles
└── ComponentName.test.tsx   # behavior tests
```

Rules:

- Styles live in `.styles.ts`; tests live in `.test.tsx`; both sit beside the
  component.
- `index.ts` barrel files MUST NOT be created for components (or any folder)
  unless there is a genuine technical requirement. Imports stay explicit.
- Existing components MUST be reused before creating new ones; duplicating
  similar components is prohibited.
- Feature-specific components remain inside their feature
  (`features/<feature>/components/`) and MUST NOT be promoted to
  `client/src/components/` unless reused across features.

### VI. TypeScript Strictness and Type Management

TypeScript is used strictly on both client and server.

Rules:

- Avoid `any`; avoid unnecessary type assertions; avoid large inline object
  types.
- Global/shared client types live in `client/src/types/`; feature-specific
  types live in `features/<feature>/types.ts`; server shared types live in
  `server/src/types/`.
- Types and interfaces MUST NOT be duplicated. Existing types MUST be reused.
- Client/server type duplication MUST NOT happen automatically. If API
  contracts need sharing, evaluate a shared contract approach before
  duplicating types.

### VII. Centralized User-Facing Strings

Repeated user-facing strings MUST be centralized in
`client/src/constants/strings.json` (or the existing localization system if one
is present — inspect and reuse before creating a duplicate system).

Rules:

- Components consume centralized values; changing a value in `strings.json`
  automatically reflects everywhere it is used.
- `strings.json` MUST NOT hold dynamic values, secrets, environment
  configuration, or server-side configuration.

### VIII. Styling, Theming, and Responsive Web

Component-specific styles remain beside the component
(`ComponentName.styles.ts`). Shared theme values (colors, spacing, typography)
live under `client/src/theme/`.

Rules:

- Colors, spacing, and typography MUST NOT be duplicated; reuse theme values.
- Web layouts MUST remain responsive within the single Expo app.
- Platform-specific styles only when genuinely necessary.
- Existing colors and branding MUST NOT be changed by unrelated work.

### IX. Backend Layered Architecture

The server uses Node.js + TypeScript + Express with this structure:

```
server/src/
├── controllers/   # HTTP request/response handling; call services
├── routes/        # endpoint definitions only; no complex business logic
├── services/      # business logic; external integrations
├── middleware/    # authentication, authorization, validation, error handling
├── models/        # database-related models
├── types/         # shared backend types
├── config/        # environment/configuration handling
├── utils/         # shared backend utilities
└── app.ts         # creates Express app, registers middleware/routes/errors
```

Server startup remains separate from app configuration where appropriate.
Existing API behavior, authentication, payment functionality, and Firebase
integration MUST NOT be changed by structural work.

### X. Test-Driven Development (NON-NEGOTIABLE)

TDD is mandatory for new functionality and bug fixes where practical, following
RED → GREEN → REFACTOR:

1. **RED**: write the test first; confirm it fails for the expected reason and
   describes the required behavior.
2. **GREEN**: implement the minimum code necessary to pass; do not
   over-engineer.
3. **REFACTOR**: improve structure/readability/duplication while keeping all
   tests passing.

For bug fixes: reproduce the bug with a test, confirm failure, fix, confirm
pass, then run related regression tests. Implementing first and writing tests
afterward is prohibited unless there is a valid technical reason.

### XI. Testing Standards

Tests focus on behavior rather than implementation details and cover happy
paths, error paths, edge cases, user interactions, validation, and business
rules.

Placement:

- Reusable component tests sit beside the component (`*.test.tsx`).
- Feature-level tests remain within the feature (e.g.,
  `features/orders/orderService.test.ts`).
- Backend tests follow the existing server testing conventions.

Meaningless tests written only to inflate coverage are prohibited.

### XII. Code Quality and Simplicity

All code MUST follow: small focused components; single responsibility; clear
naming; clear separation of concerns; no unnecessary duplication, abstraction,
or dependencies; no unused code or imports; adherence to existing lint and
formatting configuration; preference for existing utilities/components before
creating new ones. Unrelated refactoring is prohibited.

### XIII. Security

Never commit passwords, API keys, Firebase service-account JSON, payment
secrets, webhook secrets, private keys, or production credentials. Use
environment variables. Never expose server-only secrets to the client.

## Development Workflow & Quality Gates

### Spec Kit Workflow

Feature work follows the project's Spec Kit workflow in order:

1. `/speckit.constitution` — permanent engineering principles (this document).
2. `/speckit.specify` — feature requirements.
3. `/speckit.clarify` — resolve ambiguity.
4. `/speckit.plan` — technical implementation approach.
5. `/speckit.tasks` — break implementation into tasks.
6. `/speckit.implement` — implement approved tasks.

Feature-specific requirements MUST NOT be added to the constitution. Before
using Spec Kit commands, verify installed/version-specific syntax against
`.opencode/commands/speckit.*.md`.

### Commit Message Standard

Every completed feature or meaningful change gets a clear, short commit message
describing what was implemented or changed, with consistent wording. Vague
messages ("changes", "updates", "fix stuff", "done") are prohibited.

Formats:

- Features: `Implemented <feature name>` (e.g., "Implemented order
  cancellation")
- Fixes: `Fixed <issue>` (e.g., "Fixed login validation")
- Refactoring: `Refactored <scope>` (e.g., "Refactored reusable button
  component")

### Definition of Done

A feature is complete only when ALL of the following hold:

- Requirements understood; Spec Kit specification completed where applicable;
  clarifications resolved; technical plan and tasks defined.
- Tests written before implementation where TDD applies; tests initially failed
  for the expected behavior; implementation makes them pass; refactoring done
  where necessary.
- Relevant tests, TypeScript checks, and lint pass.
- Existing functionality is not unintentionally affected.
- Android and Web behavior verified where applicable.
- No unnecessary files or dependencies introduced; code follows the project
  folder structure.
- Commit message follows the project convention.

## Scope Boundaries & Acceptance Criteria

### Explicitly Out of Scope

iOS support and iOS-specific development; separate React Web application;
WebView-based Web application; rewriting the existing application; changing
Firebase integration, authentication, existing API behavior, database
structure, payment integration, navigation behavior, existing screens/colors/
branding/user flows; replacing React Native, Expo, Node.js, or Express;
introducing new state-management or UI libraries; implementing new business
features as part of constitution work; changing production infrastructure;
moving files unnecessarily.

### Acceptance Criteria

Constitution compliance is verified by:

1. This constitution exists and is kept current.
2. Client/server responsibilities clearly separated (Principle I).
3. Client stack is React Native + Expo + React Native Web + TypeScript;
   platforms are Android + Web; iOS excluded (Principle II).
4. Expo Router documented; `client/app/` is routing/layout only; business logic
   under `client/src/` (Principles III–IV).
5. Components follow the `Component.tsx` / `Component.styles.ts` /
   `Component.test.tsx` convention with no unnecessary `index.ts` (Principle V).
6. Shared types centralized; feature types local; repeated UI strings
   centralized and single-sourced (Principles VI–VII).
7. Backend uses Node.js + TypeScript + Express with routes/controllers/
   services/middleware separation (Principle IX).
8. Client never contains server secrets (Principles I, XIII).
9. TDD required; RED → GREEN → REFACTOR followed; regression tests for bug
   fixes where practical; behavior-focused tests (Principles X–XI).
10. No unnecessary dependencies; no unrelated refactoring; existing Firebase/
    API/auth/navigation/payment behavior unchanged.
11. Spec Kit workflow and commit message standards documented and followed.
12. Lint passes; TypeScript checks pass; tests pass; Android and Web remain
    supported; no iOS-specific implementation introduced.

## Governance

- This constitution supersedes all other development practices and ad-hoc
  conventions for the E-Canteen project.
- **Amendments**: require a documented change, an updated Sync Impact Report,
  and a semantic version bump: MAJOR for incompatible governance/principle
  removals or redefinitions; MINOR for new principles or materially expanded
  guidance; PATCH for clarifications and non-semantic refinements.
- **Compliance review**: all PRs and reviews MUST verify compliance with these
  principles; complexity or deviations MUST be justified in the PR description.
- Runtime development guidance belongs in feature specs/plans, not here.

**Version**: 1.0.0 | **Ratified**: 2026-08-21 | **Last Amended**: 2026-08-21
