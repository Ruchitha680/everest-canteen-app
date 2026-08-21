# Contract: Workflow External Interface

Feature: `001-ci-workflow-spec` · Status: binding for `/speckit.tasks` and implementation

> **⚠️ SUPERSEDED IN PART — 2026-08-21 (stakeholder scope revision)**: The implemented workflow contains only the two self-activating jobs `client-checks` and `server-checks` (lint / format check / unit tests per side; client type check behind a source guard). The detect job, audit gate, Web/Android build gates, and aggregate summary job described below were **removed**. Triggers, concurrency, permissions, Node 22 pinning, and checkout/setup-node action versions remain binding. See spec Assumptions and tasks.md revision note.

The public interface of `.github/workflows/ci.yml` — what humans, branch protection, and future workflows can rely on.

## Identity & Location

- File: `.github/workflows/ci.yml` (conventional location, version-controlled — FR-022)
- Workflow name: `CI`

## Triggers (FR-001..003)

| Event | Scope | Notes |
|-------|-------|-------|
| `pull_request` | types: `opened`, `synchronize`, `reopened`; all target branches | path-filtered relevance (FR-015) |
| `push` | branches: `dev`, `main` only | full validation always (clarified FR-015); safety net if protection is relaxed |
| `workflow_dispatch` | manual, no inputs | full validation always |

## Concurrency (FR-004)

```yaml
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
```

Effect: one active run per PR / per branch; newer run cancels the older within seconds (SC-005).

## Permissions (FR-020)

```yaml
permissions:            # top level — least privilege
  contents: read
# detect job additionally declares:
#   pull-requests: read  (paths-filter PR file listing)
```

Zero `secrets.*` references anywhere in the file. Fork PRs run with identical behavior.

## Jobs & Exposed Check Names

Canonical check names = job ids (branch protection binds to these):

| Job id | needs | runs when | Purpose |
|--------|-------|-----------|---------|
| `detect` | — | always | compute Change Set relevance; outputs `client`, `shared` (`"true"`/`"false"`); forces `"true"` on push/manual |
| `typecheck` | detect | required? | FR-007 |
| `lint` | detect | required? | FR-008 |
| `format` | detect | required? | FR-009 |
| `test` | detect | required? | FR-010/011 |
| `audit` | detect | required? | FR-019 |
| `web-build` | detect | required? | FR-012 |
| `android-config` | detect | required? | FR-013 |
| `ci-summary` | all eight above | `if: always()` | aggregate overall status |

`required?` = `needs.detect.outputs.<client-or-shared> == 'true'` (both filters force full set per R10).

## Aggregate Semantics (FR-017/018)

`ci-summary` computes the run's single source of truth:

```text
any(gate.result ∈ {failure, cancelled})  ⇒ ci-summary fails  ⇒ run FAILED
otherwise (all pass or skipped-by-design) ⇒ ci-summary passes ⇒ run SUCCEEDED
```

Skipped-by-design gates NEVER fail the run. Branch protection should require **`ci-summary`** (stable aggregate); individual gate names are optional additional required checks.

## Prohibitions

- No deploy/publish/upload/release steps of any kind (FR-014) — including artifact uploads of build outputs.
- No secret usage or echoing (FR-020).
- No file mutation by validation steps (FR-009).
- No iOS jobs, native compilation, emulators, signing, or EAS (FR-013, constitution II).

## Extensibility Contract (FR-022)

Future pipelines (server CI, Firebase deploy, store publishing, EAS release) are **separate workflow files**; they may reuse this file's patterns but MUST NOT be added as jobs inside it. Renaming/removing `ci-summary` or changing trigger branches requires updating the Recommended Branch Protection documentation in the spec simultaneously.
