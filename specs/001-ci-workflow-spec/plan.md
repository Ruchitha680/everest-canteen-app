# Implementation Plan: CI Workflow Specification (Client Validation)

**Branch**: [`001-ci-workflow-spec`] | **Date**: 2026-08-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-ci-workflow-spec/spec.md`

## Summary

Implement a single CI-only pipeline (`.github/workflows/ci.yml`) that validates the Everest Canteen Expo client on every Pull Request and every push to `dev`/`main`, plus manual dispatch. A change-detection job gates seven parallel validation jobs (type-check, lint, format-check, tests+coverage, dependency audit, Web production build, Android configuration validation) behind path relevance for PRs while protected-branch pushes always run everything; an aggregate summary job fails the run if any required check failed while treating skipped-by-design checks as benign. Zero secrets, zero deployment steps, Node 22 LTS everywhere, and every gate maps 1:1 to a named npm script so local runs reproduce CI verdicts exactly.

## Technical Context

**Language/Version**: YAML (pipeline definition) orchestrating TypeScript project scripts; runtime pinned to Node.js 22 LTS on all jobs (stakeholder decision)

**Primary Dependencies**: GitHub Actions (`actions/checkout@v7`, `actions/setup-node@v7` with built-in npm caching, `dorny/paths-filter@v4` for PR change detection); project-side tooling invoked via npm scripts: TypeScript compiler, ESLint, Prettier, Jest, Expo CLI (`expo export`), `expo-doctor`

**Storage**: N/A — no persistent storage; builds produce throwaway output only (never uploaded/published per FR-014)

**Testing**: The pipeline's own correctness is validated through seeded-defect scenarios ([quickstart.md](./quickstart.md)); the pipeline itself invokes Jest for the client unit-test gate

**Target Platform**: GitHub-hosted Ubuntu runners (`ubuntu-latest`); repository branches `dev` and `main`

**Project Type**: Infrastructure-as-code (CI workflow definition + minimal package-script contract)

**Performance Goals**: Complete PR verdict ≤ 15 minutes cold / ≤ 10 minutes warm-cache (SC-002); superseded runs cancelled within seconds of a newer run starting (SC-005)

**Constraints**: Zero configured secrets (FR-020); no deploy/publish/release steps of any kind (FR-014); Android validation is configuration-level only — no Gradle, emulators, signing, or EAS (FR-013); client-only scope — backend/Firebase validation deferred (spec Assumptions); every check must be locally reproducible via one npm script (FR-021, SC-007)

**Scale/Scope**: One workflow file (~8 jobs), one script contract (7 named scripts), documentation artifacts under `specs/001-ci-workflow-spec/`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Assessment | Status |
|-----------|------------|--------|
| I. Client/Server Separation | Pipeline validates client only; touches no server code; server CI deferred by documented stakeholder decision | ✅ PASS |
| II. Platform Scope: Android + Web Only | Pipeline defines exactly two build-validation gates: Web production build and Android configuration validation; no iOS anywhere | ✅ PASS |
| III–VIII. App architecture principles (Expo Router, features, components, types, strings, styling) | N/A — this feature introduces no application code; it consumes the architecture's future shape (`client/` paths in filters) | ✅ PASS (N/A) |
| IX. Backend Layered Architecture | N/A — backend validation explicitly out of scope this feature; workflow structured so a future server-CI workflow can be added independently (FR-022) | ✅ PASS (N/A) |
| X/XI. TDD & Testing Standards | Pipeline enforces the test gate; coverage thresholds enforced only when the project declares them (FR-011 mirrors "no invented thresholds"); no meaningless tests introduced | ✅ PASS |
| XII. Code Quality and Simplicity | Lint + format gates enforce existing configs; pipeline adds no new lint rules; single small workflow file, no unnecessary abstractions | ✅ PASS |
| XIII. Security | Zero hard-coded secrets, least-privilege `contents: read` (+ `pull-requests: read` for path filtering), high/critical prod-dependency audit gate, no secret echoing | ✅ PASS |

**Gate result**: No violations. No complexity-tracking entries required. Post-Phase-1 re-check: still passing — design uses one workflow, standard actions, and no architectural deviations.

## Project Structure

### Documentation (this feature)

```text
specs/001-ci-workflow-spec/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── scripts-contract.md    # npm script interface the pipeline invokes
│   └── workflow-contract.md   # Pipeline's external interface (triggers, checks, concurrency)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
.github/
└── workflows/
    └── ci.yml                 # THE deliverable: single CI-only workflow

package.json                   # (created with/before first scaffold) hosts the contracted scripts
package-lock.json              # lockfile — clean-install reproducibility source

client/                        # (future, per constitution) — referenced by path filters
├── app/                       # routes only
├── src/
│   ├── components/
│   ├── features/
│   ├── services/
│   ├── hooks/
│   ├── theme/
│   ├── constants/
│   └── types/
├── app.json                   # Expo config — validated by android-config gate
└── *.test.tsx                 # Jest tests beside components/features
```

**Structure Decision**: Single-workflow architecture at the conventional `.github/workflows/ci.yml` location (FR-022). No application source is created by this feature; path filters target the constitution-defined `client/` layout so the pipeline activates correctly as soon as the client scaffold lands. The seven contracted npm scripts live in the root `package.json` (single-package repo until a workspace split ever becomes necessary).

## Job Topology (design overview)

```text
                    pull_request / push(dev,main) / workflow_dispatch
                                    │
                              concurrency: ci-<ref> (cancel-in-progress)
                                    │
                               ┌─────────┐
                               │ detect  │  dorny/paths-filter@v4 (PR events)
                               └────┬────┘  push/manual ⇒ all outputs "true"
        ┌───────┬───────┬──────────┼──────────┬───────────┬──────────┐
        ▼       ▼       ▼          ▼          ▼           ▼          ▼
   typecheck  lint   format      test       audit    web-build  android-config
   (tsc)   (eslint)(prettier) (jest+cov) (npm audit) (expo web) (doctor+config+bundle)
        └───────┴───────┴──────────┴──────────┴───────────┴──────────┘
                                    │  needs: [all], if: always()
                                    ▼
                               ci-summary
                    fails iff any required job failed/cancelled;
                    skipped-by-design never fails the run (FR-017)
```

- **detect**: computes path relevance. On `pull_request`, uses `dorny/paths-filter@v4` against the merge base; on `push`/`workflow_dispatch`, all filter outputs are forced `true` (FR-015 clarification).
- **Seven parallel gates**: each installs deps once per job (`npm ci` + setup-node npm cache) and runs exactly one contracted script — maximum parallelism (FR-018), identical verdicts locally (SC-007).
- **ci-summary**: aggregate required-check whose status IS the overall CI status; consumed by branch protection.

## Complexity Tracking

> No constitution violations — table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
