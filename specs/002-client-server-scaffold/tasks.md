# Tasks: Client & Server Project Scaffold

**Input**: Design documents from `/specs/002-client-server-scaffold/`

**Prerequisites**: plan.md ✅ | spec.md ✅ | research.md ✅ | data-model.md ✅ | contracts/ ✅ | quickstart.md ✅

**Tests**: INCLUDED — Constitution X mandates TDD (RED → GREEN → REFACTOR); spec FR-017 requires tests written before implementation. Every story phase starts with failing-test tasks.

**Organization**: Tasks grouped by user story for independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Owning user story from spec.md (US1–US4)
- Exact file paths included in every description

## Path Conventions

Two-application repository (per plan.md): client code under `client/`, server code under `server/`, shared tooling at repository root. All commands run from repo root unless noted.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Root tooling ready for BOTH applications before any story begins

- [x] T001 Create feature branch `feature/client-server-scaffold` from up-to-date `dev` (research.md D11; satisfies FR-013)
- [x] T002 [P] Update root `package.json`: add scripts `typecheck:server` (`tsc --noEmit -p server/tsconfig.json`) and `build:server` (`tsc -p server/tsconfig.json`); add dependencies express ^5, firebase-functions ^6, firebase-admin ^12 and devDependencies @types/express, @types/node, supertest, @types/supertest; run npm install (research.md D1/D10; fixes CI's missing script per FR-012)
- [x] T003 [P] Narrow root `tsconfig.json` to client scope: change include to `["client/**/*"]`, keep existing strict compilerOptions unchanged (research.md D8)
- [x] T004 [P] Create `server/tsconfig.json`: CommonJS modules, target ES2022, lib ES2022, types node+jest, outDir dist, rootDir src, strict true, esModuleInterop, skipLibCheck (research.md D8)
- [x] T005 Convert root `jest.config.js` to two-project config: project `client` (preset jest-expo, testEnvironment jsdom, roots `<rootDir>/client`) + project `server` (testEnvironment node, roots `<rootDir>/server`, same babel transform, no preset-specific RN mocks); extend collectCoverageFrom to also cover `server/src/**/*.{ts}` (research.md D6)
- [x] T006 [P] Update root `.gitignore` (add `dist/`, `.env`, `.env.*` except example, `coverage/`) and create `server/.env.example` with commented placeholder keys PORT and NODE_ENV only — no real values (FR-014, Constitution XIII)
- [x] T007 [P] Create root `firebase.json`: functions block with source `server`, runtime `nodejs22`, predeploy `npm run build:server` (research.md D5; supports FR-011; .firebaserc deliberately deferred)
- [x] T008 Verify baseline tooling: run `npm ci`, `npm run typecheck`, `npm run lint:client`, `npm run format:check:client`, `npm run test:client`, `npm run typecheck:server`, `npm run lint:server`, `npm run format:check:server`, `npm run test:server` — all must exit 0 on the still-empty trees (`--passWithNoTests` applies)

**Checkpoint**: All eight quality scripts exist and pass on empty trees; single lockfile installs everything.

---

## Phase 2: Foundational (Blocking Prerequisites)

**None required** — all shared infrastructure was completed in Phase 1 (single-lockfile dependency strategy means no per-story blocking foundation; research.md D1/D9).

---

## Phase 3: User Story 1 — Separated Application Skeleton (Priority: P1) 🎯

**Goal**: `client/` and `server/` exist as strictly separated top-level applications with their own project configuration, on the feature branch.

**Independent Test**: List the repo tree — frontend lives only under `client/`, backend only under `server/`; `cd client && npx expo --version` resolves the Expo project at `client/`; no secrets anywhere.

### Implementation for User Story 1

- [x] T010 [US1] Create minimal `client/package.json`: private true, name everest-canteen-client, main expo-router/entry, scripts start/android/web invoking local expo CLI — NO dependencies field (deps hoisted at root; research.md D2)
- [x] T011 [US1] Create `client/app.json`: name Everest Canteen, slug everest-canteen, platforms ["android","web"] ONLY (no ios key), web.bundler metro, android.package com.everestcanteen.app, newArchEnabled default (Constitution II; research.md D3)
- [x] T012 [P] [US1] Create `client/metro.config.js`: getDefaultConfig from expo/metro-config, watchFolders set to repo root, nodeModulesPaths including root node_modules (Expo monorepo pattern; research.md D2)
- [x] T013 [US1] Separation audit: inspect tree against Constitution I — zero UI/navigation files under `server/`, zero server-only logic/secrets under `client/`, no empty convention directories created anywhere; commit skeleton with message `Implemented client-server folder scaffold`

**Checkpoint**: Repository has two separated application roots; nothing runnable yet — that is Stories 2 and 3.

---

## Phase 4: User Story 2 — Runnable Client Shell, Android + Web (Priority: P1)

**Goal**: Single Expo app renders a themed shell screen on Web and Android, routes routing-only, strings/theme centralized.

**Independent Test**: From `client/`: `npx expo start --web` renders the greeting in browser; pressing `a` with an emulator running renders the same screen natively; `npm run test:client` passes.

### Tests for User Story 2 (write FIRST — must FAIL before implementation ⚠️)

- [x] T020 [US2] RED: create `client/src/components/Greeting/Greeting.test.tsx` — renders text from strings catalog home.greeting (not inline literals), applies theme background color, flex layout present for responsiveness; run jest-expo project and confirm failure for missing component (Constitution X)

### Implementation for User Story 2

- [x] T021 [P] [US2] Create `client/src/constants/strings.json` with app.title, home.greeting, home.subtitle exactly as specified in data-model.md §StringsCatalog (Constitution VII)
- [x] T022 [P] [US2] Create theme tokens `client/src/theme/colors.ts`, `client/src/theme/spacing.ts`, `client/src/theme/typography.ts` per data-model.md §ThemeTokens (Constitution VIII)
- [x] T023 [US2] GREEN: implement `client/src/components/Greeting/Greeting.tsx` + `Greeting.styles.ts` consuming strings.json values and theme tokens only (styles beside component, no barrel index.ts — Constitution V/VII/VIII); confirm T020 now passes
- [x] T024 [US2] Create `client/app/_layout.tsx`: Stack navigator + StatusBar only — no business logic/services/components (Constitution III)
- [x] T025 [US2] Create `client/app/index.tsx`: lightweight route delegating to `<Greeting/>` from src/components (Constitution III/IV flow: route → component)
- [x] T026 [US2] Platform verification: `npx expo start --web` renders responsive shell without errors; Android emulator render verified via press `a`; confirm zero iOS artifacts exist (quickstart.md steps 2–3)

**Checkpoint**: Client independently demonstrable on both supported platforms from the single codebase.

---

## Phase 5: User Story 3 — Runnable Backend Layered Slice (Priority: P1)

**Goal**: Express app under `server/src/` with full layered wiring serving GET /api/status plus JSON error envelopes; deployable entry point exported.

**Independent Test**: Build and start locally (`npm run build:server` then `node server/dist/local.js`), curl `/api/status` → 200 contract shape <1s; curl unknown route → 404 NOT_FOUND envelope; `npm run test:server` passes.

### Tests for User Story 3 (write FIRST — must FAIL before implementation ⚠️)

- [x] T030 [P] [US3] RED: create `server/src/services/statusService.test.ts` — returns object matching StatusResponse (status ok, service e-canteen-api, ISO timestamp, uptimeSeconds ≥ 0); confirm failure
- [x] T033 [P] [US3] RED: create `server/src/config/env.test.ts` — defaults port 3000/nodeEnv development; invalid explicit NODE_ENV aborts startup naming the variable; confirm failure
- [x] T035 [P] [US3] RED: create `server/src/middleware/errorHandler.test.ts` — unmatched request yields 404 envelope error.code NOT_FOUND; forced fault yields 500 INTERNAL with no stack leakage; confirm failure
- [x] T039 [US3] RED: create `server/src/app.test.ts` supertest contract test enforcing contracts/http-api.md — GET /api/status 200 exact shape + content-type json; unknown route 404 envelope; runs against createApp() and fails while app.ts is absent (Constitution XI behavior-focused)

### Implementation for User Story 3

- [x] T031 [P] [US3] Create `server/src/types/http.ts`: StatusResponse and ApiError interfaces exactly per data-model.md (Constitution VI centralization)
- [x] T032 [US3] GREEN: implement `server/src/services/statusService.ts` returning the StatusResponse payload; T030 passes
- [x] T034 [US3] GREEN: implement `server/src/config/env.ts` fail-fast loader per data-model.md §EnvironmentConfig; T033 passes
- [x] T036 [US3] GREEN: implement `server/src/middleware/errorHandler.ts` (404 catch-all + centralized error handler emitting ApiError envelopes, no stack leak) and `server/src/utils/responses.ts` ok/failure helpers; T035 passes
- [x] T037 [US3] Implement thin `server/src/controllers/statusController.ts`: delegates to statusService, replies via responses helper — zero business logic in controller (Constitution IX)
- [x] T038 [US3] Wire `server/src/routes/index.ts`: mount GET /api/status → statusController; endpoint definitions only (Constitution IX)
- [x] T040 [US3] GREEN: implement `server/src/app.ts` createApp() registering json parsing, routes, errorHandler; `server/src/local.ts` dev listener using env.port; `server/src/functions.ts` exporting Cloud Functions v2 `api = onRequest(...)` wrapping the app (research.md D4; FR-010/011); T039 passes
- [x] T041 [US3] Runtime verification: `npm run build:server && node server/dist/local.js`, curl /api/status (<1s) and unknown-route 404; restart with intentionally invalid env override and observe fail-fast naming the variable (quickstart.md step 4)

**Checkpoint**: Server independently demonstrable with every Constitution IX layer populated except models/ (deferred by design, D9).

---

## Phase 6: User Story 4 — One-Command Quality Gates + Green CI (Priority: P2)

**Goal**: Full gate matrix passes locally and existing CI runs green for both jobs.

**Independent Test**: Execute all eight root scripts → exit 0; open PR → CI workflow completes green.

### Implementation for User Story 4

- [x] T050 [US4] Run full matrix from repo root — typecheck, typecheck:server, lint:client, lint:server, format:check:client, format:check:server, test:client, test:server — fixing any fallout introduced by earlier phases (FR-012; SC-003)
- [x] T051 [P] [US4] Update `README.md`: Installation (single npm ci), Usage (cd client start commands for web/android; server build+run commands), Testing section (both jest projects), env var table pointing to server/.env.example, brief folder-structure overview mapping to constitution principles (supports SC-001 ten-minute onboarding)
- [ ] T052 [US4] Open pull request for `feature/client-server-scaffold` → confirm CI jobs Client checks AND Server checks both pass (existing ci.yml already invokes typecheck:server added in T002) (SC-004)

---

## Final Phase: Polish & Cross-Cutting Concerns

- [x] T053 Final compliance sweep before merge: verify SC-005 (zero iOS artifacts, zero committed secrets across full diff), SC-006 (every created directory traces to a constitution principle; no empty convention folders), all commit messages follow convention (`Implemented …`/`Fixed …`/`Refactored …`), Definition of Done checklist satisfied

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: T001 first (branch); T002–T007 parallel-safe; T008 verifies everything
- **Foundational (Phase 2)**: None — explicitly skipped
- **US1 (Phase 3)**: Requires complete Setup (needs installed deps + configs to be meaningful)
- **US2 (Phase 4) & US3 (Phase 5)**: Both require US1's folder roots; **fully independent of each other** (disjoint file trees) — may run in parallel or any order
- **US4 (Phase 6)**: Requires US2 + US3 complete (gates exercise real code)
- **Polish (Final)**: Last, after US4 confirms CI green

### Within Each Story

- Tests (RED) strictly before implementation (GREEN) — Constitution X non-negotiable
- Types/constants before their consumers (T031→T032, T021/T022→T023)
- Controller (T037) → routes (T038) → app assembly (T040)
- Story checkpoint verification last within each story (T026, T041)

### Parallel Opportunities

- Setup: T002, T003, T004, T006, T007 (all distinct files)
- US1: T012 alongside T010/T011 sequence
- US2: T020 → then T021 ∥ T022 → T023 → T024 → T025
- US3: T030, T033, T035 (three failing-test files) launch together, plus T031 types
- **US2 ∥ US3 entire phases** — different developers can own each side simultaneously

### Parallel Example: User Story 3 (after US1 complete)

```bash
# Launch all RED tests together:
Task: "RED statusService.test.ts in server/src/services/"
Task: "RED env.test.ts in server/src/config/"
Task: "RED errorHandler.test.ts in server/src/middleware/"
Task: "Create http.ts types in server/src/types/"

# Then green-light implementations in dependency order (T032 → T034 → T036 → T037 → T038 → T039 → T040)
```

---

## Implementation Strategy

### MVP First

1. Complete Phase 1 (Setup) — tooling proven on empty trees
2. Complete Phase 3 (US1 skeleton)
3. Complete Phase 4 (US2 client shell) → **STOP and VALIDATE**: web + Android render (first demoable increment)
4. US3 is equally P1 and can proceed in parallel instead of waiting

### Incremental Delivery

1. Setup + US1 → separation established
2. + US2 → client demo on both platforms (MVP)
3. + US3 → backend slice demoed via curl
4. + US4 → gates + green CI → merge-ready PR
5. Each increment leaves the branch shippable; commits follow constitution format after every logical group

---

## Notes

- All tasks use absolute-repo-relative paths from repository root
- Verify each RED test fails for the EXPECTED reason before implementing
- Stop at checkpoints to validate stories independently
- Avoid: empty convention folders (FR-015), iOS artifacts (FR-002), inline duplicated strings/colors (FR-006/007), business logic in `client/app/` (FR-004)
