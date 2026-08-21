# Feature Specification: Client & Server Project Scaffold

**Feature Branch**: `002-client-server-scaffold`

**Created**: 2026-08-21

**Status**: Draft

**Input**: User description: "Setup the client for React Native + Expo targeting web and Android, and the server in a separate folder following Firebase Cloud Functions, adhering to the constitution's src folder structure — starting from branch creation through basic folder setup."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Separated application skeleton on a feature branch (Priority: P1)

A developer opening the repository finds two strictly separated applications: all frontend
code under `client/` and all backend code under `server/`. The work exists on a new feature
branch created from the current development branch, so mainline history stays clean.

**Why this priority**: Client/server separation is Core Principle I of the project
constitution; every future feature depends on this skeleton existing first.

**Independent Test**: Can be fully tested by cloning the feature branch, listing repository
contents, and verifying no frontend code exists outside `client/`, no backend code outside
`server/`, and that the branch was created from the development branch.

**Acceptance Scenarios**:

1. **Given** a fresh clone of the feature branch, **When** the developer lists the repository contents, **Then** `client/` and `server/` exist as top-level folders with no cross-contamination (no UI code in `server/`, no server-only logic or secrets in `client/`).
2. **Given** the feature branch, **When** its git history is inspected, **Then** it branches from the current development branch and contains only scaffold-related commits with clear messages.
3. **Given** any created directory, **When** it is checked against the constitution's documented responsibilities (Principles III–V, IX), **Then** each directory maps to exactly one documented responsibility and none exist "for consistency alone".

---

### User Story 2 - Runnable client shell on Android and Web (Priority: P1)

A developer launches the client application shell from the `client/` folder and sees a
minimal working screen both in an Android environment and in a desktop web browser — from
the same single application codebase.

**Why this priority**: A runnable shell proves the client toolchain works for both supported
platforms before any feature development begins; without it nothing else can be verified.

**Independent Test**: Can be fully tested by starting the client app locally and confirming
the shell renders on Android and Web using only commands documented in the README.

**Acceptance Scenarios**:

1. **Given** the documented start command is run from `client/`, **When** the app loads in a web browser, **Then** the shell screen renders responsively with no errors.
2. **Given** an Android device or emulator, **When** the documented run command is used, **Then** the same single app renders natively with no errors.
3. **Given** the repository tree, **When** searched for iOS-specific artifacts, **Then** zero iOS-specific files, configurations, tests, or documentation are found.
4. **Given** the route definitions folder (`client/app/`), **When** its files are inspected, **Then** they contain only routing/layout composition and delegate everything else to `client/src/`.

---

### User Story 3 - Runnable backend slice with layered request flow (Priority: P1)

A developer starts the backend application locally and calls a status endpoint. The request
travels through the full layered path (route definition → controller → service) and returns
a successful structured response. The backend entry point is suitable for hosted function
deployment.

**Why this priority**: Proves the layered architecture (Principle IX) end-to-end and gives
every future endpoint a working template to copy.

**Independent Test**: Can be fully tested by starting the server locally, issuing one HTTP
request to the status endpoint, and receiving a successful response.

**Acceptance Scenarios**:

1. **Given** the documented server start command is run, **When** the service finishes starting, **Then** it listens locally without errors.
2. **Given** the running server, **When** the status endpoint is called, **Then** it returns a successful structured response produced by code traversing route → controller → service layers.
3. **Given** the server source tree, **When** inspected against Principle IX, **Then** routes, controllers, services, middleware, models, types, config, utils, and the app assembly each live in their designated location under `server/src/`.
4. **Given** the backend source, **When** inspected for credentials, **Then** no secrets are committed and configuration is supplied via environment variables.

---

### User Story 4 - One-command quality gates for both sides (Priority: P2)

A developer runs type checking, linting, format checking, and unit tests independently for
client and server using scripts at the repository root, and every command passes. The
existing CI pipeline runs green on the setup pull request.

**Why this priority**: Quality gates enforce constitution compliance automatically; they are
required by the Definition of Done but depend on the skeleton (Stories 1–3) existing first.

**Independent Test**: Can be fully tested by executing each root quality script and the CI
pipeline and confirming zero failures.

**Acceptance Scenarios**:

1. **Given** the repository root, **When** each client quality script is executed, **Then** type check, lint, format check, and unit tests all pass.
2. **Given** the repository root, **When** each server quality script is executed, **Then** type check, lint, format check, and unit tests all pass — including a server type-check command (currently absent) matching what CI invokes.
3. **Given** the setup pull request, **When** the existing CI workflow runs, **Then** both client and server check jobs pass.
4. **Given** the vertical slices built in Stories 2–3, **When** their test suites are examined, **Then** behavior-focused tests were written before implementation (RED → GREEN → REFACTOR).

### Edge Cases

- What happens when someone attempts to run the client on iOS? The platform is explicitly out of scope; the project provides no iOS artifacts and does not pretend to support it.
- What happens when a quality gate fails? The failing command exits non-zero and CI blocks the merge until fixed.
- What happens when required environment variables are absent? The server fails fast at startup with a clear message naming the missing configuration.
- What happens when a route other than defined ones is requested? The caller receives a structured error response rather than an unhandled crash.
- What happens when a directory would be created with no real content? It must not be created; directories appear only when something real lives in them.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The repository MUST organize all frontend code under `client/` and all backend code under `server/`, with strictly disjoint responsibilities per Constitution Principle I (no server secrets/logic in the client; no UI/navigation in the server).
- **FR-002**: The client MUST support Android and Web only; it MUST NOT contain any iOS-specific files, styles, configuration, tests, or documentation.
- **FR-003**: The Web experience MUST be delivered through the same single client application; a separate web application MUST NOT be created.
- **FR-004**: Route definitions MUST live exclusively under `client/app/` and stay lightweight (routing/layout composition only); business logic, API services, reusable components, shared types, and database access MUST NOT appear there.
- **FR-005**: Client business capability code MUST live under `client/src/features/<feature>/`; global shared UI under `client/src/components/`; shared hooks under `client/src/hooks/`; infrastructure services under `client/src/services/`; shared types under `client/src/types/`.
- **FR-006**: Repeated user-facing strings MUST be centralized in `client/src/constants/strings.json` and consumed from there.
- **FR-007**: Shared theme values (colors, spacing, typography) MUST live under `client/src/theme/` and MUST NOT be duplicated elsewhere.
- **FR-008**: Every reusable component MUST follow the `ComponentName.tsx` + `ComponentName.styles.ts` + `ComponentName.test.tsx` layout with styles and tests beside the component; barrel `index.ts` files MUST NOT be created unless technically justified.
- **FR-009**: The server MUST implement the layered structure under `server/src/`: `routes/`, `controllers/`, `services/`, `middleware/`, `models/`, `types/`, `config/`, `utils/`, plus the app assembly module, per Constitution Principle IX.
- **FR-010**: The server MUST expose at least one working endpoint whose request flows through route → controller → service, proving the layers are wired end-to-end.
- **FR-011**: The server MUST provide an entry point suitable for deployment as hosted cloud functions, keeping application assembly separate from runtime startup.
- **FR-012**: Repository-root scripts MUST run type checking, linting, format checking, and unit tests independently for client and server; a server type-check command compatible with the existing CI invocation MUST be added.
- **FR-013**: All work MUST occur on a new feature branch created from the current development branch, with commits following the project commit convention (e.g., "Implemented …").
- **FR-014**: No passwords, API keys, service-account files, payment/webhook secrets, or production credentials MAY be committed anywhere; configuration MUST use environment variables with documented placeholders.
- **FR-015**: Directories MUST be created only when they contain real initial content; empty convention-only folders (including empty feature subfolders such as `hooks/`, `services/`, `utils/`) are prohibited.
- **FR-016**: Both applications MUST use strict TypeScript with no unchecked JavaScript; `any` types and unnecessary assertions are prohibited.
- **FR-017**: Tests for the client and server vertical slices MUST be written before their implementation (TDD: RED → GREEN → REFACTOR).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A fresh contributor can launch both applications locally within 10 minutes using only the README instructions.
- **SC-002**: The status endpoint returns a successful response in under 1 second on a local machine.
- **SC-003**: 100% of root-level quality scripts pass on the setup branch (type check, lint, format, tests × client and server).
- **SC-004**: The existing CI pipeline completes green on the setup pull request.
- **SC-005**: Zero iOS-specific artifacts and zero committed secrets are found by inspection of the full change diff.
- **SC-006**: 100% of created directories trace to a constitution-documented responsibility, with zero empty convention-only folders.

## Assumptions

- Branch base is the current development branch (`dev`); the exact branch name follows the repository's existing `feature/*` convention and is finalized when work begins.
- Dependencies and tooling remain managed at the repository root (single install), consistent with the current CI design; subfolder manifests are added later only if a tool genuinely requires them.
- This work delivers structure and minimal runnable shells only — no business features (auth, menu, cart, orders, payments, admin) are implemented here.
- Cloud project provisioning and deployment targets come later; the scaffold uses local defaults and environment placeholders.
- Existing Firebase integration, API behavior, navigation behavior, colors/branding, and infrastructure are unchanged; the repository currently contains only scaffolding/spec material, which this feature builds upon.
