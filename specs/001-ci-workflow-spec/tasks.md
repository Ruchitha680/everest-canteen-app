# Tasks: CI Workflow Specification (Client Validation)

**Input**: Design documents from `/specs/001-ci-workflow-spec/`

**Prerequisites**: [plan.md](./plan.md) · [spec.md](./spec.md) · [research.md](./research.md) · [data-model.md](./data-model.md) · [contracts/scripts-contract.md](./contracts/scripts-contract.md) · [contracts/workflow-contract.md](./contracts/workflow-contract.md) · [quickstart.md](./quickstart.md)

**Tests**: Validation-first checkpoints are included per user story (seeded-defect scenarios from quickstart.md) — these ARE the tests for a CI pipeline feature, honoring the constitution's TDD principle where practical.

**Organization**: Tasks grouped by user story. The repository is greenfield, so Setup + Foundational create the minimum valid project (contracted scripts + minimal Expo Router client scaffold) required for gates to execute meaningfully; full application architecture remains future feature work.

> **⚠️ SCOPE REVISION — 2026-08-21 (stakeholder decisions)**
> Final deliverable is a **simplified two-job workflow** in `.github/workflows/ci.yml`: `client-checks` and `server-checks`, each running lint / format-check / unit tests via scoped npm scripts (`lint:client`, `format:check:client`, `test:client`, `lint:server`, `format:check:server`, `test:server`), self-activating when `client/` or `server/` directories exist (`hashFiles` guards). Type check runs inside `client-checks`, guarded until client TypeScript sources exist.
> **Descoped by revision**: minimal client scaffold (T009–T010), path-detection job (T012), audit gate (T017), web/android build gates (T020, T022), aggregate summary job (T018), and their validation tasks (T019, T021, T023–T027). T030 remains pending until the first real PR. See spec Assumptions for the recorded decision trail.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4)
- Include exact file paths in descriptions

## Path Conventions

Single-project repository (per plan.md Structure Decision): root `package.json` hosts contracted scripts; pipeline at `.github/workflows/ci.yml`; client code under `client/` (constitution-defined layout).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Minimum valid project so every contracted script exists and runs locally before any pipeline work

- [x] T001 Create root `package.json` with private project metadata, `"engines": { "node": ">=22" }`, and the seven contracted scripts exactly per contracts/scripts-contract.md (`typecheck`, `lint`, `format:check`, `test`, `test:coverage`, `build:web`, `validate:android`)
- [x] T002 [P] Create `.gitignore` covering `node_modules/`, `dist/`, `.ci-android-bundle/`, `.expo/`, `coverage/`
- [x] T003 [P] Create `tsconfig.json` with strict mode enabled, `--noEmit`-compatible settings, including `client/**/*` (constitution Principle VI)
- [x] T004 [P] Create ESLint flat config `eslint.config.js` using recommended presets only — no new custom rules (FR-008)
- [x] T005 [P] Create `.prettierrc.json` and `.prettierignore` (ignoring `dist/`, `.ci-android-bundle/`, lockfile)
- [x] T006 [P] Create `jest.config.js` with `collectCoverageFrom: ['client/src/**/*.{ts,tsx}']` and NO `coverageThreshold` block (thresholds arrive only when the project declares them — FR-011)
- [x] T007 Install the pinned toolchain and generate `package-lock.json` via `npm install` (devDependencies: typescript, eslint, prettier, jest, expo, expo-doctor, expo-router, react, react-dom, react-native, react-native-web, react-test-renderer, @types/jest, @types/react) — depends on T001–T006
- [x] T008 Run each of the seven scripts locally and record exit codes in the PR description to establish the SC-007 parity baseline — depends on T007

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Minimal runnable client + workflow shell that ALL user stories depend on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T009 Scaffold minimal Expo Router client: `client/app.json` (name/slug, `"platforms": ["android", "web"]` ONLY per constitution II, web bundler output config), `client/app/_layout.tsx` (root Stack), `client/app/index.tsx` (single static route rendering a welcome Text) — depends on T007
- [ ] T010 [P] Add smoke test `client/app/index.test.tsx` asserting the index route renders its welcome text (behavior-focused per constitution XI) — depends on T009
- [x] T011 Create `.github/workflows/ci.yml` shell: `name: CI`, top-level `permissions: contents: read`, triggers (`pull_request` types opened/synchronize/reopened; `push` branches dev/main; `workflow_dispatch`), and `concurrency: { group: ci-\${{ github.ref }}, cancel-in-progress: true }` per contracts/workflow-contract.md (FR-001–004)
- [ ] T012 Add `detect` job to `.github/workflows/ci.yml`: `pull-requests: read` permission, `dorny/paths-filter@v4` with `client` (`client/**`) and `shared` (package manifests/lockfile, `.github/workflows/**`, root tool configs, `client/app.json`) filters, forcing both outputs to `'true'` when `github.event_name != 'pull_request'` (FR-015/016, research R1/R10) — depends on T011

**Checkpoint**: Foundation ready — `npm run build:web` and `npm run validate:android` succeed locally; workflow parses; user story implementation can begin

---

## Phase 3: User Story 1 — Automated Quality Gate Blocks Broken Code (Priority: P1) 🎯 MVP

**Goal**: Five parallel quality checks (typecheck, lint, format, tests+coverage, audit) plus the aggregate `ci-summary` job whose status is the overall CI verdict

**Independent Test**: Push a branch with one seeded type error → `typecheck` fails naming the check, `ci-summary` fails, PR blocked; remove it → branch turns fully green (quickstart Scenario B)

### Implementation for User Story 1

All tasks edit `.github/workflows/ci.yml` (disjoint job blocks — sequential edits, any order); each gate job repeats the standard step trio: `actions/checkout@v7`, `actions/setup-node@v7` (`node-version: 22`, `cache: npm`), `npm ci` (research R3)

- [ ] T013 [US1] Add `typecheck` job to `.github/workflows/ci.yml` gated on `needs.detect.outputs.client == 'true' || needs.detect.outputs.shared == 'true'`, running `npm run typecheck` (FR-007)
- [ ] T014 [US1] Add `lint` job to `.github/workflows/ci.yml` with identical gating, running `npm run lint` (FR-008)
- [ ] T015 [US1] Add `format` job to `.github/workflows/ci.yml` with identical gating, running `npm run format:check` (FR-009 — check-only, never writes)
- [ ] T016 [US1] Add `test` job to `.github/workflows/ci.yml` with identical gating, running `npm run test:coverage` (FR-010/011)
- [ ] T017 [US1] Add `audit` job to `.github/workflows/ci.yml` with identical gating, running `npm audit --omit=dev --audit-level=high` (FR-019)
- [ ] T018 [US1] Add `ci-summary` job to `.github/workflows/ci.yml` with `needs: [detect, typecheck, lint, format, test, audit, web-build, android-config]`, `if: always()`, failing iff any need concluded `failure` or `cancelled`; skipped-by-design passes through (FR-017/018) — declare placeholder needs for web-build/android-config now, satisfied by T020/T022
- [ ] T019 [US1] Validate US1 independently: open PR with seeded type error (quickstart B) and formatting violation (Scenario C) → confirm named checks fail, no files modified, summary red; fix → all green — depends on T013–T018

**Checkpoint**: User Story 1 fully functional — quality defects block merges; MVP achieved

---

## Phase 4: User Story 2 — Web Production Build Validation (Priority: P2)

**Goal**: Real production Web bundle proves shippability; nothing published

**Independent Test**: Seed an unresolved import reachable from the app entry → `web-build` fails while quality gates stay green (quickstart Scenario D)

### Implementation for User Story 2

- [ ] T020 [US2] Add `web-build` job to `.github/workflows/ci.yml` gated on detect outputs, running `npm run build:web`; no artifact upload step anywhere (FR-012/014) — satisfies T018's placeholder need
- [ ] T021 [US2] Validate US2 independently: seed broken import (quickstart D) → `web-build` fails, others unaffected; revert → green; confirm zero uploads in run logs — depends on T020

**Checkpoint**: Stories 1 AND 2 work independently

---

## Phase 5: User Story 3 — Android Configuration Validation (Priority: P3)

**Goal**: Credential-free Expo/Android config sanity + Android-target JS bundling proof

**Independent Test**: Set an invalid `client/app.json` value → `android-config` fails with no Gradle/emulator/EAS activity in logs (quickstart Scenario E)

### Implementation for User Story 3

- [ ] T022 [US3] Add `android-config` job to `.github/workflows/ci.yml` gated on detect outputs, running `npm run validate:android`; explicitly no Java/Android SDK setup, signing, or EAS steps (FR-013) — satisfies T018's placeholder need
- [ ] T023 [US3] Validate US3 independently: seed invalid plugin/config value in `client/app.json` (quickstart E) → `android-config` fails at config evaluation; restore → green; verify logs contain zero secret references — depends on T022

**Checkpoint**: All three build/validation stories independently functional

---

## Phase 6: User Story 4 — Fast, Relevant, Non-Duplicative Feedback (Priority: P4)

**Goal**: Path-relevant execution, skip-by-design semantics, automatic supersession (mechanisms landed in Foundational T011/T012; this phase delivers and verifies the guarantees)

**Independent Test**: Docs-only PR concludes green with all gates skipped; rapid successive pushes leave exactly one active run (quickstart Scenarios F/H)

### Implementation for User Story 4

- [ ] T024 [US4] Validate skip semantics: open docs-only PR changing only `README.md` → all seven gates report skipped, `ci-summary` passes (FR-017, SC-006; quickstart F)
- [ ] T025 [US4] Validate shared-file escalation: open PR touching only `package-lock.json` → every gate runs despite no `client/` change (FR-016; quickstart G)
- [ ] T026 [US4] Validate cancellation: push two commits in quick succession to an open PR → older run shows Cancelled within seconds, exactly one active run remains (FR-004, SC-005; quickstart H)

**Checkpoint**: All four user stories functional — pipeline complete

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: End-to-end proof, documentation, security review

- [ ] T027 Execute the full `specs/001-ci-workflow-spec/quickstart.md` scenarios A–I against a real PR and record pass/fail per scenario
- [ ] T028 [P] Document branch-protection application steps (require PR, required check `ci-summary`, up-to-date for main, no direct pushes incl. admins) in a new `## CI Branch Protection` section of `README.md` per spec Assumptions
- [x] T029 Security & scope audit of `.github/workflows/ci.yml`: grep for `secrets.`, deploy/publish/upload/release verbs, iOS/macOS references — all must return zero matches (FR-013/014/020)
- [ ] T030 Open the final PR into `dev`, confirm `ci-summary` appears in the checks list ready for branch-protection binding, and merge only on green (SC-003)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies — start immediately; T002–T006 parallelizable, T007 aggregates them, T008 verifies
- **Foundational (Phase 2)**: depends on Setup — BLOCKS all user stories (T009→T010; T011→T012)
- **User Stories (Phases 3–6)**: strictly sequential priority order because all edit the same `ci.yml`; US1 (T013–T019) → US2 (T020–T021) → US3 (T022–T023) → US4 (T024–T026)
- **Polish (Phase 7)**: depends on all stories complete

### User Story Dependencies

- **US1 (P1)**: Foundational only — delivers the MVP gate
- **US2 (P2)**: US1's `ci-summary` placeholder (T018) anticipates it; job addition is otherwise independent
- **US3 (P3)**: same relationship as US2
- **US4 (P4)**: mechanisms exist from Foundational; verification requires at least US1 merged so gates exist to skip

### Within Each User Story

- Job-addition task before its validation task
- Validation tasks embed expected-failure seeding FIRST (TDD spirit): confirm the gate catches the defect before confirming recovery

### Parallel Opportunities

- T002–T006 (six distinct config files) — full parallel
- T010 (test file) ∥ T011 (workflow shell) — different files
- T028 (README) ∥ T027/T029 — different files
- Across stories: validation tasks T021/T023/T024–T026 exercise separate PRs and could run concurrently once their jobs exist — practical only with multiple maintainers

---

## Parallel Example: Setup Phase

```bash
# Launch all independent config-file tasks together:
Task: "Create .gitignore"                      # T002
Task: "Create tsconfig.json"                   # T003
Task: "Create eslint.config.js"                # T004
Task: "Create .prettierrc.json/.prettierignore"# T005
Task: "Create jest.config.js"                  # T006
# Then sequentially: T007 (install → lockfile) → T008 (parity baseline)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (scripts + toolchain + parity baseline)
2. Complete Phase 2: Foundational (scaffold + workflow shell + detect) — CRITICAL, blocks everything
3. Complete Phase 3: US1 quality gate + ci-summary
4. **STOP and VALIDATE**: seeded-defect PR proves broken code is blocked (T019)
5. Merge — the repo already gains a trustworthy merge gate

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. US1 → validate (T019) → **MVP merged**
3. US2 → validate (T021) → web buildability guaranteed
4. US3 → validate (T023) → Android config mistakes caught
5. US4 → validate (T024–T026) → fast, relevant feedback
6. Polish → full quickstart evidence, docs, security audit, final merge

### Single-Maintainer Reality

All `ci.yml` edits are same-file and therefore sequential despite logical independence; the phase ordering above is optimized for one implementer working top-to-bottom.

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable via its seeded-defect checkpoint
- Commit after each task or logical group (constitution commit standard: e.g., "Implemented typecheck gate job")
- Stop at any checkpoint to validate the story independently
- Avoid: vague tasks, same-file conflicts, cross-story dependencies that break independence
