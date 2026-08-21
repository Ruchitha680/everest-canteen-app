# Feature Specification: CI Workflow Specification (Client Validation)

**Feature Branch**: [`001-ci-workflow-spec`]

**Created**: 2026-08-21

**Status**: Draft

**Input**: User description: "Create a complete CI workflow specification for the Everest Canteen Application — a CI-only automation pipeline that validates the Expo client (Android + Web) on every Pull Request and push to `dev`/`main`. The pipeline enforces TypeScript correctness, ESLint cleanliness, Prettier formatting, unit tests with project-defined coverage thresholds, Web production buildability, and Android configuration validity. Per stakeholder decision, backend/Firebase build validation is removed from scope, and Android validation is configuration-level only (no native compilation, no EAS). No deployment of any kind."

## Clarifications

### Session 2026-08-21

- Q: When changes are pushed directly to the protected branches `dev` or `main` (not through a Pull Request), should the pipeline always run the complete validation set, or apply the same changed-path filtering that Pull Requests get? → A: Always run the full validation set on every push to `dev`/`main`; changed-path filtering applies only to Pull Requests.
- Q: Once branch protection is applied, should direct pushes to `dev` or `main` be allowed at all, or should every change arrive through a Pull Request? → A: Require Pull Requests for all changes to both branches; no direct pushes permitted, including maintainers.
- Q: Which Node.js release should all validation jobs and local development standardize on so that every check produces identical results everywhere? → A: Node 22 LTS.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Automated Quality Gate Blocks Broken Code (Priority: P1)

A developer opens a Pull Request (or pushes to `dev`/`main`) containing a defect the team has agreed to prevent — a type error, a lint error, a formatting violation, or a failing unit test. The automated quality gate runs all code-quality validations in parallel and reports a clear failure identifying which check broke. The Pull Request cannot be merged while the gate is red, so defective code never reaches the shared branches. When all checks pass, the Pull Request is marked as CI-passing and can merge with confidence.

**Why this priority**: This is the core value of the entire feature — a trustworthy, automated merge gate. Without it, nothing else in the pipeline matters; every other story refines or extends this protection.

**Independent Test**: Can be fully tested by pushing a branch containing exactly one seeded defect (e.g., a type error), observing the gate report failure naming that check, then removing the defect and observing the same branch turn green. Delivers the value: broken code is stopped at the door, automatically.

**Acceptance Scenarios**:

1. **Given** a Pull Request whose changes introduce a TypeScript error, **When** the pipeline runs, **Then** the type-check validation fails, the overall run reports failure, and the Pull Request shows as blocked.
2. **Given** a Pull Request whose changes violate the configured lint rules, **When** the pipeline runs, **Then** the lint validation fails and the overall run reports failure.
3. **Given** a Pull Request containing files that do not match the configured formatting rules, **When** the pipeline runs, **Then** the format validation fails, no file is modified by the pipeline, and the overall run reports failure.
4. **Given** a Pull Request whose changes break one or more unit tests, **When** the pipeline runs, **Then** the test validation fails and the overall run reports failure.
5. **Given** a Pull Request where every quality check passes, **When** the pipeline completes, **Then** the overall status is reported as successful and the Pull Request qualifies as CI-passing.

---

### User Story 2 - Web Production Build Validation (Priority: P2)

A developer submits a change that passes all code-quality checks but breaks the production Web build — for example, an invalid import, a missing dependency, or a Web-specific configuration error. The pipeline performs a real production build of the Web application and fails when the build cannot complete, catching integration-level problems that individual file checks cannot see. Nothing built is published or served anywhere; the build exists purely as proof that the application remains shippable.

**Why this priority**: Buildability is the second-most important guarantee after code quality: a green-quality-codebase that cannot compile is still unmergeable. It depends on the install step from Story 1's pipeline but is a distinct, independently verifiable gate.

**Independent Test**: Can be fully tested by committing a change that breaks the production Web build (e.g., importing a non-existent module), observing the build validation fail while quality checks pass, then reverting and observing it pass. Delivers the value: the Web app is always provably buildable.

**Acceptance Scenarios**:

1. **Given** a Pull Request whose changes make the production Web build fail, **When** the pipeline runs, **Then** the Web build validation fails and the overall run reports failure.
2. **Given** a Pull Request whose changes keep the production Web build succeeding, **When** the pipeline runs, **Then** the Web build validation passes without publishing or deploying anything.
3. **Given** a change that introduces an invalid import or missing dependency, **When** the Web build validation runs, **Then** the failure is reported against the build validation step.

---

### User Story 3 - Android Configuration Validation (Priority: P3)

A developer submits a change that introduces an Expo/Android configuration problem — an invalid app config value, a malformed plugin entry, or a misconfigured platform setting. Because native compilation is intentionally out of scope, the pipeline instead validates the project's Android-facing configuration and bundles the JavaScript application for the Android target, catching configuration-level and bundling-level breakage quickly and without requiring any credentials or native toolchain secrets. Full native/EAS build validation is explicitly deferred.

**Why this priority**: Configuration errors are common and cheap to catch, but strictly less severe than quality and Web-build failures because they cannot be fully verified without a device build. This story provides fast, credential-free partial protection.

**Independent Test**: Can be fully tested by committing an invalid Expo configuration value, observing the Android configuration validation fail, then correcting it and observing it pass. Delivers the value: obvious Android configuration mistakes are caught before merge.

**Acceptance Scenarios**:

1. **Given** a Pull Request introducing an invalid Expo/Android configuration value, **When** the pipeline runs, **Then** the Android configuration validation fails and the overall run reports failure.
2. **Given** a valid configuration, **When** the pipeline runs, **Then** the Android configuration validation passes without performing native compilation, producing release artifacts, or requiring any secret.
3. **Given** a change that breaks JavaScript bundling for the Android target, **When** the pipeline runs, **Then** the Android validation detects the bundling failure.

---

### User Story 4 - Fast, Relevant, Non-Duplicative Feedback (Priority: P4)

A developer working on a small change gets quick feedback: only the validations relevant to what changed actually run, independent checks execute simultaneously rather than sequentially, and when a new commit is pushed to the same Pull Request the now-obsolete run is cancelled automatically so runners are not wasted queueing stale work. Changes touching shared configuration (root config files, dependency manifests, lockfiles, Expo configuration) conservatively trigger the full validation set rather than risking a skipped check.

**Why this priority**: Pure efficiency and developer experience — valuable, but the pipeline is correct without it. It optimizes cost and latency of the guarantees delivered by Stories 1–3.

**Independent Test**: Can be fully tested by opening a docs-only Pull Request (observing that irrelevant checks are skipped and the run still concludes successfully), then pushing two commits in quick succession (observing the first run cancel). Delivers the value: fast, cheap, non-redundant signal.

**Acceptance Scenarios**:

1. **Given** a Pull Request that modifies only documentation files, **When** the pipeline evaluates changed paths, **Then** code/build validations are skipped as not-required and the overall run does not fail due to those skips.
2. **Given** a Pull Request modifying a dependency manifest or lockfile, **When** the pipeline evaluates changed paths, **Then** the full validation set runs regardless of other changed paths.
3. **Given** a new push to a branch that already has a running validation, **When** the new run starts, **Then** the older run for the same branch/PR is cancelled automatically.
4. **Given** independent validations with no data dependencies between them, **When** the pipeline executes, **Then** those validations run concurrently rather than one-after-another.

---

### Edge Cases

- What happens when a dependency manifest and its lockfile disagree? The clean installation step fails, which fails the run — surfacing the inconsistency instead of silently building with drifted dependencies.
- What happens on the very first run (empty cache)? All validations still execute correctly, only slower; caching is an optimization, never a correctness dependency.
- What happens when a forked Pull Request (with no access to repository secrets) runs the pipeline? Every current validation must succeed without any secret; none of the required gates may depend on secret availability.
- What happens when a test is flaky and fails intermittently? The run fails like any other failure; recovery is achieved by fixing or explicitly re-running the failed run — the pipeline never masks failures.
- What happens when a Pull Request contains zero changed files relative to the base (e.g., opened then force-pushed to identical content)? Path evaluation treats it as no-relevant-changes: checks are skipped and the run does not fail.
- What happens if someone adds a deploy/publish step later by accident? Out-of-scope steps are prohibited by this specification; reviewers reject such additions during review (enforced socially via this document, not technically).

## Requirements *(mandatory)*

### Functional Requirements

**Triggers & Lifecycle**

- **FR-001**: The pipeline MUST run automatically on every Pull Request event (opened, synchronized, reopened).
- **FR-002**: The pipeline MUST run automatically on every push to the `dev` branch and every push to the `main` branch.
- **FR-003**: The pipeline MUST support manual triggering by an authorized maintainer.
- **FR-004**: When a new run starts for the same branch or Pull Request while an older run is still in progress, the older run MUST be cancelled automatically.

**Dependency Management**

- **FR-005**: Dependencies MUST be installed reproducibly and exactly as locked by the project's lockfile; installations that would drift from the lockfile MUST fail the run.
- **FR-006**: Dependency caches MUST be used to reduce installation time where the platform supports it, without ever substituting cache for correctness (a cache miss must degrade speed, never results).

**Code Quality Gates**

- **FR-007**: The pipeline MUST fail when the project's type-check command reports any type error.
- **FR-008**: The pipeline MUST fail when the project's configured lint rules report any error, using the project's existing lint configuration without introducing new rules in the pipeline layer.
- **FR-009**: The pipeline MUST verify formatting compliance in check-only mode and MUST fail on violations; it MUST NOT modify or rewrite any file during a run.
- **FR-010**: The pipeline MUST run the project's unit tests and MUST fail when any test fails.
- **FR-011**: If the project defines coverage thresholds in its own test configuration, the pipeline MUST enforce them (failing when coverage falls below threshold); the pipeline MUST NOT invent or hard-code threshold values the project has not declared.

**Build Validation Gates**

- **FR-012**: The pipeline MUST produce a production build of the Web application and MUST fail when that build fails for any reason (invalid imports, missing dependencies, configuration errors, bundling errors).
- **FR-013**: The pipeline MUST validate Android-facing project configuration (Expo/app configuration sanity and Android-target JavaScript bundling) and MUST fail on configuration or bundling errors. Native compilation, Gradle execution, emulator use, artifact signing, and EAS builds are explicitly OUT OF SCOPE for this pipeline.
- **FR-014**: The pipeline MUST NOT deploy, publish, upload, release, or distribute any artifact to any environment or store. No deployment-related step of any kind is permitted in this pipeline.

**Change Detection & Execution Model**

- **FR-015**: For Pull Request events, the pipeline MUST evaluate changed paths and run only the validation sets relevant to those paths; a client-source-only change runs client validations, and there are no server validations in this pipeline's scope. Pushes directly to `dev` or `main` MUST always run the complete validation set regardless of changed paths.
- **FR-016**: Changes to shared or root-level configuration — including dependency manifests, lockfiles, root config files, Expo configuration, and the pipeline's own definition — MUST trigger the full validation set, erring on the side of running more rather than skipping validation incorrectly.
- **FR-017**: Validations that have been determined as not-required for the changed paths MUST be recorded as skipped-by-design and MUST NOT cause the overall run to fail.
- **FR-018**: Independent validations MUST execute in parallel wherever the platform allows, and the overall run outcome MUST aggregate every required check such that any single required-check failure makes the entire run fail.

**Security & Hygiene**

- **FR-019**: The pipeline MUST include a lightweight dependency-vulnerability audit that fails the run when known high-or-critical severity vulnerabilities affect production dependencies; lower-severity findings MUST be reported without failing the run.
- **FR-020**: No secret, credential, token, or private key MAY be hard-coded in the pipeline definition or repository files; the current validation set MUST be executable with zero configured secrets, and pipeline output MUST NOT echo secret values.

**Configuration Parity & Extensibility**

- **FR-021**: Every validation the pipeline performs MUST correspond to a named, runnable project script (type-check, lint, format-check, test, web build, android config validation) so developers can execute the exact same checks locally; where such scripts do not yet exist, the specification REQUIRES defining the minimum necessary scripts rather than embedding ad-hoc commands in the pipeline.
- **FR-022**: The pipeline definition MUST live in the repository under version control at the platform's conventional location, and its job structure MUST be organized so that future deployment workflows (server CI, Firebase deployment, store publishing, EAS releases) can be added as separate pipelines without restructuring this one.

### Key Entities *(include if feature involves data)*

- **Workflow Run**: One execution of the pipeline for a specific commit and trigger source; has an overall status (success/failure) aggregated from its checks; subject to cancellation by a newer run on the same branch/PR.
- **Check (Validation)**: A single gated verification inside a run (e.g., type-check, lint, format-check, tests, coverage enforcement, web build, android config validation, vulnerability audit); each produces pass/fail/skipped-by-design.
- **Change Set**: The set of file paths modified relative to the merge base; input to relevance evaluation that decides which checks are required.
- **Protected Branch**: A shared branch (`dev`, `main`) configured with merge restrictions that consume the pipeline's check results as merge conditions.
- **Required Check**: A check that protected branches demand as green before merging; the set of required checks maps 1:1 to the pipeline's gates.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of commits containing any gated defect class (type error, lint error, formatting violation, failing test, web-build breakage, invalid Android configuration) are reported as failed runs before merge — zero such defects reach `dev` or `main` once branch protection is enabled.
- **SC-002**: A typical Pull Request receives its complete validation verdict within 15 minutes; repeat runs with warm caches complete within 10 minutes.
- **SC-003**: 100% of changes merged into `dev` and `main` correspond to runs in which every required check passed.
- **SC-004**: 100% of pipeline runs complete without deploying, publishing, or releasing any artifact — verified by the absence of any deployment step and any external artifact output.
- **SC-005**: For any branch, at most one validation run is actively executing at a time; superseded runs are cancelled within seconds of the newer run starting.
- **SC-006**: Documentation-only Pull Requests conclude successfully while executing zero unnecessary code/build checks.
- **SC-007**: A developer can reproduce every pipeline check locally, one command per check, with results identical to the pipeline's verdict for the same commit.

## Assumptions

- **Package manager**: npm is the project's package manager (per README); lockfile-driven clean installs are the reproducibility mechanism.
- **Test framework**: Jest is the project's unit-test framework (per README); coverage reporting uses whatever the project's own test configuration already provides.
- **Greenfield state**: The repository currently contains no application code or manifests; therefore this specification includes the *minimum* named scripts the pipeline needs (FR-021), and the pipeline is expected to be implemented alongside (or immediately after) the initial client scaffold.
- **Backend deferral**: Backend/Firebase server validation was explicitly removed from scope by stakeholder decision during specification; a future, separate workflow may add server CI without altering this pipeline.
- **Android depth**: Configuration-level validation only (stakeholder decision); native Gradle/EAS validation may be introduced later as a separate escalation with its own secrets (documented as future extensibility, not current requirement).
- **Runtime pinning**: The pipeline pins Node.js 22 (LTS) as the single runtime major version for all jobs to guarantee consistent verdicts across runs and local development (stakeholder decision).
- **Branch protection**: Recommended settings are documented as repository-configuration guidance (see below) but are NOT applied automatically by this feature.
- **Scope revision (2026-08-21, stakeholder decisions)**: Pipeline simplified to per-side quality checks only — two self-activating jobs (`client-checks`, `server-checks`) running lint, format check, and unit tests via scoped npm scripts; client type check included behind a source-existence guard. Audit gate (FR-019), Web/Android build validation (FR-012/013), path-detection job (FR-015/016 filtering mechanics), and aggregate summary job were removed or reduced to directory-existence guards; backend/server build validation remains deferred as before. No deployment of any kind (FR-014) and zero secrets (FR-020) unchanged.

### Recommended Branch Protection (documentation requirement)

For both `dev` and `main`: require pull requests before merging with **no direct pushes permitted — including maintainers and administrators** (stakeholder decision); require the pipeline's checks as required status checks; require branches to be up to date before merging (at least for `main`); optionally dismiss stale approvals when new commits arrive. These are repository settings for maintainers to apply manually — implementing them is outside this feature's scope. Push-triggered runs remain defined as a safety net for the period before protection is applied or if protection is ever relaxed.
