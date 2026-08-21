# Phase 0 Research: CI Workflow (Client Validation)

Feature: `001-ci-workflow-spec` · Date: 2026-08-21
Every `NEEDS CLARIFICATION` from Technical Context has been resolved below. Each entry follows Decision / Rationale / Alternatives considered.

## R1. Change-detection mechanism

**Decision**: `dorny/paths-filter@v4` in a dedicated `detect` job, used **only** for `pull_request` events. On `push` and `workflow_dispatch` events the job short-circuits and reports every filter as `true` (full validation), per the clarified FR-015.

**Rationale**: The workflow needs *per-check* skip semantics (skip individual gates on docs-only PRs) rather than whole-run skipping. GitHub's native workflow-level `paths:` filter skips the entire run, which makes required-status-check behavior fragile (skipped required checks can satisfy branch protection vacuously or block merges depending on settings). A detect job with explicit outputs gives deterministic, auditable control and lets `ci-summary` distinguish "failed" from "skipped-by-design" (FR-017). v4 is the current major (Node 24 runtime, v4.0.3 published 2026-08).

**Alternatives considered**:
- Workflow-level `paths:` filter — rejected: all-or-nothing; cannot run *some* gates for mixed changes; required-check semantics become ambiguous.
- `tj-actions/changed-files` — rejected: equivalent capability but paths-filter's filter DSL + PR/push dual-mode handling is better documented for this exact topology.
- Raw `git diff --name-only $BASE...$HEAD` in a script — rejected: re-implements merge-base edge cases (force-pushes, no-common-ancestor) that paths-filter already handles.

## R2. Job topology & aggregation

**Decision**: 9 jobs total: `detect` → seven parallel gate jobs (`typecheck`, `lint`, `format`, `test`, `audit`, `web-build`, `android-config`) → `ci-summary` (`needs:` all, `if: always()`).

**Rationale**: Gates have no data dependencies on each other, so maximum parallelism minimizes wall-clock time toward SC-002. `ci-summary` implements the aggregate semantics of FR-018: it fails iff any gate concluded `failure` or `cancelled`; `skipped` results pass through as success (FR-017). Branch protection then requires exactly one check (`ci-summary`) plus optionally the individual gate names.

**Alternatives considered**:
- Single monolithic job running steps sequentially — rejected: violates FR-018 and inflates runtime ~3–4×.
- Reusable workflows / matrix-per-check — rejected: over-engineering for one repo, one client; adds indirection without benefit at this scale (constitution XII).
- Multiple workflow files per concern — rejected: fragments required-check management; one file keeps FR-022 extensibility (future deploy workflows stay separate files anyway).

## R3. Dependency installation & caching

**Decision**: Every gate job runs `actions/checkout@v7` then `actions/setup-node@v7` with `node-version: 22` and npm cache enabled (`cache: npm`, keyed automatically on `package-lock.json`), followed by `npm ci`.

**Rationale**: `npm ci` deletes `node_modules` before installing and fails hard when `package.json` and `package-lock.json` disagree — exactly FR-005's lockfile-drift failure requirement. setup-node's built-in cache stores the npm download cache (~/.npm) keyed by lockfile hash: warm runs skip most network fetches (SC-002 warm target); a cache miss only slows the run, never changes results (FR-006). Node 22 pinned in every job guarantees identical engine across gates (clarified runtime decision).

**Alternatives considered**:
- `npm install` — rejected: can mutate the lockfile and silently resolve drifted ranges; violates FR-005.
- Manual `actions/cache` of `node_modules` — rejected: caches installed native binaries (platform/ABI-sensitive); riskier than caching the package store, and setup-node already covers the win.
- One shared install job with artifact upload of `node_modules` — rejected: artifact upload/download overhead typically exceeds install-with-cache time at this project size; also couples jobs serially.

## R4. Vulnerability audit policy

**Decision**: `audit` job runs `npm audit --omit=dev --audit-level=high` (fails on high/critical production-dependency vulnerabilities). Lower severities and dev-only findings surface in log output without failing.

**Rationale**: Directly encodes FR-019. `--omit=dev` scopes blocking to the production dependency tree so a noisy dev-tool advisory cannot block merges, while everything is still visible in logs. Lockfile consistency is separately guaranteed by `npm ci` in every job (edge case: manifest/lockfile drift fails install).

**Alternatives considered**:
- `audit-ci` third-party action — rejected: extra dependency for what one npm flag already does (constitution XII: no unnecessary dependencies).
- Blocking on all severities — rejected: low/moderate advisories are common and non-actionable short-term; would create alert fatigue and routine `--force` bypasses.
- Dependabot alerts as the only mechanism — rejected: repository setting, not pipeline-enforced; doesn't fail the merge gate.

## R5. Web production build command

**Decision**: `web-build` job runs the contracted script `build:web` = `expo export --platform web`. Output stays in the workspace (`dist/`) and is discarded — never uploaded or deployed (FR-014).

**Rationale**: `expo export` performs the real Metro production bundle for React Native Web: minification, tree-shaking, import resolution — catching invalid imports, missing dependencies, and config errors (FR-012 acceptance scenarios). It is the current canonical Expo web production build mechanism (classic `expo build:web`/webpack service is discontinued).

**Alternatives considered**:
- `expo start --web` smoke test — rejected: dev-server mode, not a production build; misses minification/bundling failures.
- `npx expo export --platform web` inline in YAML — rejected by FR-021: must be a named script for local parity.

## R6. Android configuration validation commands

**Decision**: `android-config` job runs contracted script `validate:android` = three sequential steps inside one script: (1) `expo-doctor` (project/tooling health + config sanity), (2) `expo config --type public` (resolved app config must evaluate and print; catches malformed `app.json`/plugins), (3) `expo export --platform android --output-dir .ci-android-bundle` (proves Android-target JS bundling succeeds). The bundle output directory is discarded after the run.

**Rationale**: Matches FR-013's exact scope — configuration sanity AND Android-target JavaScript bundling — while explicitly excluding Gradle/emulator/signing/EAS (stakeholder decision). All three tools ship with the Expo toolchain, need zero credentials, and complete in minutes. `expo config` exits non-zero on invalid plugin/config evaluation; `expo export --platform android` exercises the Metro graph for the RN target, catching bundling breakage that web export could mask.

**Alternatives considered**:
- `expo prebuild --platform android --no-install` — deferred: generates native projects (heavier, mutates workspace, closer to native territory than the stakeholder chose); documented as future escalation alongside EAS.
- Local Gradle `assembleDebug` — rejected for this feature: requires Android SDK/JDK setup (~minutes) and contradicts the config-level-only decision.
- EAS build validation profile — rejected: requires `EXPO_TOKEN` secret + consumes build quota; violates zero-secret constraint; documented as future option.

## R7. Concurrency & cancellation

**Decision**: Workflow-level `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`.

**Rationale**: For PRs, `github.ref` is `refs/pull/<n>/merge` — unique per PR, so successive commits cancel the stale run (FR-004, SC-005). For branch pushes the group keys on the branch ref, so rapid pushes to `dev`/`main` supersede older runs. Different branches/PRs never interfere with each other.

**Alternatives considered**:
- Group including `github.run_id` — rejected: makes every run unique, defeating cancellation entirely.
- `cancel-in-progress: false` — rejected: queues stale work, wastes runner minutes, delays freshest verdict.

## R8. Permissions & security posture

**Decision**: Top-level `permissions: contents: read`; the `detect` job additionally declares `pull-requests: read` (paths-filter reads PR files via API on pull_request events). No secrets referenced anywhere; no `GITHUB_TOKEN` write scopes.

**Rationale**: Least privilege (constitution XIII, FR-020). Read-only token suffices because nothing is deployed/uploaded/commented. Fork PRs run identically since no secret exists to withhold (edge-case requirement).

**Alternatives considered**:
- Default (unset) permissions — rejected: may inherit broader repo defaults; explicit is auditable.
- `pull-requests: write` for status reporting — unnecessary: modern required checks consume job results directly; no check-run/comment API calls needed.

## R9. Coverage enforcement approach

**Decision**: `test` job runs contracted script `test:coverage` = `jest --coverage`. Jest natively fails when its own config declares `coverageThreshold` and results fall below it; if the project has not declared thresholds, coverage is reported but non-blocking — exactly FR-011 (enforce only what the project declares, invent nothing).

**Rationale**: Zero pipeline-side threshold logic; enforcement lives where thresholds live (jest config), keeping local and CI verdicts identical (SC-007). Greenfield reality: thresholds arrive whenever the team first sets them in jest config; the gate picks them up with no workflow change.

**Alternatives considered**:
- Parsing coverage-summary JSON in a pipeline step with hardcoded minimums — rejected: violates FR-011 verbatim.
- Separate `coverage` job — rejected: same Jest invocation would run twice; wasteful duplication.

## R10. Path filter definitions (client-only scope)

**Decision**: Two filters drive relevance:
- `client`: `client/**` — any client-source change runs all seven gates.
- `shared`: root manifests/lockfiles (`package.json`, `package-lock.json`), pipeline definition (`.github/workflows/**`), root configs (`tsconfig*.json`, `eslint.config.*`/`.eslintrc*`, `.prettierrc*`, `.editorconfig`, `babel.config.*`, `metro.config.*`, `jest.config.*`), Expo config (`app.json`, `app.config.*`) — forces full set per FR-016.
Docs-only changes match neither → all gates skipped-by-design; `ci-summary` still passes (FR-017, SC-006).

**Rationale**: Encodes FR-015/FR-016 conservatively ("err on the side of running more"): anything ambiguous should land in `shared`. Paths assume the constitution-defined `client/` layout; filters are trivially editable when scaffolding lands.

**Alternatives considered**:
- Per-gate granular filters (e.g., lint-only-changed) — rejected: partial-validation subtleties (a type error in an unchanged file broken by a changed import) make fine-grained skipping incorrect; coarse client/shared split is safe and simple.
- Negation filters for docs — rejected: default-deny (match ⇒ run) is safer than default-run with doc exclusions; new binary/doc types then fail safe.

## R11. Action version pins

**Decision**: `actions/checkout@v7`, `actions/setup-node@v7`, `dorny/paths-filter@v4` — current majors verified against their release pages (2026-08): checkout v7.0.1, setup-node v7.0.0, paths-filter v4.0.3.

**Rationale**: Major-version tags (not SHA or `@main`) balance supply-chain safety with maintainability; Renovate/Dependabot can manage bumps later. All three runners execute on Node ≥ 20 runtimes compatible with `ubuntu-latest`.

**Alternatives considered**:
- Commit-SHA pinning — stricter supply-chain posture but high-maintenance for a 3-action pipeline; acceptable to adopt later via dependency tooling.
- Older majors (checkout@v4, paths-filter@v3) — rejected: stale runtimes; no benefit.

## R12. Runner & trigger details

**Decision**: `runs-on: ubuntu-latest` everywhere. Triggers: `pull_request` types `[opened, synchronize, reopened]`; `push` branches `[dev, main]`; `workflow_dispatch` (no inputs — full validation always). Workflow `name: CI`.

**Rationale**: Ubuntu runners are cheapest/fastest for JS toolchains; no macOS needed (no iOS, no signing — constitution II alignment). Trigger set matches FR-001..003. Editing-only PR events (`edited`, `labeled`) intentionally excluded — code state unchanged, no revalidation needed.

**Alternatives considered**:
- `windows-latest`/`macos-latest` — rejected: slower/pricier; nothing platform-specific to validate.
- `push` on all branches — rejected: feature branches validate via their PRs; per-branch push runs would double execution (Story 4 efficiency goal).
